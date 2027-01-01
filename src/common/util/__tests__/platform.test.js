import { describe, expect, it } from 'vitest';
import { platformOf } from '../platform';

describe('platformOf', () => {
  it('knows Apple phones and tablets', () => {
    expect(
      platformOf({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)' }),
    ).toBe('ios');
    expect(
      platformOf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 5 }),
    ).toBe('ios');
  });
  it('gives everything else the Android conventions', () => {
    expect(platformOf({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9)' })).toBe('android');
    expect(
      platformOf({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', maxTouchPoints: 0 }),
    ).toBe('android');
    expect(platformOf()).toBe('android');
  });
});
