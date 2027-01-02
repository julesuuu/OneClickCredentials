import { expect, test } from './fixtures';

test('reload warns about profile edits and saving persists them', async ({ page, student, db }) => {
  await db.query(
    `UPDATE "studentProfile" SET "firstName" = 'TEST', "lastName" = 'STUDENT',
       citizenship = 'FILIPINO', "civilStatus" = 'SINGLE', address = 'TEST ADDRESS',
       gender = 'OTHER', "phoneNumber" = '09123456789', course = 'BSIT', "yearLevel" = 'FIRST_YEAR'
     WHERE "userId" = $1`,
    [student.id],
  );
  await page.goto('/dashboard/profile');
  const firstName = page.getByLabel('First name');
  await firstName.click();
  await firstName.fill('Example');
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeEnabled();
  const warning = page.waitForEvent('dialog').then(async (prompt) => {
    await prompt.dismiss();
    return prompt.type();
  });
  await page.evaluate(() => location.reload());
  expect(await warning).toBe('beforeunload');
  await expect(firstName).toHaveValue('Example');
  await save.press('Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/dashboard/profile');
  await expect(firstName).toHaveValue('EXAMPLE');
  await expect(save).toBeDisabled();
});

test('legacy profile validation and discard keep unsaved edits recoverable', async ({
  page, student,
}) => {
  await page.goto('/dashboard/profile');
  const main = page.getByRole('main');
  await expect(main).toContainText(student.email);
  const firstName = main.getByLabel('First name');
  await firstName.fill('Example');
  await main.getByLabel('Last name').fill('Student');
  await main.getByLabel('Address', { exact: true }).fill('Test address');
  await main.getByRole('button', { name: 'Save changes' }).press('Enter');
  await expect(page.locator('#citizenship')).toBeFocused();
  await expect(main.getByRole('link', { name: /Gender: Select your gender/ })).toBeVisible();

  const cancel = main.getByRole('button', { name: 'Cancel', exact: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await cancel.press('Enter');
  const dialog = page.getByRole('alertdialog', { name: 'Discard profile changes?' });
  await expect(dialog.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(cancel).toBeFocused();
  await expect(firstName).toHaveValue('Example');
  await cancel.press('Enter');
  await dialog.getByRole('button', { name: 'Discard changes' }).press('Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto('/dashboard/profile');
  await expect(firstName).toHaveValue('');
  await cancel.press('Enter');
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('first password setup explains mismatches and retains keyboard focus', async ({
  page, student,
}) => {
  await page.goto('/dashboard/security');
  const main = page.getByRole('main');
  const password = main.getByLabel('New password', { exact: true });
  const confirmation = main.getByLabel('Confirm password');
  const save = page.getByRole('button', { name: 'Save password' });
  await expect(main.locator('form').filter({ has: save })).toHaveAttribute('method', 'post');
  const example = `Example-${student.id}`;
  await password.fill(example);
  await confirmation.fill(`${example}-different`);
  await save.press('Enter');
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toHaveAttribute('aria-invalid', 'true');
  await expect(confirmation).toHaveAccessibleDescription(/passwords do not match/i);
  await confirmation.fill(example);
  await expect(main.getByRole('alert')).toHaveCount(0);
  await expect(confirmation).not.toHaveAttribute('aria-invalid', 'true');
  const gate = Promise.withResolvers<void>();
  let submissions = 0;
  await page.route('**/dashboard/security', async (route) => {
    if (route.request().headers()['next-action']) {
      submissions++;
      await gate.promise;
    }
    await route.fallback();
  });
  try {
    await save.press('Enter');
    const saving = main.getByRole('button', { name: 'Saving…' });
    await expect(saving).toBeDisabled();
    await expect(saving).toBeFocused();
    await page.keyboard.press('Enter');
  } finally {
    gate.resolve();
  }
  await expect(main.getByRole('heading', { name: 'Change Password' })).toBeVisible();
  expect(submissions).toBe(1);
  await expect(main.getByRole('heading', { name: 'Security' })).toBeFocused();
  await expect(page).toHaveTitle(/Security/);
  const enable = main.getByRole('button', { name: 'Enable Two-Factor' });
  await enable.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(enable).toBeFocused();
});
