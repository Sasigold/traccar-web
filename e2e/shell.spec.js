import { test, expect, gotoReady } from './fixtures';

// LIV-16: a skip link first, a title per screen, and the focus on the new screen's title.
test('skip to content, a page title, and focus on the title after moving', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard');
  await gotoReady(page, '/');
  await expect(page).toHaveTitle('מפה חיה · viper fleet');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'דילוג לתוכן' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();

  await page
    .getByRole('navigation', { name: 'ניווט' })
    .getByRole('link', { name: 'דוחות' })
    .click();
  await expect(page).toHaveTitle(/ · viper fleet$/);
  await expect(page.locator('#main-content h1')).toBeFocused();
});

// LIV-16: resting on a navigation item starts loading that screen.
test('hovering a navigation item loads its screen ahead', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the rail is a desktop navigation');
  await gotoReady(page, '/');
  const request = page.waitForRequest(/DashboardPage/);
  await page.getByRole('navigation').getByRole('link', { name: 'דשבורד' }).hover();
  await request;
});

test('the area panel lists the pages of the area, folds and remembers it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'the two-level menu is a desktop navigation');
  await gotoReady(page, '/settings/preferences');
  const panel = page.locator('.app-area-nav');
  await expect(panel.getByRole('link', { name: 'העדפות' })).toHaveAttribute('aria-current', 'page');
  await expect(
    page.locator('.app-rail').getByRole('link', { name: 'הגדרות', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'כיווץ התפריט' }).click();
  await expect(panel).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'הרחבת התפריט' }).click();
  await expect(panel).toBeVisible();
  // The map stands alone.
  await page.locator('.app-rail').getByRole('link', { name: 'מפה', exact: true }).click();
  await expect(panel).toHaveCount(0);
});

test('without the rail, the pages of an area open from the header', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones always have the drawer');
  await page.route('**/api/server', async (route) => {
    const response = await route.fetch();
    const server = await response.json();
    await route.fulfill({
      json: { ...server, attributes: { ...server.attributes, 'ui.disableTabs': true } },
    });
  });
  await gotoReady(page, '/settings/preferences');
  await expect(page.locator('.app-rail')).toHaveCount(0);
  await page.getByRole('button', { name: 'פתיחת התפריט' }).click();
  await expect(page.getByRole('link', { name: 'העדפות' })).toBeVisible();
});
