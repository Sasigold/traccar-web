// The live map's vehicles as they are shown now: one playback track per device (see motion.js),
// outside React. The markers, the follow camera, the accuracy circle and the trails all read the
// same tracks in the same animation frame, so they move as one.
import { createTrack, pushFix, trackActive, trackPosition } from './motion';

const tracks = new Map();
const listeners = new Set();
let frame = null;
// One more frame is drawn after the last vehicle arrived, so it is seen at rest, and one after
// every update, so the camera also follows a vehicle that was moved at once (a teleport).
let moving = false;

const step = (time) => {
  frame = null;
  listeners.forEach((listener) => listener(time));
  schedule();
};

const schedule = () => {
  if (frame != null || !listeners.size) return;
  const now = performance.now();
  const active = [...tracks.values()].some((track) => trackActive(track, now));
  if (active || moving) {
    moving = active;
    frame = requestAnimationFrame(step);
  }
};

// The latest position of every vehicle that moves smoothly; the others are forgotten.
export const playPositions = (positions, now = performance.now()) => {
  const seen = new Set();
  positions.forEach((position) => {
    seen.add(position.deviceId);
    const track = tracks.get(position.deviceId);
    if (track) {
      pushFix(track, position, now);
    } else {
      tracks.set(position.deviceId, createTrack(position, now));
    }
  });
  [...tracks.keys()].filter((id) => !seen.has(id)).forEach((id) => tracks.delete(id));
  moving = true;
  schedule();
};

// Where a vehicle is shown, or null when it is shown at its latest position.
export const playedPosition = (deviceId, now = performance.now()) => {
  const track = tracks.get(deviceId);
  return track ? trackPosition(track, now) : null;
};

// Called on every animation frame while any vehicle is on its way, once when all arrived, and
// once after every update.
export const onPlaybackFrame = (listener) => {
  listeners.add(listener);
  schedule();
  return () => {
    listeners.delete(listener);
    if (!listeners.size && frame != null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  };
};

// A route of [longitude, latitude, fixTime] points, cut where the vehicle is shown now: the part
// it has not driven yet on screen is left out.
export const playedRoute = (points, deviceId, now) => {
  const shown = playedPosition(deviceId, now);
  if (!shown) return points;
  const reached = points.filter((point) => !(Date.parse(point[2]) > shown.time));
  return [...reached, [shown.longitude, shown.latitude]];
};
