import { afterEach, describe, expect, it, vi } from 'vitest';
import { onPlaybackFrame, playPositions, playedPosition, playedRoute } from '../livePlayback';

const fix = (latitude, seconds, deviceId = 1) => ({
  deviceId,
  latitude,
  longitude: 34.8,
  course: 0,
  fixTime: new Date(Date.UTC(2026, 0, 1, 12, 0, seconds)).toISOString(),
});
const point = (it) => [it.longitude, it.latitude, it.fixTime];

describe('livePlayback', () => {
  afterEach(() => playPositions([]));

  it('ends a route at the vehicle as it is shown, not at its latest report', () => {
    const [first, second] = [fix(32, 0), fix(32.001, 10)];
    playPositions([first], 0);
    playPositions([second], 10000);
    const route = playedRoute([point(first), point(second)], 1, 15000);
    expect(route).toHaveLength(2);
    expect(route[1][1]).toBeGreaterThan(32);
    expect(route[1][1]).toBeLessThan(32.001);
    expect(playedRoute([point(first), point(second)], 1, 60000).at(-1)).toEqual([34.8, 32.001]);
  });

  it('forgets a vehicle that is no longer shown', () => {
    playPositions([fix(32, 0), fix(32, 0, 2)], 0);
    playPositions([fix(32, 0)], 1000);
    expect(playedPosition(1, 1000)).not.toBeNull();
    expect(playedPosition(2, 1000)).toBeNull();
  });

  it('draws a frame after a teleport, so the camera goes there too', () => {
    const frames = [];
    vi.stubGlobal('requestAnimationFrame', (callback) => frames.push(callback));
    const now = performance.now();
    playPositions([fix(32, 0)], now);
    const latitudes = [];
    const stop = onPlaybackFrame((time) => latitudes.push(playedPosition(1, time).latitude));
    while (frames.length) frames.shift()(now);
    latitudes.length = 0;
    playPositions([fix(32.01, 600)], now);
    expect(frames).toHaveLength(1);
    frames.shift()(now);
    expect(latitudes).toEqual([32.01]);
    expect(frames).toHaveLength(0);
    stop();
    vi.unstubAllGlobals();
  });

  it('leaves the route alone for a vehicle that is not played back', () => {
    const points = [point(fix(32, 0))];
    expect(playedRoute(points, 9, 0)).toBe(points);
  });
});
