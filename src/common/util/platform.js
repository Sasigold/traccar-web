// The phone platform, for the interface to follow its conventions (MOB-01): the floating tab bar,
// centered titles and press-to-dim of iOS, or the navigation bar, start-aligned titles and ripple
// of Android. Anything that is not an Apple phone or tablet gets the Android conventions.
export const platformOf = ({ userAgent = '', maxTouchPoints = 0 } = {}) =>
  /iPhone|iPad|iPod/.test(userAgent) ||
  // An iPad asks for desktop sites with a Mac's name.
  (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
    ? 'ios'
    : 'android';

export const platform = typeof navigator === 'undefined' ? 'android' : platformOf(navigator);

// Opened from the home screen, not in a browser tab.
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (Reflect.get(window.navigator, 'standalone') === true ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches));
