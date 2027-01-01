import { createContext, use } from 'react';

const noop = () => {};

const ShellContext = createContext({
  paletteOpen: false,
  openPalette: noop,
  closePalette: noop,
  eventsOpen: false,
  openEvents: noop,
  closeEvents: noop,
  hasAreaNav: false,
  areaNavOpen: true,
  toggleAreaNav: noop,
  chromeVisible: true,
  openAssistant: null,
});

export const useShell = () => use(ShellContext);

export default ShellContext;
