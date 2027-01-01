import { devices } from '@playwright/test';
import { test, expect, gotoReady, axe, formatViolations } from './fixtures';

// MOB-01: on a phone the web app behaves like an app of the phone.
const drag = async (page, from, by) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + by, { steps: 8 });
  await page.mouse.up();
};
const middle = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 12) };
};

test.describe('phone app', () => {
  test.skip(({ isMobile }) => !isMobile, 'phones only');

  test('the map fills the screen and the list is a sheet that is pulled up and down', async ({
    page,
  }) => {
    await gotoReady(page, '/');
    const sheet = page.locator('[data-fleet-sheet]');
    await expect(sheet).toHaveAttribute('data-fleet-sheet', 'peek');
    const handle = sheet.getByRole('button', { name: /רכבים · / });
    await expect(handle).toBeVisible();
    expect((await page.locator('.maplibregl-map').boundingBox()).y).toBe(0);
    // The logo's bar is not on the map.
    await expect(page.locator('.app-topbar')).toHaveCount(0);

    await drag(page, await middle(handle), -400);
    await expect(sheet).toHaveAttribute('data-fleet-sheet', 'open');
    await expect(page.getByText('Delivery Van').first()).toBeInViewport();

    const grip = sheet.getByRole('button', { name: 'כיווץ הכרטיס' });
    await expect.poll(async () => (await grip.boundingBox()).y).toBeLessThan(200);
    await drag(page, await middle(grip), 450);
    await expect(sheet).toHaveAttribute('data-fleet-sheet', 'peek');
    // A tap does the same.
    await handle.click();
    await expect(sheet).toHaveAttribute('data-fleet-sheet', 'open');
  });

  test('the map says when no updates arrive', async ({ page }) => {
    await page.clock.install();
    // Connected, one message, then silence.
    await page.routeWebSocket(/\/api\/socket/, (ws) => ws.send('{"positions":[]}'));
    await gotoReady(page, '/');
    await expect(page.locator('[data-fleet-sheet]')).toBeVisible();
    const status = page.getByRole('status', { name: /אין עדכונים|לא התקבלו|עדכון/ });
    await expect(status).toHaveCount(0);
    await page.clock.runFor(150_000);
    await expect(status).toBeVisible();
  });

  test('the alerts are a sheet that closes when pulled down', async ({ page }) => {
    await gotoReady(page, '/today');
    await page
      .getByRole('button', { name: /^התראות/, exact: false })
      .last()
      .click();
    const dialog = page.getByRole('dialog', { name: 'התראות' });
    await expect(dialog).toBeVisible();
    const title = dialog.getByRole('heading', { name: /^התראות/ });
    let y = Infinity;
    await expect
      .poll(async () => {
        const next = (await title.boundingBox()).y;
        const settled = Math.abs(next - y) < 1;
        y = next;
        return settled;
      })
      .toBe(true);
    await drag(page, await middle(title), 300);
    await expect(dialog).toHaveCount(0);
  });

  test('a tab page opens with a large title that shrinks on scroll', async ({ page }) => {
    await gotoReady(page, '/reports');
    await expect(page.locator('.app-topbar')).toHaveCount(0);
    const title = page.getByRole('heading', { level: 1 });
    const size = () => title.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    await expect.poll(size).toBe(28);
    await page.getByRole('main').getByRole('link').nth(7).scrollIntoViewIfNeeded();
    await page.mouse.move(200, 500);
    await page.mouse.wheel(0, 400);
    await expect.poll(size).toBe(17);
    await page.mouse.wheel(0, -2000);
    await expect.poll(size).toBe(28);
  });
});

test.describe('on an iPhone', () => {
  const { userAgent } = devices['iPhone 15'];
  test.use({ userAgent });
  test.skip(({ isMobile }) => !isMobile, 'phones only');

  test('the tabs float, and "More" says how to install the app', async ({ page }) => {
    await gotoReady(page, '/today');
    await expect(page.locator('html')).toHaveAttribute('data-platform', 'ios');
    const active = page.locator('.app-tabs .Mui-selected').first();
    expect(await active.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
      'rgb(53, 215, 214)',
    );
    const today = await axe(page).analyze();
    expect(today.violations, formatViolations(today.violations)).toEqual([]);

    await page.getByRole('button', { name: 'עוד', exact: true }).click();
    await page.getByRole('button', { name: /התקנת האפליקציה/ }).click();
    const dialog = page.getByRole('dialog', { name: /התקנת האפליקציה/ });
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await dialog.getByRole('button', { name: 'הבנתי' }).click();
    await expect(dialog).toHaveCount(0);
  });
});
