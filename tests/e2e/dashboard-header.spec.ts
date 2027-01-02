import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures';

// Measure the final layout immediately after a sidebar toggle.
test.use({ reducedMotion: 'reduce' });

async function expectHeaderFits(header: Locator) {
  // The dashboard clips overflow. Page width and focus alone miss covered controls.
  await expect(header).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() =>
      header.evaluate((banner) => {
        const bounds = banner.getBoundingClientRect();
        const items = Array.from(banner.querySelectorAll('button, a, [aria-current="page"]'));
        const boxes = items.map((item) => item.getBoundingClientRect());
        return items
          .filter((item, index) => {
            const box = boxes[index];
            const inside =
              box.width > 0 &&
              box.height > 0 &&
              box.left >= bounds.left &&
              box.right <= bounds.right &&
              box.top >= bounds.top &&
              box.bottom <= bounds.bottom;
            const overlaps = boxes.some(
              (other) =>
                other !== box &&
                other.left < box.right &&
                other.right > box.left &&
                other.top < box.bottom &&
                other.bottom > box.top,
            );
            return !inside || overlaps || item.scrollWidth > item.clientWidth;
          })
          .map((item) => item.getAttribute('aria-label') ?? item.textContent);
      }),
    )
    .toEqual([]);
}

test('student header controls stay separate and keyboard reachable at 200% text', async ({
  page,
  signIn,
}, testInfo) => {
  const narrow = testInfo.project.name === 'narrow';
  await page.setViewportSize({ width: narrow ? 320 : 768, height: 812 });
  await signIn();
  await page.goto('/dashboard/requests/new');
  const header = page.getByRole('banner');
  const sidebar = header.getByRole('button', { name: 'Toggle sidebar' });
  const dashboard = header.getByRole('link', { name: 'Dashboard' });
  await expect(sidebar).toHaveAttribute('aria-expanded', String(!narrow));
  await page.evaluate(() => document.fonts.ready);
  // The usual single row is 50px tall, excluding the mobile bottom border.
  await expect(header).toHaveJSProperty('clientHeight', 50);
  await expectHeaderFits(header);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  await expect(header.getByText('Request', { exact: true })).toBeVisible();
  await expectHeaderFits(header);

  await sidebar.focus();
  await expect(sidebar).toBeFocused();
  for (const control of [
    dashboard,
    header.getByRole('button', { name: 'Toggle theme' }),
    header.getByRole('button', { name: /^Notifications/ }),
    header.getByRole('button', { name: 'Account menu' }),
  ]) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport({ ratio: 1 });
  }

  if (!narrow) {
    for (const expanded of ['false', 'true']) {
      await sidebar.click();
      await expect(sidebar).toHaveAttribute('aria-expanded', expanded);
      await expectHeaderFits(header);
    }
  }

  await dashboard.click();
  await expect(page).toHaveURL('/dashboard');
  await expect(dashboard).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('font-size', '32px');
  await expectHeaderFits(header);
});

test('Notifications opens with a level-two heading and returns focus on Escape', async ({
  page,
  signIn,
}) => {
  await signIn();
  await page.goto('/dashboard');
  const bell = page.getByRole('banner').getByRole('button', { name: /^Notifications/ });
  await bell.press('Enter');
  const popup = page.getByRole('dialog', { name: 'Notifications' });
  await expect(popup.getByRole('heading', { name: 'Notifications', level: 2 })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();
  await expect(bell).toBeFocused();
});

async function expectAccountFocusReturn(trigger: Locator, previousControl: Locator) {
  const page = trigger.page();
  await trigger.press('Enter');
  const menu = page.getByRole('menu');
  const signOut = menu.getByRole('menuitem', { name: 'Sign Out' });
  await expect(signOut).toBeVisible();
  await page.keyboard.press('End');
  await expect(signOut).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await expect(trigger).toBeInViewport();
  await page.keyboard.press('Shift+Tab');
  await expect(previousControl).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
}

test('Escape returns focus to the account button that opened the menu', async ({
  page,
  signIn,
}, testInfo) => {
  await signIn();
  await page.goto('/dashboard');
  const header = page.getByRole('banner');
  const toggle = header.getByRole('button', { name: 'Toggle sidebar' });
  const narrow = testInfo.project.name === 'narrow';
  await expect(toggle).toHaveAttribute('aria-expanded', String(!narrow));

  await expectAccountFocusReturn(
    header.getByRole('button', { name: 'Account menu' }),
    header.getByRole('button', { name: /^Notifications/ }),
  );

  if (narrow) await toggle.press('Enter');
  const sidebar = narrow
    ? page.getByRole('dialog', { name: 'Navigation' })
    : page.getByRole('complementary', { name: 'Student workspace' });
  await expectAccountFocusReturn(
    sidebar.getByRole('button', { name: /Test Student/ }),
    sidebar.getByRole('button', { name: 'Legal' }),
  );

  if (narrow) {
    await page.keyboard.press('Escape');
    await expect(sidebar).toBeHidden();
    await expect(toggle).toBeFocused();
  }
});
