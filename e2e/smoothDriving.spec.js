/* eslint-disable import-x/no-unresolved -- the page imports the demo server's own modules */
import { test, expect, gotoReady } from './fixtures';

// Vehicles report every few seconds; the live map shows them about ten seconds late, so they
// drive without a stop between reports, and the camera stays on the followed one.
test('a driving vehicle moves all the time, not only when it reports', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'the same map code');
  // The basemap is not needed here.
  await page.route(/tiles\.openfreemap\.org\/styles/, (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
        layers: [],
      },
    }),
  );
  await gotoReady(page, '/');
  await page.locator('[data-row]').filter({ hasText: 'בתנועה' }).first().click();
  // Long enough for the first two reports (5 seconds apart in the demo) and the fly-in.
  await page.waitForTimeout(11_000);
  const { steps, drift } = await page.evaluate(async () => {
    const { map } = await import('/src/map/core/MapView.jsx');
    const { playedPosition } = await import('/src/map/core/livePlayback.js');
    const { default: store } = await import('/src/store/index.js');
    const { selectedId } = store.getState().devices;
    const samples = [];
    for (let i = 0; i <= 16; i += 1) {
      const now = await new Promise((resolve) => {
        requestAnimationFrame((time) => queueMicrotask(() => resolve(time)));
      });
      const { latitude, longitude } = playedPosition(selectedId, now);
      const { x, y } = map.project([longitude, latitude]);
      samples.push({ latitude, longitude, x, y });
      await new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
    }
    const meters = (a, b) =>
      Math.hypot(
        (a.latitude - b.latitude) * 111195,
        (a.longitude - b.longitude) * 111195 * Math.cos((a.latitude * Math.PI) / 180),
      );
    return {
      steps: samples.slice(1).map((it, i) => meters(it, samples[i])),
      drift: Math.max(...samples.map((it) => Math.hypot(it.x - samples[0].x, it.y - samples[0].y))),
    };
  });
  // Every half second it has moved on (about 3.5 m at the demo's 25 km/h), with no jump.
  expect(Math.min(...steps)).toBeGreaterThan(0.5);
  expect(Math.max(...steps)).toBeLessThan(12);
  // The followed vehicle stays where it is on the screen.
  expect(drift).toBeLessThan(4);
});
