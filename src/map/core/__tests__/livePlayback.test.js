import { afterEach, describe, expect, it } from 'vitest';
import { playPositions, playedPosition, playedRoute } from '../livePlayback';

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

  it('leaves the route alone for a vehicle that is not played back', () => {
    const points = [point(fix(32, 0))];
    expect(playedRoute(points, 9, 0)).toBe(points);
  });
});
