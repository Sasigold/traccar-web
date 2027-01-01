import { test, expect, gotoReady } from './fixtures';

// LIV-09: on a tablet on its side the area's panel starts folded, so the page keeps its room;
// opening it is remembered.
test('the area panel starts folded on a tablet and remembers being opened', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a phone has the tab bar');
  await page.setViewportSize({ width: 1180, height: 820 });
  await gotoReady(page, '/settings/preferences');
  await expect(page.getByRole('navigation', { name: 'ניווט', exact: true })).toBeVisible();
  await expect(page.locator('.app-area-nav')).toHaveCount(0);
  await page.getByRole('button', { name: 'הרחבת התפריט' }).click();
  await expect(page.locator('.app-area-nav')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'כיווץ התפריט' })).toBeVisible();
  await expect(page.locator('.app-area-nav')).toBeVisible();
});
