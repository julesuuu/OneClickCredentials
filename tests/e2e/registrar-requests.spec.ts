import { randomUUID } from 'node:crypto';
import type { Locator } from '@playwright/test';
import { expect, test as base } from './fixtures';

interface TestRecord {
  id: string;
  reference: string;
  returnToStudent: () => Promise<void>;
}

const test = base.extend<{ record: TestRecord }>({
  record: async ({ student, signIn, db, context }, provide) => {
    const id = randomUUID();
    const reference = `OCC-2027-${id.slice(0, 8)}`;
    await db.query(
      `INSERT INTO "documentRequest"
        (id, "userId", "referenceNumber", "totalPrice", "updatedAt", status)
       VALUES ($1, $2, $3, 150, now(), 'Pending')`,
      [id, student.id, reference],
    );
    await db.query(
      `INSERT INTO "documentRequestItem" (id, "documentRequestId", "documentTypeId", "unitPrice")
       VALUES ($1, $1, 'certificate', 150)`,
      [id],
    );
    const studentCookies = await context.cookies();
    const registrar = await signIn();
    await db.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [registrar.id]);
    await provide({
      id,
      reference,
      returnToStudent: async () => {
        await context.clearCookies();
        await context.addCookies(studentCookies);
      },
    });
  },
});

async function expectFits(element: Locator) {
  await expect(element).toBeVisible();
  await expect.poll(() => element.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
}

test.beforeEach(async ({ page }, info) => {
  if (info.project.name === 'narrow') await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('dashboard counts fit and lookup returns focus to the selected request', async ({
  page, record,
}) => {
  await page.goto('/admin');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const counts = page.locator('[data-slot="card"]').filter({
    has: page.getByRole('heading', { name: 'Requests by status' }),
  });
  await expect(counts).toContainText('Pending');
  await expectFits(counts.getByRole('list'));
  const lookup = page.getByRole('region', { name: 'Find a record' });
  await lookup.getByRole('textbox').fill(record.reference);
  const result = lookup.getByRole('button').filter({ hasText: record.reference });
  await result.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Certificate of Enrollment');
  await expectFits(dialog);
  await page.keyboard.press('Escape');
  await expect(result).toBeFocused();
});

test('clearing request filters restores search focus with or without results', async ({
  page, record,
}) => {
  await page.goto('/admin/requests');
  const search = page.getByRole('textbox', { name: 'Search requests' });
  const row = page.getByRole('button', { name: record.reference });
  for (const term of ['no-match-' + record.id, record.reference]) {
    await search.fill(term);
    if (term === record.reference) await expect(row).toBeVisible();
    else await expect(page.getByRole('heading', { name: 'No matching records' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).press('Enter');
    await expect(search).toHaveValue('');
    await expect(row).toBeVisible();
    await expect(search).toBeFocused();
  }
});

test('stale rejection keeps the updated record open for deliberate retry', async ({
  page, record, db,
}) => {
  await page.goto('/admin/requests');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const row = page.getByRole('button', { name: record.reference });
  await row.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Request details' });
  const reject = dialog.getByRole('button', { name: 'Reject', exact: true });
  await expect(reject).toBeEnabled();
  await expectFits(dialog);
  await reject.press('Enter');
  const confirmation = page.getByRole('alertdialog');
  await expectFits(confirmation);
  expect(await confirmation.evaluate((el) => {
    const bounds = el.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= window.innerHeight &&
      (el.scrollHeight <= el.clientHeight || getComputedStyle(el).overflowY === 'auto');
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(reject).toBeFocused();
  await reject.press('Enter');
  const reason = confirmation.getByRole('textbox', { name: 'Rejection reason' });
  const confirm = confirmation.getByRole('button', { name: 'Confirm rejection' });
  await reason.fill('Superseded reason');
  await db.query(`UPDATE "documentRequest" SET revision = revision + 1 WHERE id = $1`, [record.id]);
  await confirm.press('Enter');
  await expect(confirmation).toHaveCount(0);
  const warning = dialog.getByRole('alert');
  await expect(warning).toContainText(/changed/i);
  await expect(warning).toBeFocused();
  await reject.press('Enter');
  await expect(reason).toHaveValue('');
  await expect(confirm).toBeDisabled();
  await reason.fill('Student record needs correction');
  await confirm.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(row).toBeFocused();
  const result = await db.query(
    `SELECT status, "declineReason" FROM "documentRequest" WHERE id = $1`, [record.id],
  );
  expect(result.rows).toEqual([{ status: 'Rejected', declineReason: 'Student record needs correction' }]);
  await record.returnToStudent();
  await page.goto('/dashboard/transactions');
  const request = page.getByRole('listitem').filter({ hasText: record.reference });
  await expect(request).toContainText('Student record needs correction');
  await expect(request).not.toContainText('Superseded reason');
});
