import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { expect, test } from './fixtures';

async function seedRequest(
  db: Pool,
  userId: string,
  status: 'Pending' | 'Ready' | 'Rejected' | 'Completed',
  review = false,
) {
  const id = randomUUID();
  const reference = `OCC-2027-${id.slice(0, 8)}`;
  await db.query(
    `INSERT INTO "documentRequest"
       (id, "userId", "referenceNumber", "totalPrice", status, "declineReason", "updatedAt")
     VALUES ($1, $2, $3, 110000, $4, $5, now())`,
    [id, userId, reference, status, status === 'Rejected' ? 'Record mismatch' : null],
  );
  await db.query(
    `INSERT INTO "documentRequestItem" (id, "documentRequestId", "documentTypeId", "unitPrice")
     VALUES ($1, $1, 'large', 110000)`,
    [id],
  );
  await db.query(
    `INSERT INTO payment
       (id, "documentRequestId", amount, channel, status, "cashConfirmed", "reviewRequired", "updatedAt")
     VALUES ($1, $1, 110000, 'CASH', $2, true, $3, now())`,
    [id, status === 'Rejected' ? 'Cancelled' : status === 'Completed' ? 'Paid' : 'Pending', review],
  );
  return { id, reference };
}

test('transaction stages stay on one row at normal text size', async ({
  page, student, db,
}, info) => {
  await seedRequest(db, student.id, 'Completed');
  await page.goto('/dashboard/transactions');
  const strip = page.getByRole('list', { name: 'Request progress' });
  const stages = strip.getByRole('listitem');
  await expect(stages).toHaveCount(4);
  await page.evaluate(() => document.fonts.ready);
  const widths = info.project.name === 'narrow'
    ? [320, 360, 375, 390, 414, 415, 416, 430, 463, 464]
    : [768, 1024, 1280];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    const layout = await stages.evaluateAll((items) =>
      items.map((item) => {
        const label = item.querySelector('span')!;
        const rect = label.getBoundingClientRect();
        return {
          top: rect.top,
          wrapped: rect.height > parseFloat(getComputedStyle(label).lineHeight),
        };
      }),
    );
    expect(layout, `${width}px`).toEqual(Array(4).fill({ top: layout[0].top, wrapped: false }));
  }
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.setViewportSize({ width: widths[0], height: 800 });
  expect(await strip.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('payment review and rejection give students the next step', async ({ page, student, db }) => {
  const held = await seedRequest(db, student.id, 'Ready', true);
  const rejected = await seedRequest(db, student.id, 'Rejected');
  await page.goto('/dashboard/transactions');
  const rows = page.getByRole('main').getByRole('listitem');
  const review = rows.filter({ hasText: held.reference });
  await expect(review).not.toContainText('Available after payment');
  await expect(review).toContainText('Payment review');
  await expect(review.getByRole('link', { name: 'Schedule pickup' })).toHaveCount(0);
  const rejection = rows.filter({ hasText: rejected.reference });
  await expect(rejection).toContainText('Record mismatch');
  await expect(rejection).toContainText(/contact the registrar/i);
  await review.getByRole('button', { name: /View claim stub/ }).press('Enter');
  const stub = page.getByRole('dialog', { name: 'Document claim stub' });
  await expect(stub).toContainText(/don’t pay again/i);
  await expect(stub).toContainText('valid ID');
  await expect(stub).not.toContainText('Ready for pickup');
  await expect(stub).toContainText(/contact the registrar/i);
  await page.keyboard.press('Escape');
  await rejection.getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Request progress' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(/contact the registrar/i);
});

test('claim stub reflows and prints only the selected request', async ({
  page,
  student,
  db,
}, info) => {
  const selected = await seedRequest(db, student.id, 'Ready');
  const other = await seedRequest(db, student.id, 'Ready');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (info.project.name === 'narrow') await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/dashboard/transactions');
  const trigger = page.getByRole('button', { name: `View claim stub for ${selected.reference}` });
  await trigger.press('Enter');
  const stub = page.getByRole('dialog', { name: 'Document claim stub' });
  await expect(stub).toContainText('₱110,000 · Due at pickup');
  await expect(stub).toContainText('Not scheduled');
  await expect(stub).toContainText('valid ID');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.evaluate(() => document.fonts.ready);
  expect(await stub.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  expect(await stub.getByRole('definition').evaluateAll((items) =>
    items.every((item) => item.clientWidth > 100),
  )).toBe(true);
  await page.evaluate(() => {
    window.print = () => document.body.setAttribute('data-print-called', 'yes');
  });
  await stub.getByRole('button', { name: 'Print claim stub' }).press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-print-called', 'yes');
  await page.emulateMedia({ media: 'print' });
  // The focused print button can scroll a narrow viewport. Check page coordinates.
  expect(await stub.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { x: rect.x + window.scrollX, y: rect.y + window.scrollY };
  })).toEqual({ x: 0, y: 0 });
  await expect(stub.getByText(selected.reference)).toBeVisible();
  await expect(page.getByText(other.reference)).toBeHidden();
  await expect(page.locator('main')).toBeHidden();
  await expect(stub.getByRole('button')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

for (const route of ['tracker', 'details']) {
  test(`request cancellation retains keyboard focus in ${route}`, async ({ page, student, db }) => {
    const { id, reference } = await seedRequest(db, student.id, 'Pending');
    const details = route === 'details';
    await page.goto(details ? `/dashboard/requests/${id}?step=details` : '/dashboard/transactions');
    const target = details
      ? page.getByRole('region', { name: 'Request details' })
      : page.getByRole('link', { name: new RegExp(reference) });
    if (details) await expect(target).toBeFocused();
    const cancel = page.getByRole('main').getByRole('button', { name: 'Cancel request' });
    await cancel.press('Enter');
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cancel).toBeFocused();
    await cancel.press('Enter');
    const gate = Promise.withResolvers<void>();
    await page.route('**/*', async (route) => {
      if (route.request().headers()['next-action']) await gate.promise;
      await route.fallback();
    });
    try {
      await dialog.getByRole('button', { name: 'Cancel request' }).press('Enter');
      await expect(dialog).toHaveCount(0);
      await expect(target).toBeFocused();
    } finally {
      gate.resolve();
    }
    await expect(page.getByRole('main')).toContainText('Cancelled');
    await expect(target).toBeFocused();
  });
}
