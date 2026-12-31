// @ts-nocheck -- ARC-11: not type-clean yet; remove this line when fixing the file.
// Smooth vehicle motion: pure helpers shared by the live map (markers drive continuously, about
// ten seconds behind real time) and the replay page (the marker drives along the route instead
// of hopping between points).

// Live view: fixes are played back late, like a buffered video, so the next fix is already here
// when the marker reaches the last one and it never has to stop and wait.
export const LIVE_DELAY = 10000; // ms behind the fastest delivery seen; the least delay used
export const LIVE_MAX_DELAY = 30000; // ms, for devices that report less often than that
export const LIVE_MARGIN = 1000; // ms on top of the longest recent wait for a fix
export const LIVE_SNAP_DISTANCE = 5000; // m, farther jumps are not driving: teleport instead
export const LIVE_SNAP_GAP = 5 * 60 * 1000; // ms between fixes: the device was offline, teleport
const LIVE_SAMPLES = 8; // recent fixes the delay is worked out from
const LIVE_MAX_RATE = 1.25; // catching up never plays faster than this
const DRIVING_SPEED = 1.5; // m/s on screen, above GPS drift of a parked vehicle

// Replay: real time compressed by this factor, so one hour of driving plays in three minutes
// (the same pace as the old fixed 500 ms per point for a 10 s reporting interval).
export const REPLAY_TIME_SCALE = 20;
export const REPLAY_MIN_SEGMENT = 16; // ms, one frame: at 60× a dense track still keeps up
export const REPLAY_MAX_SEGMENT = 2000; // ms, parking gaps do not stall the playback

const EARTH_RADIUS = 6371000;
const METERS_PER_SECOND_PER_KNOT = 0.514444;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const lerp = (from, to, t) => from + (to - from) * t;

// Interpolate a bearing in degrees along the shortest arc; the result is normalized to [0, 360).
export const lerpAngle = (from, to, t) => {
  const delta = ((((to - from) % 360) + 540) % 360) - 180;
  return (((from + delta * t) % 360) + 360) % 360;
};

// Haversine distance in meters between two positions.
export const distanceMeters = (from, to) => {
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(a));
};

export const sameCoordinates = (a, b) =>
  a.latitude === b.latitude && a.longitude === b.longitude && (a.course ?? 0) === (b.course ?? 0);

// Coordinates and heading at fraction t of the way from one position to the next. The result
// carries only the moving fields; the caller spreads it over whichever position it is based on.
export const interpolateCoordinates = (from, to, t) => {
  const fraction = clamp(t, 0, 1);
  return {
    latitude: lerp(from.latitude, to.latitude, fraction),
    longitude: lerp(from.longitude, to.longitude, fraction),
    course: lerpAngle(from.course ?? 0, to.course ?? 0, fraction),
  };
};

const fixTimeGap = (from, to) => {
  const gap = new Date(to.fixTime) - new Date(from.fixTime);
  return Number.isFinite(gap) ? Math.abs(gap) : 0;
};

// Playback time for one replay segment, derived from the real time the vehicle took.
// LIV-10: `scale` is the chosen speed (1×, 5×, 20×, 60× real time).
export const replaySegmentDuration = (from, to, scale = REPLAY_TIME_SCALE) =>
  clamp(fixTimeGap(from, to) / scale, REPLAY_MIN_SEGMENT, REPLAY_MAX_SEGMENT);

// Coordinates and heading at fraction t between two live fixes. The path leaves the first fix and
// enters the second along their reported courses and speeds (a cubic Hermite curve), so a turn is
// rounded instead of cut and the speed does not step at every fix. The pull of each end is limited
// by the distance between the fixes: a wrong course or speed cannot throw the vehicle off its way.
export const curveCoordinates = (from, to, t) => {
  const line = interpolateCoordinates(from, to, t);
  const seconds = (to.time - from.time) / 1000;
  const chord = distanceMeters(from, to);
  if (!(from.speed >= 0) || !(to.speed >= 0) || !(seconds > 0 && seconds <= 30) || chord < 5) {
    return line;
  }
  const metersPerDegree = toRadians(1) * EARTH_RADIUS;
  const scale = Math.cos(toRadians(from.latitude));
  const x = (to.longitude - from.longitude) * scale * metersPerDegree;
  const y = (to.latitude - from.latitude) * metersPerDegree;
  const tangent = (fix) => {
    const length = Math.min(fix.speed * METERS_PER_SECOND_PER_KNOT * seconds, chord * 1.2);
    const course = toRadians(fix.course ?? 0);
    const direction = [Math.sin(course), Math.cos(course)];
    // Heading away from where it went: reverse gear or a bad reading; use the straight line.
    const along = (direction[0] * x + direction[1] * y) / chord;
    return along < -0.2
      ? [(x / chord) * length, (y / chord) * length]
      : direction.map((it) => it * length);
  };
  const start = tangent(from);
  const end = tangent(to);
  const u = clamp(t, 0, 1);
  const h1 = u * (1 - u) ** 2;
  const h2 = u * u * (3 - 2 * u);
  const h3 = u * u * (u - 1);
  const east = h1 * start[0] + h2 * x + h3 * end[0];
  const north = h1 * start[1] + h2 * y + h3 * end[1];
  return {
    latitude: from.latitude + north / metersPerDegree,
    longitude: from.longitude + east / (metersPerDegree * scale),
    course: line.course,
  };
};

// One device's playback: the fixes still to be shown, each with the time (ms, performance.now())
// the marker sets out for it (`start`) and reaches it (`at`). The first one was already reached.
const toFix = ({ latitude, longitude, course, speed, fixTime }, start, at) => ({
  latitude,
  longitude,
  course: course ?? 0,
  speed,
  time: Date.parse(fixTime),
  start,
  at,
});

export const createTrack = (position, now) => ({ fixes: [toFix(position, now, now)], samples: [] });

const dropReached = (track, now) => {
  while (track.fixes.length > 1 && track.fixes[1].at <= now) {
    track.fixes.shift();
  }
};

// Queue a new fix that arrived at `now`.
export const pushFix = (track, position, now) => {
  dropReached(track, now);
  const last = track.fixes.at(-1);
  const time = Date.parse(position.fixTime);
  const gap = time - last.time;
  if (gap === 0 && sameCoordinates(last, { ...position, course: position.course ?? 0 })) {
    return;
  }
  // Not a drive from the last fix: show the new place at once.
  if (!(gap >= 0) || gap > LIVE_SNAP_GAP || distanceMeters(last, position) > LIVE_SNAP_DISTANCE) {
    track.fixes = [toFix(position, now, now)];
    track.samples = [];
    return;
  }
  // Device clock to local clock: `latency` is how old the fix was on arrival (up to a constant,
  // the difference between the clocks), `wait` the same for the fix before it: how far behind the
  // marker must be for that one to be reached only now.
  track.samples.push({ latency: now - time, wait: gap <= LIVE_MAX_DELAY ? now - last.time : null });
  if (track.samples.length > LIVE_SAMPLES) {
    track.samples.shift();
  }
  const fastest = Math.min(...track.samples.map((it) => it.latency));
  const waits = track.samples.filter((it) => it.wait != null).map((it) => it.wait);
  const delay = clamp(
    Math.max(...waits, -Infinity) + LIVE_MARGIN,
    fastest + LIVE_DELAY,
    fastest + LIVE_MAX_DELAY,
  );
  const start = Math.max(now, last.at);
  // A sparse reporter that was driving is spread over a longer time than one just setting out.
  const longest = last.speed > 0 ? LIVE_MAX_DELAY : LIVE_DELAY;
  const shortest = gap ? Math.min(gap / LIVE_MAX_RATE, longest) : 500;
  track.fixes.push(toFix(position, start, Math.max(time + delay, start + shortest)));
};

// Whether the marker still has somewhere to go.
export const trackActive = (track, now) => {
  dropReached(track, now);
  return track.fixes.some((fix, index) => index > 0 && !sameCoordinates(track.fixes[0], fix));
};

// Where the vehicle is shown at `now`: coordinates and heading, whether it is seen driving, and
// the fix time (ms) of the last fix it reached.
export const trackPosition = (track, now) => {
  dropReached(track, now);
  const [from, to] = track.fixes;
  if (!to) {
    const { latitude, longitude, course, time } = from;
    return { latitude, longitude, course, time, driving: false };
  }
  return {
    ...curveCoordinates(from, to, (now - to.start) / (to.at - to.start)),
    time: from.time,
    driving: distanceMeters(from, to) / ((to.at - to.start) / 1000) > DRIVING_SPEED,
  };
};
