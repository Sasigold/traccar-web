import { DEFAULT_POLICY, hiddenReason, maskPositions, maskReportRow } from './privacy.js';

// Vehicle locations through the public API (INT-01 + SEC-12), for a key with the `locations`
// scope. Positions stay in Traccar: each answer is asked from Traccar with a read-only token and
// never stored here. The privacy rules are the app's own (privacy.js): what the app hides, the
// API hides, and every look is recorded in the view log by the caller (core.js).
//
//   GET /v1/locations/live?device_id=1,2          the last position of each vehicle (all if omitted)
//   GET /v1/locations/route?device_id=1&from=&to=  the positions in a range (up to 7 days)
//   GET /v1/locations/trips?device_id=1&from=&to=  the trips in a range (up to 7 days)
//   GET /v1/locations/movement?device_id=1,2&since=&min_meters=
//                                                 did each vehicle move since then: yes/no and when,
//                                                 never where (answered in hidden time too)
//
// `traccar(path, params)` resolves to Traccar's JSON; arrays in params become repeated parameters.
// Pure apart from that: unit-tested in __tests__/locations.test.js.

export const LOCATION_ROUTES = ['live', 'route', 'trips', 'movement'];
export const MAX_RANGE_DAYS = 7;
export const MAX_MOVEMENT_HOURS = 12;
export const MAX_DEVICES = 200;
export const MAX_MOVEMENT_DEVICES = 50;
export const DEFAULT_MIN_METERS = 300;
export const MIN_METERS_RANGE = [50, 5000];

const KNOTS_TO_KMH = 1.852;
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const round = (value, digits = 0) => {
  if (value == null || !Number.isFinite(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
};
const kmh = (knots) => round(Number(knots) * KNOTS_TO_KMH, 1);
const iso = (value) => (value ? new Date(value).toISOString() : null);

// "1,2" or device_id=1&device_id=2 → [1, 2]; null when the parameter is absent; false when invalid.
export const parseDeviceIds = (params) => {
  const raw = params.getAll('device_id');
  if (!raw.length) return null;
  const ids = raw
    .flatMap((value) => value.split(','))
    .map((value) => value.trim())
    .filter(Boolean);
  if (!ids.length || ids.some((value) => !/^\d{1,10}$/.test(value))) return false;
  return [...new Set(ids.map(Number))];
};

const parseTime = (value) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
};

// { deviceIds, from, to, minMeters } or { error } for a location request at `now` (ms).
export const parseLocationQuery = (route, params, now = Date.now()) => {
  const deviceIds = parseDeviceIds(params);
  if (deviceIds === false) {
    return { error: 'device_id must be Traccar device IDs: device_id=1,2 or repeated.' };
  }
  if (route === 'live') {
    if (deviceIds && deviceIds.length > MAX_DEVICES) {
      return { error: `At most ${MAX_DEVICES} device_id values.` };
    }
    return { deviceIds, from: now, to: now };
  }
  if (route === 'route' || route === 'trips') {
    if (!deviceIds || deviceIds.length !== 1) {
      return { error: 'Exactly one device_id is required.' };
    }
    const from = parseTime(params.get('from'));
    const to = parseTime(params.get('to'));
    if (from == null || to == null) {
      return { error: 'from and to are required, as ISO 8601 times.' };
    }
    if (to <= from) {
      return { error: 'to must be after from.' };
    }
    if (to - from > MAX_RANGE_DAYS * DAY) {
      return { error: `The range may be at most ${MAX_RANGE_DAYS} days.` };
    }
    return { deviceIds, from, to: Math.min(to, now) };
  }
  if (route === 'movement') {
    if (!deviceIds) {
      return { error: 'device_id is required.' };
    }
    if (deviceIds.length > MAX_MOVEMENT_DEVICES) {
      return { error: `At most ${MAX_MOVEMENT_DEVICES} device_id values.` };
    }
    const since = parseTime(params.get('since'));
    if (since == null) {
      return { error: 'since is required, as an ISO 8601 time.' };
    }
    if (since > now || since < now - MAX_MOVEMENT_HOURS * HOUR) {
      return { error: `since must be within the last ${MAX_MOVEMENT_HOURS} hours.` };
    }
    const rawMeters = params.get('min_meters');
    const minMeters = rawMeters == null ? DEFAULT_MIN_METERS : Number(rawMeters);
    const [low, high] = MIN_METERS_RANGE;
    if (!Number.isInteger(minMeters) || minMeters < low || minMeters > high) {
      return { error: `min_meters must be a whole number from ${low} to ${high}.` };
    }
    return { deviceIds, from: since, to: now, minMeters };
  }
  return { error: 'Unknown location route.' };
};

// Great-circle distance in meters.
export const distanceMeters = (a, b) => {
  const rad = (degrees) => (degrees * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const validFix = (position) =>
  Number.isFinite(position?.latitude) &&
  Number.isFinite(position?.longitude) &&
  !(position.latitude === 0 && position.longitude === 0) &&
  position.valid !== false;

// Did the vehicle move at least `minMeters` from where it first reported in the window? The time
// is that of the first position that far away. GPS drift while parked stays well under the
// minimum, so a straight-line distance is enough and the odometer is not trusted.
export const firstMove = (positions, minMeters) => {
  const fixes = (positions || [])
    .filter(validFix)
    .sort((a, b) => Date.parse(a.fixTime) - Date.parse(b.fixTime));
  if (fixes.length < 2) return { moved: false, first_moved_at: null };
  const anchor = fixes[0];
  const away = fixes.find((position) => distanceMeters(anchor, position) >= minMeters);
  return away
    ? { moved: true, first_moved_at: iso(away.fixTime) }
    : { moved: false, first_moved_at: null };
};

const positionOut = (position) =>
  position
    ? {
        latitude: round(position.latitude, 6),
        longitude: round(position.longitude, 6),
        speed_kmh: kmh(position.speed),
        course: round(position.course),
        address: position.address ?? null,
        fix_time: iso(position.fixTime),
        ignition: position.attributes?.ignition ?? null,
        motion: position.attributes?.motion ?? null,
      }
    : null;

const vehicleOut = (vehicle) => ({
  traccar_device_id: vehicle.traccar_device_id,
  vehicle_id: vehicle.vehicle_id,
  name: vehicle.name ?? null,
  plate_number: vehicle.plate_number ?? null,
});

export const privacyOf = (context) => ({
  policy: { ...DEFAULT_POLICY, ...(context?.policy || {}) },
  periods: context?.periods || [],
});

const live = async ({ vehicles, privacy, traccar, now }) => {
  const ids = vehicles.map((vehicle) => vehicle.traccar_device_id);
  const devices = ids.length ? await traccar('/api/devices', { id: ids }) : [];
  const deviceOf = new Map((devices || []).map((device) => [device.id, device]));
  const positionIds = (devices || []).map((device) => device.positionId).filter(Boolean);
  const positions = positionIds.length ? await traccar('/api/positions', { id: positionIds }) : [];
  const positionOf = new Map((positions || []).map((position) => [position.deviceId, position]));
  return vehicles.map((vehicle) => {
    const id = vehicle.traccar_device_id;
    const device = deviceOf.get(id);
    const position = positionOf.get(id) || null;
    // Hidden now, or hidden when the position was taken: either way the place is not shown.
    const hidden =
      hiddenReason(privacy, id, now) ||
      (position ? hiddenReason(privacy, id, position.fixTime) : null);
    return {
      ...vehicleOut(vehicle),
      status: device?.status ?? 'unknown',
      last_update: iso(device?.lastUpdate),
      hidden,
      position: hidden ? null : positionOut(position),
    };
  });
};

const route = async ({ vehicles, privacy, traccar, query }) => {
  const [vehicle] = vehicles;
  const positions = await traccar('/api/positions', {
    deviceId: vehicle.traccar_device_id,
    from: iso(query.from),
    to: iso(query.to),
  });
  const masked = maskPositions(
    (positions || []).map((position) => ({ ...position, deviceId: vehicle.traccar_device_id })),
    privacy,
  );
  return {
    ...vehicleOut(vehicle),
    from: iso(query.from),
    to: iso(query.to),
    points: masked.positions.filter(validFix).map((position) => ({
      latitude: round(position.latitude, 6),
      longitude: round(position.longitude, 6),
      speed_kmh: kmh(position.speed),
      fix_time: iso(position.fixTime),
    })),
    hidden_points: masked.hidden,
    hidden_distance_m: round(masked.hiddenDistance),
  };
};

const trips = async ({ vehicles, privacy, traccar, query }) => {
  const [vehicle] = vehicles;
  const rows = await traccar('/api/reports/trips', {
    deviceId: vehicle.traccar_device_id,
    from: iso(query.from),
    to: iso(query.to),
  });
  return {
    ...vehicleOut(vehicle),
    from: iso(query.from),
    to: iso(query.to),
    trips: (rows || []).map((raw) => {
      const row = maskReportRow({ ...raw, deviceId: vehicle.traccar_device_id }, privacy);
      return {
        start_time: iso(row.startTime),
        end_time: iso(row.endTime),
        distance_m: round(row.distance),
        duration_s: row.duration != null ? round(Number(row.duration) / 1000) : null,
        max_speed_kmh: kmh(row.maxSpeed),
        average_speed_kmh: kmh(row.averageSpeed),
        start_address: row.startAddress ?? null,
        end_address: row.endAddress ?? null,
        start_latitude: round(row.startLat, 6),
        start_longitude: round(row.startLon, 6),
        end_latitude: round(row.endLat, 6),
        end_longitude: round(row.endLon, 6),
        hidden: row.privacy ?? null,
      };
    }),
  };
};

const movement = async ({ vehicles, traccar, query }) => {
  const ids = vehicles.map((vehicle) => vehicle.traccar_device_id);
  const devices = ids.length ? await traccar('/api/devices', { id: ids }) : [];
  const deviceOf = new Map((devices || []).map((device) => [device.id, device]));
  return Promise.all(
    vehicles.map(async (vehicle) => {
      const id = vehicle.traccar_device_id;
      const positions = deviceOf.has(id)
        ? await traccar('/api/positions', {
            deviceId: id,
            from: iso(query.from),
            to: iso(query.to),
          })
        : [];
      const fixes = (positions || []).filter(validFix);
      const last = fixes.reduce(
        (latest, position) => Math.max(latest, Date.parse(position.fixTime) || 0),
        0,
      );
      return {
        ...vehicleOut(vehicle),
        since: iso(query.from),
        min_meters: query.minMeters,
        ...firstMove(fixes, query.minMeters),
        reports_since: fixes.length,
        last_report_at: iso(last || deviceOf.get(id)?.lastUpdate),
        status: deviceOf.get(id)?.status ?? 'unknown',
      };
    }),
  );
};

const ANSWERS = { live, route, trips, movement };

// The answer for a parsed query. `context` comes from api_locations_context: the key's
// organization's vehicles among the asked ones, its policy and private periods. Null when a single
// asked vehicle is not the organization's (the caller answers 404).
export const answerLocations = async (name, query, { context, traccar, now = Date.now() }) => {
  const vehicles = context?.vehicles || [];
  if ((name === 'route' || name === 'trips') && vehicles.length !== 1) {
    return null;
  }
  const data = await ANSWERS[name]({ vehicles, privacy: privacyOf(context), traccar, query, now });
  return { data };
};
