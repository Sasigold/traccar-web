import { PAGE_FADE, beat, pageSlide } from '../../theme/motion';
import { motion } from '../../theme/tokens';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useTranslation } from '../LocalizationProvider';
import { useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import useFeatures from '../../util/useFeatures';
import usePersistedState from '../../util/usePersistedState';
import ShellContext from './ShellContext';
import NavRail from './NavRail';
import AreaNav from './AreaNav';
import { useAreaNav } from './railModel';
import useNavItems from './navItems';
import TopBar from './TopBar';
import MobileTabs from './MobileTabs';
import ShortcutsDialog from './ShortcutsDialog';
import CommandPalette from './CommandPalette';
import AlertBanner from './AlertBanner';
import ImpersonationBanner from './ImpersonationBanner';
import { useAiAvailable } from '../../fleet/useAi';

// AI-01: loaded the first time it is opened.
const AssistantPanel = lazy(() => import('../assistant/AssistantPanel'));
// PRF-04: the alerts list is not in the first load, and listens to the store only from the first
// time it is opened. The search window (4 KB) is in it, so the first Ctrl+K opens at once and
// keeps what is typed; it is mounted once the app is idle, or when first opened.
const loadEvents = () => import('./EventsDrawer');
const EventsDrawer = lazy(loadEvents);
const whenIdle = (run) => {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(run, { timeout: 3000 });
    return () => window.cancelIdleCallback(handle);
  }
  const timer = setTimeout(run, 1500);
  return () => clearTimeout(timer);
};

// MOB-01: on a phone each page carries its own header, so the bar with the logo is only on the
// pages without one; the map is under everything, up to the edge of the screen.
const PHONE_BAR_PAGES = ['/today', '/emulator'];

// True from the first time `open` is true (kept mounted afterwards, for the closing motion).
const useOpenedOnce = (open) => {
  const [opened, setOpened] = useState(open);
  if (open && !opened) {
    setOpened(true);
  }
  return opened || open;
};

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.background.default,
    [theme.breakpoints.up('md')]: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr)',
      gridTemplateRows: 'auto minmax(0, 1fr)',
    },
    '@media print': {
      display: 'block',
      height: 'auto',
    },
  },
  withRail: {
    [theme.breakpoints.up('md')]: {
      gridTemplateColumns: 'auto minmax(0, 1fr)',
    },
  },
  withAreaNav: {
    [theme.breakpoints.up('md')]: {
      gridTemplateColumns: 'auto auto minmax(0, 1fr)',
    },
  },
  skip: {
    position: 'fixed',
    top: theme.spacing(1),
    insetInlineStart: theme.spacing(1),
    zIndex: theme.zIndex.tooltip,
    padding: theme.spacing(1, 2),
    borderRadius: theme.tokens.radius.pill,
    backgroundColor: theme.palette.cta.main,
    color: theme.palette.cta.contrastText,
    fontWeight: 600,
    textDecoration: 'none',
    transform: 'translateY(-200%)',
    '&:focus': {
      transform: 'none',
    },
    '@media print': {
      display: 'none',
    },
  },
  content: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    '@media print': {
      overflow: 'visible',
    },
  },
}));

const isEditable = (target) =>
  target?.isContentEditable || /^(input|textarea|select)$/i.test(target?.tagName || '');

const AppShell = ({ children }) => {
  const { classes, cx } = useStyles();
  const theme = useTheme();
  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const chromeVisible = !features.disableTabs;

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [idle, setIdle] = useState(false);
  useEffect(
    () =>
      whenIdle(() => {
        setIdle(true);
        loadEvents().catch(() => {});
      }),
    [],
  );
  const paletteMounted = useOpenedOnce(paletteOpen) || idle;
  const eventsMounted = useOpenedOnce(eventsOpen);
  // LIV-09: until the user folds or opens it, the area's panel is folded below a wide screen (a
  // tablet on its side keeps the room for the page).
  const wide = useMediaQuery(theme.breakpoints.up('lg'));
  const [areaNavChoice, setAreaNavChoice] = usePersistedState('areaNavOpen', null);
  const areaNavOpen = areaNavChoice ?? wide;
  const area = useAreaNav();
  const hasAreaNav = desktop && chromeVisible && Boolean(area);
  const aiAvailable = useAiAvailable();
  const t = useTranslation();

  // LIV-16: after moving to another screen, the focus goes to its title, not the menu item.
  const { pathname } = useLocation();
  const firstRouteRef = useRef(true);
  // MOB-01: on a phone a deeper page slides in and "back" slides the other way; moving between
  // the tabs only fades, as in the phone's own apps.
  const navigationType = useNavigationType();
  const navItems = useNavItems();
  const tabPage = navItems.some((item) => item.path === pathname);
  const moveRef = useRef(null);
  moveRef.current =
    desktop || (tabPage && navigationType !== 'POP')
      ? PAGE_FADE
      : pageSlide(theme.direction, navigationType === 'POP');
  useEffect(() => {
    if (firstRouteRef.current) {
      firstRouteRef.current = false;
      return undefined;
    }
    // BRD-03: a short fade between pages (180ms), without remounting the page.
    const slides = moveRef.current !== PAGE_FADE;
    beat(
      document.getElementById('main-content'),
      moveRef.current,
      slides ? motion.duration.slow : motion.duration.base,
      slides ? motion.easing.emphasized : motion.easing.standard,
    );
    const frame = requestAnimationFrame(() => {
      const heading = document.querySelector('#main-content h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  // The assistant keeps its conversation while closed; null until first opened.
  const [assistant, setAssistant] = useState(null);
  const openAssistant = useCallback(
    (question) => setAssistant({ open: true, question: question || null }),
    [],
  );

  const openPalette = useCallback(() => setPaletteOpen(true), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const openEvents = useCallback(() => setEventsOpen(true), []);
  const closeEvents = useCallback(() => setEventsOpen(false), []);
  const toggleAreaNav = useCallback(
    () => setAreaNavChoice(!areaNavOpen),
    [setAreaNavChoice, areaNavOpen],
  );

  useEffect(() => {
    const handleKeyDown = (event) => {
      // LIV-15: "?" opens the list of shortcuts.
      if (event.key === '?' && !isEditable(event.target) && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      const key = event.key?.toLowerCase();
      const command = key === 'k' && (event.ctrlKey || event.metaKey);
      const slash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!command && !slash) return;
      if (slash && isEditable(event.target)) return;
      event.preventDefault();
      setPaletteOpen(true);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const value = useMemo(
    () => ({
      paletteOpen,
      openPalette,
      closePalette,
      eventsOpen,
      openEvents,
      closeEvents,
      hasAreaNav,
      areaNavOpen,
      toggleAreaNav,
      chromeVisible,
      openAssistant: aiAvailable ? openAssistant : null,
    }),
    [
      paletteOpen,
      openPalette,
      closePalette,
      eventsOpen,
      openEvents,
      closeEvents,
      hasAreaNav,
      areaNavOpen,
      toggleAreaNav,
      chromeVisible,
      aiAvailable,
      openAssistant,
    ],
  );

  const showRail = desktop && chromeVisible;
  const showTabs = !desktop && chromeVisible;

  const showTopBar = desktop || !chromeVisible || PHONE_BAR_PAGES.includes(pathname);
  const ios = theme.platform === 'ios';

  const showAreaNav = hasAreaNav && areaNavOpen;

  const railWidth =
    (showRail ? theme.dimensions.railWidth : 0) + (showAreaNav ? theme.dimensions.areaNavWidth : 0);

  const vars = {
    '--shell-rail': `${railWidth}px`,
    '--shell-top': !showTopBar
      ? '0px'
      : `${desktop ? theme.dimensions.topBarHeight : theme.dimensions.topBarHeightMobile}px`,
    // What a page header or a full-screen map keeps clear of the phone's status bar.
    '--header-inset': showTopBar ? '0px' : 'env(safe-area-inset-top, 0px)',
    // The floating bar of iOS sits closer to the home indicator than a full-width bar.
    '--tabs-inset': ios
      ? 'max(10px, calc(env(safe-area-inset-bottom, 0px) - 10px))'
      : 'env(safe-area-inset-bottom, 0px)',
    // Includes the iOS home-indicator inset, so everything anchored to the
    // bottom (FABs, snackbars, status card) clears it.
    '--shell-bottom': showTabs
      ? `calc(${theme.dimensions.mobileTabsHeight}px + var(--tabs-inset))`
      : 'env(safe-area-inset-bottom, 0px)',
  };

  return (
    <ShellContext value={value}>
      <div
        className={cx(
          classes.root,
          showRail && classes.withRail,
          showAreaNav && classes.withAreaNav,
        )}
        style={vars}
      >
        {/* LIV-16: the first stop of the keyboard. */}
        <a href="#main-content" className={classes.skip}>
          {t('shellSkipToContent')}
        </a>
        {showRail && <NavRail />}
        {showAreaNav && <AreaNav area={area} />}
        {showTopBar && <TopBar />}
        <ImpersonationBanner />
        <main
          id="main-content"
          tabIndex={-1}
          className={classes.content}
          style={showTabs ? undefined : { paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {children}
        </main>
        {showTabs && <MobileTabs />}
        {!features.disableEvents && eventsMounted && (
          <Suspense fallback={null}>
            <EventsDrawer open={eventsOpen} onClose={closeEvents} />
          </Suspense>
        )}
        {!features.disableEvents && (
          <AlertBanner
            // Clear of the alerts side panel while it is open on desktop.
            endInset={
              desktop && eventsOpen
                ? `calc(${theme.dimensions.eventsDrawerWidth} + ${theme.spacing(4)})`
                : 0
            }
          />
        )}
        {paletteMounted && <CommandPalette open={paletteOpen} onClose={closePalette} />}
        <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        {assistant && aiAvailable && (
          <Suspense fallback={null}>
            <AssistantPanel
              open={assistant.open}
              initialQuestion={assistant.question}
              onClose={() => setAssistant((current) => ({ ...current, open: false }))}
            />
          </Suspense>
        )}
      </div>
    </ShellContext>
  );
};

export default AppShell;
