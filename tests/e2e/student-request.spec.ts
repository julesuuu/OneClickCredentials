import type { Locator, Page, Request } from '@playwright/test';
import type { Pool } from 'pg';
import { expect, receipts, savedRequests, test } from './fixtures';

const REQUEST_PATH = '/dashboard/requests/new';

function button(page: Page, name: string | RegExp) {
  return page.getByRole('main').getByRole('button', { name });
}

function storedDraft(page: Page) {
  return page.evaluate(() => sessionStorage.getItem('occ:request-draft:v1'));
}

async function openForm(page: Page) {
  await page.goto(REQUEST_PATH);
  // The server renders disabled options until the browser verifies the account.
  await expect(button(page, /Certificate of Enrollment/)).toBeEnabled();
}

async function reviewCertificate(page: Page) {
  await openForm(page);
  await button(page, /Certificate of Enrollment/).click();
  await button(page, 'Continue to payment').click();
  await expect(page.getByRole('heading', { name: 'Review and pay' })).toBeFocused();
}

async function chooseCash(page: Page) {
  await reviewCertificate(page);
  await button(page, /Cash at pickup/).click();
  return button(page, 'Confirm cash at pickup');
}

async function openPickup(page: Page, db: Pool) {
  // A future Manila date keeps both sessions available regardless of the test clock.
  await db.query(`
    INSERT INTO "appointmentDate" (id, date, "updatedAt")
    VALUES ('pickup-test', (now() AT TIME ZONE 'Asia/Manila')::date + 3, now())
    ON CONFLICT DO NOTHING
  `);
  await (await chooseCash(page)).click();
  const grid = page.getByRole('grid');
  await expect(grid).toBeVisible();
  return grid;
}

test('pickup calendar keeps every column visible at 200% text', async ({
  page,
  signIn,
  db,
}, testInfo) => {
  await signIn();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const grid = await openPickup(page, db);
  await page.setViewportSize({
    width: testInfo.project.name === 'narrow' ? 320 : 768,
    height: 812,
  });
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  await page.evaluate(() => document.fonts.ready);
  const day = grid.getByRole('button', { disabled: false });
  await day.focus();
  await expect(day).toBeFocused();
  await expect(day).toBeInViewport({ ratio: 1 });
  const main = page.getByRole('main');
  const bounds = await main.evaluate((el) => el.getBoundingClientRect().toJSON());
  const calendar = await grid.evaluate((el) => el.getBoundingClientRect().toJSON());
  expect(calendar.left).toBeGreaterThanOrEqual(bounds.left);
  expect(calendar.right).toBeLessThanOrEqual(bounds.right);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Confirm appointment')).toBeEnabled();
});

async function openReschedule(page: Page, db: Pool) {
  const grid = await openPickup(page, db);
  await grid.getByRole('button', { disabled: false }).press('Enter');
  await button(page, 'Confirm appointment').press('Enter');
  await page.getByRole('link', { name: 'Manage pickup' }).click();
  await button(page, 'Reschedule pickup').press('Enter');
  return page.getByRole('dialog', { name: 'Reschedule pickup' });
}

test('reschedule shows the document above the current date and session', async ({
  page,
  signIn,
  db,
}) => {
  await signIn();
  const dialog = await openReschedule(page, db);
  await expect(dialog).toHaveAccessibleDescription(
    /Certificate of Enrollment Currently .+ · AM session/,
  );
  const description = dialog.locator('[data-slot="dialog-description"]');
  expect(await description.innerText()).toMatch(
    /^Certificate of Enrollment\nCurrently .+ · AM session$/,
  );
});

for (const change of ['rescheduled', 'cancelled']) {
  test(`stale save leaves recovery on the ${change} pickup request`, async ({
    page,
    student,
    db,
  }) => {
    const dialog = await openReschedule(page, db);
    const [request] = await savedRequests(db, student);
    const pm = dialog.getByRole('radio', { name: /PM/ });
    await pm.press('Space');
    await expect(pm).toBeChecked();
    // Simulate another tab committing a newer booking before this save.
    const cancelled = change === 'cancelled';
    await db.query(
      `UPDATE appointment SET "updatedAt" = now(), status = $2, "timeSlot" = $3
       WHERE "documentRequestId" = $1`,
      [request.id, cancelled ? 'Cancelled' : 'Scheduled', cancelled ? 'AM' : 'PM'],
    );
    const row = page.getByRole('listitem').filter({ hasText: request.referenceNumber });
    const warning = row.getByRole('alert');
    const retry = button(page, 'Reschedule pickup');
    const gate = Promise.withResolvers<void>();
    const tracker = (url: URL) => url.pathname === '/dashboard/transactions';
    await page.route(tracker, async (route) => {
      const request = route.request();
      if (request.method() === 'GET' && request.headers().rsc === '1') await gate.promise;
      await route.fallback();
    });
    try {
      await dialog.getByRole('button', { name: 'Save changes' }).press('Enter');
      await expect(retry).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(dialog).toBeHidden();
      await expect(retry).toBeDisabled();
      await expect(warning).toContainText('Refreshing pickup details');
    } finally {
      gate.resolve();
    }
    await expect(row).toContainText(cancelled ? '(AM) · Cancelled' : '(PM) · Scheduled');
    await page.unroute(tracker);
    await expect(warning).toContainText('This pickup changed');
    await expect(warning).toContainText('Your changes weren’t saved');
    if (cancelled) {
      await expect(warning).toContainText('can no longer be rescheduled');
      await expect(warning.getByRole('button', { name: 'Dismiss' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(warning).toBeHidden();
      await expect(row.getByRole('link', { name: /Certificate of Enrollment/ })).toBeFocused();
      await expect(row.getByRole('link', { name: 'Schedule pickup' })).toBeVisible();
      return;
    }
    await expect(warning).toContainText('choose Reschedule pickup to try again');
    await expect(retry).toBeEnabled();
    await expect(retry).toBeFocused();
    await retry.press('Enter');
    await expect(pm).toBeChecked();
    await dialog.getByRole('radio', { name: /AM/ }).press('Space');
    await dialog.getByRole('button', { name: 'Save changes' }).press('Enter');
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('(AM) · Scheduled');
    await expect(warning).toBeHidden();
  });
}

test('pickup cancellation keeps focus on the same request during refresh', async ({
  page,
  student,
  db,
}) => {
  const grid = await openPickup(page, db);
  await grid.getByRole('button', { disabled: false }).press('Enter');
  await button(page, 'Confirm appointment').press('Enter');
  await expect(page.getByRole('heading', { name: 'Appointment booked' })).toBeFocused();
  await page.getByRole('link', { name: 'Manage pickup' }).click();
  const [request] = await savedRequests(db, student);
  const title = page.getByRole('link', { name: new RegExp(request.referenceNumber) });
  const cancel = button(page, 'Cancel pickup appointment');
  const dialog = page.getByRole('alertdialog');
  await cancel.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cancel).toBeFocused();
  await cancel.press('Enter');
  await dialog.getByRole('button', { name: 'Keep pickup appointment' }).press('Enter');
  await expect(cancel).toBeFocused();

  const gate = Promise.withResolvers<void>();
  await page.route('/dashboard/transactions', async (route) => {
    if (route.request().headers()['next-action']) await gate.promise;
    await route.fallback();
  });
  await cancel.press('Enter');
  try {
    await dialog.getByRole('button', { name: 'Cancel pickup appointment' }).press('Enter');
    await expect(button(page, 'Cancelling…')).toBeDisabled();
    await expect(title).toBeFocused();
  } finally {
    gate.resolve();
  }
  await expect(page.getByRole('link', { name: 'Schedule pickup' })).toBeVisible();
  await expect(title).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Schedule pickup' })).toBeFocused();
});

function isFormAction(request: Request) {
  return (
    request.method() === 'POST' &&
    new URL(request.url()).pathname === REQUEST_PATH &&
    !!request.headers()['next-action']
  );
}

async function interruptAction(page: Page, failure: 'before-send' | 'after-commit') {
  await page.route(REQUEST_PATH, async (route) => {
    if (!isFormAction(route.request())) return route.fallback();
    if (failure === 'after-commit') {
      // Let the server save the request, then drop its reply to the browser.
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
    }
    await route.abort('failed');
    await page.unroute(REQUEST_PATH);
  });
}

async function submitByKeyboard(page: Page, control: Locator): Promise<unknown> {
  const [request] = await Promise.all([
    page.waitForRequest(isFormAction),
    control.press('Enter'),
  ]);
  return request.postDataJSON();
}

async function tabToAction(page: Page, action: Locator) {
  await page.keyboard.press('Tab');
  await expect(action).toBeFocused();
  await expect(action).toBeInViewport();
  // The card clips overflow. Measure the text and the actual focus ring after
  // the transition, ignoring Tailwind's transparent, zero-spread shadows.
  await expect
    .poll(() =>
      action.evaluate((control) => {
        const container = control.closest('[data-slot="card"]')!;
        const card = container.getBoundingClientRect();
        const box = control.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(control);
        const text = range.getBoundingClientRect();
        const shadow = getComputedStyle(control).boxShadow;
        // Chromium serializes a centered, unblurred ring as color + x y blur spread.
        const ring = shadow.match(/(rgba?\([^)]+\)) 0px 0px 0px ([1-9]\d*(?:\.\d+)?)px/);
        const spread = Number(ring?.[2]);
        const color = ring?.[1];
        const opacity = parseFloat(color?.split(',')[3] ?? '1');
        return {
          labelFits:
            text.left >= box.left &&
            text.right <= box.right &&
            text.top >= box.top &&
            text.bottom <= box.bottom,
          ringFits:
            box.left - spread >= card.left &&
            box.right + spread <= card.right &&
            box.top - spread >= card.top &&
            box.bottom + spread <= card.bottom,
          focusVisible:
            control.matches(':focus-visible') &&
            opacity > 0 &&
            color !== getComputedStyle(container).backgroundColor,
          spread,
          phoneTargetFits: window.innerWidth >= 768 || (box.height >= 44 && box.width >= 44),
        };
      }),
    )
    .toEqual({
      labelFits: true,
      ringFits: true,
      focusVisible: true,
      spread: 3,
      phoneTargetFits: true,
    });
}

async function expectRecovery(page: Page) {
  await expect(page.getByRole('heading', { name: 'Check your request' })).toBeFocused();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Your request may have been saved',
  );
  await tabToAction(page, page.getByRole('link', { name: 'View Transactions' }));
  await tabToAction(page, button(page, 'Check status'));
  await tabToAction(page, button(page, 'Retry confirmation'));
}

test('a restored and edited draft creates one cash request on a double click', async ({
  page,
  student,
  db,
}) => {
  await openForm(page);
  const certificate = button(page, /Certificate of Enrollment/);
  const transcript = button(page, /Transcript of Records/);
  await certificate.click();
  await expect(certificate).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(certificate).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Continue to payment').click();
  await button(page, 'Edit documents').click();
  await expect(page.getByRole('heading', { name: 'Request documents' })).toBeFocused();
  await transcript.click();
  await button(page, 'Continue to payment').click();
  await expect(page.getByText('2 documents selected. Total due ₱450.')).toHaveRole('status');
  await button(page, /Cash at pickup/).click();
  expect(await savedRequests(db, student)).toEqual([]);
  expect(receipts(student)).toEqual([]);

  await button(page, 'Confirm cash at pickup').dblclick();
  await expect(page.getByRole('region', { name: 'Pickup appointment' })).toBeVisible();
  const requests = await savedRequests(db, student);
  expect(requests).toHaveLength(1);
  const [request] = requests;
  expect(request).toMatchObject({
    referenceNumber: expect.stringMatching(/^OCC-\d{4}-\d{4,}$/),
    documents: ['certificate', 'transcript'],
    totalPrice: 450,
    amount: 450,
    channel: 'CASH',
    requestStatus: 'Pending',
    paymentStatus: 'Pending',
    cashConfirmed: true,
  });
  await expect(page.getByText(request.referenceNumber, { exact: true })).toBeVisible();
  expect(await storedDraft(page)).toBeNull();
  expect(receipts(student)).toEqual([expect.stringMatching(/^We received your .+ request$/)]);
});

test('switching students in the same tab clears the previous draft', async ({
  page,
  student,
  signIn,
  db,
}) => {
  await openForm(page);
  const certificate = button(page, /Certificate of Enrollment/);
  await certificate.click();
  expect(await storedDraft(page)).toContain(student.id);

  const other = await signIn();
  // Watch from the first HTML render, including the disabled form before
  // session verification. A check only after hydration would miss a flash.
  await page.addInitScript(() => {
    const observed = { disabled: false, selected: false };
    Object.assign(window, { draftOnLoad: observed });
    new MutationObserver(() => {
      const options = document.querySelector('main fieldset');
      if (!options) return;
      observed.disabled ||= !!options.querySelector('button[aria-pressed]:disabled');
      observed.selected ||= !!options.querySelector('button[aria-pressed="true"]');
    }).observe(document, {
      subtree: true,
      childList: true,
      attributeFilter: ['aria-pressed', 'disabled'],
    });
  });
  await page.reload();
  await expect(certificate).toBeEnabled();
  await expect(certificate).toHaveAttribute('aria-pressed', 'false');
  await expect(button(page, 'Continue to payment')).toBeDisabled();
  await expect.poll(() => storedDraft(page)).toBeNull();
  expect(await page.evaluate(() => Reflect.get(window, 'draftOnLoad'))).toEqual({
    disabled: true,
    selected: false,
  });
  await button(page, /Transcript of Records/).click();
  expect(await storedDraft(page)).toContain(other.id);
  expect(await savedRequests(db, student)).toEqual([]);
  expect(await savedRequests(db, other)).toEqual([]);
});

test('discarding a new draft leaves an earlier saved request intact', async ({
  page,
  student,
  db,
}) => {
  const confirm = await chooseCash(page);
  await confirm.click();
  await expect(page.getByRole('region', { name: 'Pickup appointment' })).toBeVisible();
  const original = await savedRequests(db, student);
  expect(original).toHaveLength(1);

  await page.goto(REQUEST_PATH);
  await button(page, /Transcript of Records/).click();
  await button(page, 'Continue to payment').click();
  await button(page, 'Discard draft').click();
  await expect(page.getByRole('heading', { name: 'Track requests' })).toBeVisible();
  expect(await storedDraft(page)).toBeNull();
  await page.goto(REQUEST_PATH);
  await expect(button(page, /Transcript of Records/)).toBeEnabled();
  await expect(button(page, 'Continue to payment')).toBeDisabled();
  await expect(button(page, /Certificate of Enrollment/)).toBeDisabled();
  expect(await savedRequests(db, student)).toEqual(original);
  expect(receipts(student)).toHaveLength(1);
});

test('a new fee requires reviewing the total and choosing payment again', async ({
  page,
  student,
  db,
}) => {
  const confirm = await chooseCash(page);
  const changePrice = (price: number) =>
    db.query(`UPDATE "documentType" SET price = $1 WHERE id = 'certificate'`, [price]);
  await changePrice(175);
  try {
    await confirm.click();
    const warning = page.getByRole('main').getByRole('alert');
    await expect(warning).toContainText('Fees have changed');
    await expect(warning).toBeFocused();
    await expect(page.getByText('1 document selected. Total due ₱175.')).toHaveRole('status');
    await expect(button(page, /Cash at pickup/)).toHaveAttribute('aria-pressed', 'false');
    await expect(button(page, 'Select a payment method')).toBeDisabled();
    expect(await savedRequests(db, student)).toEqual([]);
    expect(receipts(student)).toEqual([]);

    await button(page, /Cash at pickup/).click();
    await confirm.click();
    await expect(page.getByRole('region', { name: 'Pickup appointment' })).toBeVisible();
    expect(await savedRequests(db, student)).toMatchObject([{ totalPrice: 175, amount: 175 }]);
    expect(receipts(student)).toHaveLength(1);
  } finally {
    await changePrice(150);
  }
});

test('cash-only guidance appears before the student chooses a method', async ({
  page,
  student,
  db,
}) => {
  await openForm(page);
  await button(page, /Certified archive/).click();
  await button(page, 'Continue to payment').click();
  const methods = page.getByRole('group', { name: 'Payment methods' });
  await expect(methods.getByRole('button')).toHaveCount(1);
  await expect(page.getByText(/only cash at pickup/i)).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Xendit');
  await expect(button(page, 'Select a payment method')).toBeDisabled();
  await button(page, /Cash at pickup/).click();
  await expect(button(page, 'Confirm cash at pickup')).toBeEnabled();
  expect(await savedRequests(db, student)).toEqual([]);
});

test('lost confirmation and failed status check keep keyboard recovery usable', async ({
  page,
  student,
  db,
}, testInfo) => {
  const narrow = testInfo.project.name === 'narrow';
  if (narrow) await page.setViewportSize({ width: 320, height: 812 });
  const confirm = await chooseCash(page);
  if (narrow) {
    await page.addStyleTag({ content: 'html { font-size: 200% }' });
    await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  }
  await interruptAction(page, 'after-commit');
  const original = await submitByKeyboard(page, confirm);
  await expectRecovery(page);
  const saved = await savedRequests(db, student);
  expect(saved).toMatchObject([
    {
      requestStatus: 'Pending',
      paymentStatus: 'Pending',
      paymentId: expect.any(String),
      channel: 'CASH',
      amount: 150,
      submitToken: expect.any(String),
    },
  ]);
  expect(receipts(student)).toHaveLength(1);
  expect(original).toEqual([
    expect.objectContaining({
      documentIds: ['certificate'],
      submitToken: saved[0].submitToken,
      expectedStudentId: student.id,
      channel: 'CASH',
      prices: { certificate: 150 },
    }),
  ]);

  if (narrow) await page.setViewportSize({ width: 360, height: 812 });
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Check status')).toBeFocused();
  await interruptAction(page, 'before-send');
  await page.keyboard.press('Enter');
  await expectRecovery(page);

  const retry = button(page, 'Retry confirmation');
  await interruptAction(page, 'before-send');
  expect(await submitByKeyboard(page, retry)).toEqual(original);
  await expectRecovery(page);
  expect(await submitByKeyboard(page, retry)).toEqual(original);
  await expect(page.getByText(saved[0].referenceNumber, { exact: true })).toBeVisible();
  expect(await storedDraft(page)).toBeNull();
  expect(await savedRequests(db, student)).toEqual(saved);
  expect(receipts(student)).toHaveLength(1);
});

test('a negative status check restores an unsent draft for editing', async ({
  page,
  student,
  db,
}) => {
  const confirm = await chooseCash(page);
  await interruptAction(page, 'before-send');
  await confirm.click();
  await expectRecovery(page);
  await button(page, 'Check status').click();
  await expect(button(page, /Certificate of Enrollment/)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Continue to payment')).toBeEnabled();
  expect(await savedRequests(db, student)).toEqual([]);
  expect(receipts(student)).toEqual([]);
});

async function seedCashOnlyRequest(db: Pool, id: string) {
  await db.query(
    `INSERT INTO "documentRequest" (id, "userId", "referenceNumber", "totalPrice", "updatedAt")
     VALUES ($1, $1, $1, 110000, now())`,
    [id],
  );
  await db.query(
    `INSERT INTO "documentRequestItem" (id, "documentRequestId", "documentTypeId", "unitPrice")
     VALUES ($1, $1, 'large', 110000)`,
    [id],
  );
  await db.query(
    `INSERT INTO payment (id, "documentRequestId", amount, "updatedAt")
     VALUES ($1, $1, 110000, now())`,
    [id],
  );
}

test('existing cash-only request explains the edit lock before confirmation', async ({
  page,
  student,
  db,
}) => {
  await seedCashOnlyRequest(db, student.id);
  await page.goto('/dashboard/transactions');
  await page.getByRole('link', { name: 'Pay now' }).click();
  const payment = page.getByRole('region', { name: 'Payment', exact: true });
  await expect(payment).toBeFocused();
  await expect(payment).toContainText(/only cash at pickup/i);
  await expect(payment).not.toContainText('Xendit');
  await button(page, /Cash at pickup/).press('Space');
  const confirm = button(page, 'Confirm cash at pickup');
  await expect(confirm).toHaveAccessibleDescription(/won’t be able to change these documents/);
  await expect(payment.getByRole('status')).toContainText(/change these documents/);
  await expect(payment).toContainText(/pending until staff confirm/i);
  expect(await savedRequests(db, student)).toMatchObject([{ cashConfirmed: false }]);
  await confirm.press('Enter');
  await expect(page.getByRole('region', { name: 'Pickup appointment' })).toBeVisible();
  expect(await savedRequests(db, student)).toMatchObject([{ cashConfirmed: true }]);
});

async function checkRefresh(page: Page, label: string) {
  const gate = Promise.withResolvers<void>();
  const path = new URL(page.url()).pathname;
  let count = 0;
  const match = (url: URL) => url.pathname === path;
  await page.route(match, async (route) => {
    if (route.request().headers().rsc === '1') {
      count++;
      await gate.promise;
    }
    await route.fallback();
  });
  const refresh = button(page, label);
  try {
    await refresh.press('Enter');
    await expect.poll(() => count).toBe(1);
    const checking = button(page, 'Checking…');
    await expect(checking).toBeDisabled();
    await expect(checking).toHaveAttribute('aria-live', 'polite');
    await expect(checking).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
  } finally {
    gate.resolve();
  }
  await expect(refresh).toBeEnabled();
  await expect(refresh).toBeFocused();
  expect(count).toBe(1);
  await page.unroute(match);
}

test('request payment refresh keeps the chosen method and keyboard focus', async ({
  page,
  student,
  db,
}) => {
  await seedCashOnlyRequest(db, student.id);
  await page.goto(`/dashboard/requests/${student.id}?step=payment`);
  await expect(page.getByRole('region', { name: 'Payment', exact: true })).toBeFocused();
  await button(page, /Cash at pickup/).press('Space');
  await checkRefresh(page, 'Refresh status');
  await expect(button(page, 'Confirm cash at pickup')).toBeEnabled();
  expect(await savedRequests(db, student)).toMatchObject([{ cashConfirmed: false }]);
});

async function openPendingReturn(page: Page, db: Pool, student: Parameters<typeof savedRequests>[1]) {
  await reviewCertificate(page);
  await button(page, /GCash/).click();
  await button(page, 'Proceed to online checkout').click();
  await expect(page.getByRole('heading', { name: 'Test checkout' })).toBeVisible();
  const [request] = await savedRequests(db, student);
  await db.query(
    `UPDATE "checkoutAttempt" SET state = 'STARTING', "providerSessionId" = NULL WHERE id = $1`,
    [request.currentAttemptId],
  );
  await page.goto(`/dashboard/payments/success?paymentId=${request.paymentId}`);
  return request;
}

test('checkout return and verification prevent repeated status checks', async ({
  page,
  student,
  db,
}) => {
  const request = await openPendingReturn(page, db, student);
  await checkRefresh(page, 'Check payment status');
  await db.query(`UPDATE "checkoutAttempt" SET state = 'COMPLETED' WHERE id = $1`, [
    request.currentAttemptId,
  ]);
  await page.goto(`/dashboard/requests/${request.id}?step=payment`);
  await expect(page.getByRole('region', { name: 'Payment', exact: true })).toBeFocused();
  await checkRefresh(page, 'Refresh status');
});

for (const outcome of ['paid', 'expired', 'moved focus']) {
  test(`checkout return keeps keyboard navigation on track: ${outcome}`, async ({
    page,
    student,
    db,
  }) => {
    const request = await openPendingReturn(page, db, student);
    const expired = outcome === 'expired';
    const back = page.getByRole('link', { name: 'Back to transactions' });
    const gate = Promise.withResolvers<void>();
    await page.route('**/dashboard/payments/success?*', async (route) => {
      if (route.request().headers().rsc === '1') await gate.promise;
      await route.fallback();
    });
    try {
      await button(page, 'Check payment status').press('Enter');
      await expect(button(page, 'Checking…')).toBeFocused();
      if (outcome === 'moved focus') {
        await page.keyboard.press('Tab');
        await expect(back).toBeFocused();
      }
      await db.query(
        `UPDATE payment SET status = $2, "failureReason" = $3 WHERE id = $1`,
        [request.paymentId, expired ? 'Failed' : 'Paid', expired ? 'Checkout session expired' : null],
      );
    } finally {
      gate.resolve();
    }
    const heading = page.getByRole('heading', {
      name: expired ? 'Checkout expired' : 'Payment confirmed',
    });
    await expect(heading).toBeVisible();
    if (outcome === 'moved focus') {
      await expect(back).toBeFocused();
      return;
    }
    await expect(heading).toBeFocused();
    await page.keyboard.press('Tab');
    const next = expired ? back : page.getByRole('link', { name: 'Continue to appointment' });
    await expect(next).toBeFocused();
  });
}

test('legacy cancellation link does not contradict a paid request', async ({
  page,
  student,
  db,
}) => {
  await seedCashOnlyRequest(db, student.id);
  await db.query(`UPDATE payment SET status = 'Paid', channel = 'CASH' WHERE id = $1`, [
    student.id,
  ]);
  await page.goto('/dashboard/payments?canceled=1');
  const main = page.getByRole('main');
  await expect(main).toContainText('₱110,000 · Paid');
  await expect(main).not.toContainText('no payment was taken');
  await expect(main.getByRole('status')).toContainText(/before paying again/i);
});

test('tracker distinguishes pending checkout from a new payment', async ({
  page,
  student,
  db,
}) => {
  await reviewCertificate(page);
  await button(page, /GCash/).click();
  await button(page, 'Proceed to online checkout').click();
  await expect(page.getByRole('heading', { name: 'Test checkout' })).toBeVisible();
  const [request] = await savedRequests(db, student);
  for (const [state, name] of [
    ['ACTIVE', 'Manage checkout'],
    ['STARTING', 'Manage checkout'],
    ['COMPLETED', 'Check payment status'],
    ['INACTIVE', 'Pay now'],
    ['UNKNOWN', 'Check payment status'],
  ]) {
    await db.query('UPDATE "checkoutAttempt" SET state = $1 WHERE id = $2', [
      state,
      request.currentAttemptId,
    ]);
    await page.goto('/dashboard/transactions');
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute(
      'href',
      `/dashboard/requests/${request.id}?step=payment`,
    );
  }
  await page.getByRole('link', { name: 'Check payment status' }).press('Enter');
  await expect(page.getByRole('main')).toContainText("Please don't pay again");
});

test('online confirmation hands off one pending payment to simulated checkout', async ({
  page,
  student,
  db,
}) => {
  await reviewCertificate(page);
  await button(page, /GCash/).click();
  await expect(page.getByText(/processed by Xendit/)).toBeVisible();
  await button(page, 'Proceed to online checkout').click();
  await expect(page.getByRole('heading', { name: 'Test checkout' })).toBeVisible();
  const saved = await savedRequests(db, student);
  expect(saved).toMatchObject([
    {
      channel: 'GCASH',
      amount: 150,
      requestStatus: 'Pending',
      paymentStatus: 'Pending',
      currentAttemptId: expect.any(String),
    },
  ]);
  await expect(page).toHaveURL(`https://checkout.example.test/${saved[0].currentAttemptId}`);
  expect(receipts(student)).toHaveLength(1);
});
