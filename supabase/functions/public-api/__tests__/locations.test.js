import { describe, expect, it, vi } from 'vitest';
import { actorOf, handle } from '../core.js';
import {
  answerLocations,
  distanceMeters,
  firstMove,
  parseDeviceIds,
  parseLocationQuery,
} from '../locations.js';

const KEY = `vf_${'b'.repeat(40)}`;
const ORG = 'a2000000-0000-0000-0000-000000000000';
const BASE = 'https://api.example.com/functions/v1/public-api';
const NOW = Date.parse('2026-12-07T05:00:00Z'); // 07:00 in Israel, a Monday
const okAuth = { status: 200, org_id: ORG, key_id: 'k1', limit: 60, remaining: 59, reset: 1 };

const params = (query) => new URLSearchParams(query);
const at = (minutes) => new Date(NOW + minutes * 60000).toISOString();
// About 111 m per 0.001 degree of latitude.
const fix = (minutes, latOffset = 0, extra = {}) => ({
  deviceId: 7,
  latitude: 32.08 + latOffset,
  longitude: 34.78,
  speed: 10,
  course: 90,
  fixTime: at(minutes),
  valid: true,
  attributes: { ignition: true, motion: latOffset > 0 },
  address: 'רחוב הרצל 1',
  ...extra,
});

const vehicle = {
  vehicle_id: 'v7',
  traccar_device_id: 7,
  name: 'משאית',
  plate_number: '12-345-67',
};
const context = (overrides = {}) => ({
  vehicles: [vehicle],
  policy: null,
  periods: [],
  ...overrides,
});

describe('parsing', () => {
  it('reads device IDs as a list or repeated', () => {
    expect(parseDeviceIds(params(''))).toBeNull();
    expect(parseDeviceIds(params('device_id=1,2&device_id=2'))).toEqual([1, 2]);
    expect(parseDeviceIds(params('device_id=a'))).toBe(false);
  });

  it('checks each route', () => {
    expect(parseLocationQuery('live', params(''), NOW).deviceIds).toBeNull();
    expect(
      parseLocationQuery('route', params('device_id=1,2&from=2026-12-06&to=2026-12-07'), NOW).error,
    ).toMatch(/one/);
    expect(
      parseLocationQuery('route', params('device_id=1&from=2026-12-07&to=2026-12-06'), NOW).error,
    ).toMatch(/after/);
    expect(
      parseLocationQuery('trips', params('device_id=1&from=2026-11-01&to=2026-11-20'), NOW).error,
    ).toMatch(/7 days/);
    const ok = parseLocationQuery(
      'route',
      params(`device_id=1&from=2026-12-06T00:00:00Z&to=2026-12-09T00:00:00Z`),
      NOW,
    );
    expect(ok.to).toBe(NOW); // never past now
    expect(
      parseLocationQuery('movement', params(`device_id=1&since=${at(-60)}`), NOW).minMeters,
    ).toBe(300);
    expect(
      parseLocationQuery('movement', params(`device_id=1&since=${at(-13 * 60)}`), NOW).error,
    ).toMatch(/12 hours/);
    expect(
      parseLocationQuery('movement', params(`device_id=1&since=${at(-60)}&min_meters=10`), NOW)
        .error,
    ).toMatch(/min_meters/);
    expect(parseLocationQuery('movement', params(`since=${at(-60)}`), NOW).error).toMatch(
      /device_id/,
    );
  });
});

describe('movement', () => {
  it('measures straight-line distance', () => {
    const d = distanceMeters(
      { latitude: 32.08, longitude: 34.78 },
      { latitude: 32.081, longitude: 34.78 },
    );
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(115);
  });

  it('ignores parking drift and finds the first position far enough away', () => {
    expect(firstMove([fix(-60), fix(-50, 0.0002), fix(-40, -0.0001)], 300).moved).toBe(false);
    expect(firstMove([fix(-30, 0.004), fix(-60), fix(-40, 0.001)], 300)).toEqual({
      moved: true,
      first_moved_at: at(-30),
    });
    expect(firstMove([fix(-60)], 300).moved).toBe(false);
    // A fix at 0,0 (no GPS) is not a move.
    expect(firstMove([fix(-60), fix(-50, 0, { latitude: 0, longitude: 0 })], 300).moved).toBe(
      false,
    );
  });

  it('answers yes or no and when, never where, even in private time', async () => {
    const traccar = vi.fn(async (path) =>
      path === '/api/devices'
        ? [{ id: 7, status: 'online', lastUpdate: at(-1) }]
        : [fix(-50), fix(-20, 0.01)],
    );
    const query = parseLocationQuery('movement', params(`device_id=7&since=${at(-90)}`), NOW);
    const periods = [{ traccar_device_id: 7, started_at: at(-600), ended_at: null }];
    const { data } = await answerLocations('movement', query, {
      context: context({ periods }),
      traccar,
      now: NOW,
    });
    expect(data[0]).toMatchObject({ moved: true, first_moved_at: at(-20), reports_since: 2 });
    expect(JSON.stringify(data)).not.toMatch(/latitude|address/);
  });
});

describe('privacy', () => {
  const traccar = vi.fn(async (path) =>
    path === '/api/devices'
      ? [{ id: 7, status: 'online', lastUpdate: at(-1), positionId: 99 }]
      : [fix(-1, 0.001)],
  );

  it('shows the live place in working hours', async () => {
    const policy = {
      hide_outside_hours: true,
      work_days: [0, 1, 2, 3, 4],
      work_start: '06:00',
      work_end: '18:00',
    };
    const { data } = await answerLocations(
      'live',
      { deviceIds: [7] },
      {
        context: context({ policy }),
        traccar,
        now: NOW,
      },
    );
    expect(data[0].hidden).toBeNull();
    expect(data[0].position).toMatchObject({
      latitude: 32.081,
      speed_kmh: 18.5,
      address: 'רחוב הרצל 1',
    });
  });

  it('hides it outside working hours and in private time', async () => {
    const policy = {
      hide_outside_hours: true,
      work_days: [0, 1, 2, 3, 4],
      work_start: '08:00',
      work_end: '18:00',
    };
    const hours = await answerLocations(
      'live',
      { deviceIds: [7] },
      { context: context({ policy }), traccar, now: NOW },
    );
    expect(hours.data[0]).toMatchObject({ hidden: 'hours', position: null, status: 'online' });
    const periods = [{ traccar_device_id: 7, started_at: at(-30), ended_at: null }];
    const priv = await answerLocations(
      'live',
      { deviceIds: [7] },
      { context: context({ periods }), traccar, now: NOW },
    );
    expect(priv.data[0]).toMatchObject({ hidden: 'private', position: null });
  });

  it('drops hidden route points and trip places', async () => {
    const periods = [{ traccar_device_id: 7, started_at: at(-45), ended_at: at(-15) }];
    const positions = [fix(-60), fix(-30, 0.001), fix(-10, 0.002)];
    const routeTraccar = vi.fn(async () => positions);
    const route = await answerLocations(
      'route',
      { deviceIds: [7], from: NOW - 3600000, to: NOW },
      {
        context: context({ periods }),
        traccar: routeTraccar,
      },
    );
    expect(route.data.points.map((p) => p.fix_time)).toEqual([at(-60), at(-10)]);
    expect(route.data.hidden_points).toBe(1);

    const tripTraccar = vi.fn(async () => [
      {
        startTime: at(-60),
        endTime: at(-50),
        distance: 5000,
        duration: 600000,
        startLat: 32,
        startLon: 34,
        startAddress: 'א',
      },
      {
        startTime: at(-40),
        endTime: at(-20),
        distance: 8000,
        duration: 1200000,
        startLat: 32,
        startLon: 34,
        startAddress: 'ב',
      },
    ]);
    const trips = await answerLocations(
      'trips',
      { deviceIds: [7], from: NOW - 3600000, to: NOW },
      {
        context: context({ periods }),
        traccar: tripTraccar,
      },
    );
    expect(trips.data.trips[0]).toMatchObject({
      start_address: 'א',
      hidden: null,
      duration_s: 600,
    });
    expect(trips.data.trips[1]).toMatchObject({
      start_address: null,
      start_latitude: null,
      hidden: 'private',
      distance_m: 8000,
    });
  });

  it('answers nothing for a vehicle outside the organization', async () => {
    const answer = await answerLocations(
      'route',
      { deviceIds: [8], from: 0, to: 1 },
      {
        context: context({ vehicles: [] }),
        traccar,
      },
    );
    expect(answer).toBeNull();
  });
});

describe('gateway', () => {
  const request = (path, headers = {}) =>
    new Request(`${BASE}${path}`, { headers: { Authorization: `Bearer ${KEY}`, ...headers } });
  const rpcFor = (auth) =>
    vi.fn(async (name) => {
      if (name === 'api_authorize') return auth;
      if (name === 'api_locations_context') return context();
      return null;
    });
  const traccar = vi.fn(async (path) =>
    path === '/api/devices' ? [{ id: 7, status: 'online', positionId: 1 }] : [fix(0)],
  );

  it('asks for the locations scope and records the look with the actor', async () => {
    const rpc = rpcFor(okAuth);
    const response = await handle(
      request('/v1/locations/live?device_id=7', {
        'X-Actor': encodeURIComponent('דנה כהן (ViperLogistics)'),
      }),
      { rpc, traccar },
    );
    expect(response.status).toBe(200);
    expect(rpc.mock.calls[0]).toEqual(['api_authorize', { p_key: KEY, p_scope: 'locations' }]);
    const log = rpc.mock.calls.find(([name]) => name === 'api_log_location_view')[1];
    expect(log).toMatchObject({
      p_org: ORG,
      p_key: 'k1',
      p_device_ids: [7],
      p_actor: 'דנה כהן (ViperLogistics)',
    });
  });

  it('refuses a key without the scope, and says when Traccar is not configured', async () => {
    expect(
      (await handle(request('/v1/locations/live'), { rpc: rpcFor({ status: 403 }), traccar }))
        .status,
    ).toBe(403);
    const off = await handle(request('/v1/locations/live'), { rpc: rpcFor(okAuth), traccar: null });
    expect(off.status).toBe(503);
    expect((await off.json()).error.code).toBe('not_configured');
  });

  it('checks the query before the database, and reports a Traccar failure', async () => {
    const rpc = rpcFor(okAuth);
    expect(
      (await handle(request('/v1/locations/route?device_id=7'), { rpc, traccar })).status,
    ).toBe(400);
    expect((await handle(request('/v1/locations/nowhere'), { rpc, traccar })).status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
    const broken = vi.fn(async () => {
      throw new Error('down');
    });
    const failed = await handle(request('/v1/locations/live'), { rpc, traccar: broken });
    expect(failed.status).toBe(502);
    expect(rpc.mock.calls.some(([name]) => name === 'api_log_location_view')).toBe(false);
  });

  it('decodes the actor and keeps it short', () => {
    expect(actorOf(new Headers({ 'X-Actor': encodeURIComponent('שרה') }))).toBe('שרה');
    expect(actorOf(new Headers({ 'X-Actor': '%E0%A4%A' }))).toBe('%E0%A4%A');
    expect(actorOf(new Headers({ 'X-Actor': 'x'.repeat(200) }))).toHaveLength(120);
    expect(actorOf(new Headers())).toBeNull();
  });
});
