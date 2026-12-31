import { describe, expect, it } from 'vitest';
import {
  LIVE_DELAY,
  REPLAY_MAX_SEGMENT,
  REPLAY_MIN_SEGMENT,
  createTrack,
  curveCoordinates,
  distanceMeters,
  interpolateCoordinates,
  lerpAngle,
  pushFix,
  replaySegmentDuration,
  trackActive,
  trackPosition,
} from '../motion';

const fix = (latitude, longitude, seconds, course = 0) => ({
  latitude,
  longitude,
  course,
  fixTime: new Date(Date.UTC(2026, 0, 1, 12, 0, seconds)).toISOString(),
});

describe('lerpAngle', () => {
  it('takes the short way across north', () => {
    expect(lerpAngle(350, 10, 0.5)).toBe(0);
    expect(lerpAngle(10, 350, 0.5)).toBe(0);
  });

  it('interpolates plainly when no wrap is needed', () => {
    expect(lerpAngle(90, 180, 0.5)).toBe(135);
  });

  it('normalizes the result into [0, 360)', () => {
    expect(lerpAngle(350, 10, 1)).toBe(10);
    expect(lerpAngle(10, 350, 1)).toBe(350);
  });
});

describe('interpolateCoordinates', () => {
  it('returns the midpoint and heading half way', () => {
    const result = interpolateCoordinates(fix(32, 34.7, 0, 0), fix(32.2, 34.9, 10, 90), 0.5);
    expect(result).toEqual({ latitude: 32.1, longitude: 34.8, course: 45 });
  });

  it('clamps progress to the segment', () => {
    const from = fix(32, 34.7, 0);
    const to = fix(32.2, 34.9, 10);
    expect(interpolateCoordinates(from, to, -1).latitude).toBe(32);
    expect(interpolateCoordinates(from, to, 2).latitude).toBe(32.2);
  });

  it('treats a missing course as north', () => {
    const result = interpolateCoordinates({ latitude: 0, longitude: 0 }, fix(0, 0, 0, 90), 1);
    expect(result.course).toBe(90);
  });
});

describe('distanceMeters', () => {
  it('measures one degree of latitude as about 111 km', () => {
    expect(distanceMeters(fix(32, 34.8, 0), fix(33, 34.8, 0))).toBeCloseTo(111195, -2);
  });
});

const KNOTS = 1 / 0.514444;
const METERS = 1 / 111195; // degrees of latitude

// Plays a vehicle driving north at 15 m/s that reports at `times` (s) and is heard `latency(i)`
// seconds later; the shown position every 100 ms, as { now (s), meters }.
const drive = (times, latency) => {
  const arrivals = times.map((time, i) => ({
    at: time + latency(i),
    position: { ...fix(32 + time * 15 * METERS, 34.8, time), speed: 15 * KNOTS },
  }));
  const [first, ...rest] = arrivals;
  const track = createTrack(first.position, first.at * 1000);
  const shown = [];
  for (let ms = first.at * 1000; ms <= arrivals.at(-1).at * 1000; ms += 100) {
    while (rest.length && rest[0].at * 1000 <= ms) {
      const next = rest.shift();
      pushFix(track, next.position, next.at * 1000);
    }
    shown.push({ now: ms / 1000, meters: (trackPosition(track, ms).latitude - 32) / METERS });
  }
  return shown;
};

const speeds = (shown) => shown.slice(1).map((it, i) => (it.meters - shown[i].meters) / 0.1);
const every = (interval, count) => Array.from({ length: count }, (_, i) => i * interval);

describe('live playback', () => {
  it('drives without a stop at the real speed, about ten seconds behind', () => {
    const shown = drive(every(10, 20), () => 1).filter((it) => it.now > 40);
    speeds(shown).forEach((speed) => {
      expect(speed).toBeGreaterThan(14);
      expect(speed).toBeLessThan(16);
    });
    shown.forEach((it) => {
      const behind = it.now - it.meters / 15;
      expect(behind).toBeGreaterThan(LIVE_DELAY / 1000);
      expect(behind).toBeLessThan(14);
    });
  });

  it('never stops when reports arrive unevenly', () => {
    const jitter = [0.5, 2.5, 1, 3, 0.5, 2, 3, 1.5];
    const shown = drive(every(10, 30), (i) => jitter[i % jitter.length]);
    speeds(shown.filter((it) => it.now > 60)).forEach((speed) => {
      expect(speed).toBeGreaterThan(10);
      expect(speed).toBeLessThan(20);
    });
  });

  it('waits longer for a device that reports every 20 seconds', () => {
    const shown = drive(every(20, 15), () => 1).filter((it) => it.now > 80);
    expect(Math.min(...speeds(shown))).toBeGreaterThan(10);
  });

  it('never moves backwards, also after a gap in the reports', () => {
    const shown = drive([0, 10, 20, 30, 75, 85, 95, 105, 115], () => 1);
    expect(Math.min(...speeds(shown))).toBeGreaterThan(-0.01);
  });

  it('ends on the last fix and rests there', () => {
    const track = createTrack(fix(32, 34.8, 0), 0);
    pushFix(track, fix(32.001, 34.8, 10), 10000);
    expect(trackActive(track, 11000)).toBe(true);
    expect(trackPosition(track, 60000)).toMatchObject({ latitude: 32.001, driving: false });
    expect(trackActive(track, 60000)).toBe(false);
  });

  it('ignores the same fix sent again and rests while the vehicle is parked', () => {
    const track = createTrack(fix(32, 34.8, 0), 0);
    pushFix(track, fix(32, 34.8, 0), 5000);
    expect(track.fixes).toHaveLength(1);
    pushFix(track, fix(32, 34.8, 10), 10000);
    expect(trackActive(track, 10000)).toBe(false);
  });

  it('teleports across a long jump, a long silence or a clock set back', () => {
    [fix(32.1, 34.8, 10), fix(32.001, 34.8, 600), fix(32.001, 34.8, -10)].forEach((next) => {
      const track = createTrack(fix(32, 34.8, 0), 0);
      pushFix(track, next, 10000);
      expect(trackPosition(track, 10000).latitude).toBe(next.latitude);
      expect(trackActive(track, 10000)).toBe(false);
    });
  });
});

describe('curveCoordinates', () => {
  const at = (north, east, seconds, course, speed = 10) => ({
    latitude: 32 + north * METERS,
    longitude: 34.8 + (east * METERS) / Math.cos((32 * Math.PI) / 180),
    course,
    speed: speed * KNOTS,
    time: seconds * 1000,
  });

  it('rounds a turn: leaves north and arrives east', () => {
    const corner = curveCoordinates(at(0, 0, 0, 0), at(60, 60, 10, 90), 0.5);
    const north = (corner.latitude - 32) / METERS;
    const east = ((corner.longitude - 34.8) / METERS) * Math.cos((32 * Math.PI) / 180);
    expect(north).toBeGreaterThan(35);
    expect(east).toBeLessThan(25);
  });

  it('starts and ends on the fixes', () => {
    const [from, to] = [at(0, 0, 0, 0), at(60, 60, 10, 90)];
    expect(curveCoordinates(from, to, 0).latitude).toBeCloseTo(from.latitude, 9);
    expect(curveCoordinates(from, to, 1).longitude).toBeCloseTo(to.longitude, 9);
  });

  it('keeps to the straight line when the reported course is wrong', () => {
    const middle = curveCoordinates(at(0, 0, 0, 180), at(100, 0, 10, 180), 0.5);
    expect((middle.latitude - 32) / METERS).toBeCloseTo(50, 0);
  });
});

describe('replaySegmentDuration', () => {
  it('compresses the real interval between points', () => {
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 10))).toBe(500);
  });

  it('keeps dense and sparse tracks within the playable range', () => {
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 0))).toBe(REPLAY_MIN_SEGMENT);
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 3600))).toBe(
      REPLAY_MAX_SEGMENT,
    );
  });

  it('follows the chosen speed (LIV-10)', () => {
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 10), 1)).toBe(2000);
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 10), 5)).toBe(2000);
    expect(replaySegmentDuration(fix(32, 34.8, 0), fix(32.001, 34.8, 60), 60)).toBe(1000);
  });

  it('copes with a missing fix time', () => {
    expect(replaySegmentDuration({ latitude: 0, longitude: 0 }, fix(0, 0, 0))).toBe(
      REPLAY_MIN_SEGMENT,
    );
  });
});
