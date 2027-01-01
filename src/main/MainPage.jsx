import { lazy, Suspense, useState, useEffect } from 'react';
import { makeStyles } from 'tss-react/mui';
import { keyframes } from 'tss-react';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import { Button } from '@mui/material';
import DnsRoundedIcon from '@mui/icons-material/DnsRounded';
import { useNavigate, useSearchParams } from 'react-router-dom';
import useVisiblePositions from '../common/fleet/usePrivacy';
import { logPrivacyView } from '../common/fleet/privacyData';
import DeviceList from './DeviceList';
import SocketStatusPill from '../common/components/shell/SocketStatusPill';
import FleetSheet, { PEEK_HEIGHT } from './components/FleetSheet';
import MorningInsights from './MorningInsights';
import ActiveFilters from './components/ActiveFilters';
import DeviceListShimmer from './components/DeviceListShimmer';
import FilterAltOffRoundedIcon from '@mui/icons-material/FilterAltOffRounded';
import { rememberDevice } from '../common/util/recentDevices';
import EmptyState from '../common/components/table/EmptyState';
import { devicesActions } from '../store';
import usePersistedState from '../common/util/usePersistedState';
import useFilter from './useFilter';
import MainToolbar from './MainToolbar';
import { useAttributePreference } from '../common/util/preferences';
import { useAdministrator, useDeviceReadonly, useRestriction } from '../common/util/permissions';
import useFeatures from '../common/util/useFeatures';
import { useTranslation } from '../common/components/LocalizationProvider';
import FleetStats from './components/FleetStats';
import ExpiryTiles from '../fleet/components/ExpiryTiles';
import { nextVehicle } from './nextVehicle';
import { decodeView } from './savedViews';
import { fitView } from './components/SavedViews';

// Loaded only when used: picking vehicles (LIV-25) and weather alerts (SAF-07).
const PickedBar = lazy(() => import('./PickedBar'));
const MainShortcuts = lazy(() => import('./MainShortcuts'));
const WeatherBanner = lazy(() => import('./WeatherBanner'));

// PRF-06: the vehicle card (with react-rnd and the telemetry gauges) loads when a vehicle is
// first selected, not with the map.
const StatusCard = lazy(() => import('../common/components/StatusCard'));

const MainMap = lazy(() => import('./MainMap'));

// LIV-30: the list folds and unfolds over 220ms instead of jumping.
const PANEL_MS = 220;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const unfold = keyframes`
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: none; }
`;
const fold = keyframes`
  from { opacity: 1; transform: none; }
  to { opacity: 0; transform: translateY(-8px); }
`;

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'relative',
    height: '100%',
    minHeight: 0,
    overflow: 'hidden',
    // MOB-01: on a phone the map fills the screen; what floats on it stays clear of the search
    // above and the list's sheet below.
    [theme.breakpoints.down('md')]: {
      '--map-top': 'calc(var(--header-inset, 0px) + 104px)',
      '--map-bottom': `${PEEK_HEIGHT}px`,
    },
  },
  sidebar: {
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    [theme.breakpoints.up('md')]: {
      position: 'absolute',
      insetInlineStart: 0,
      top: 0,
      bottom: 0,
      width: theme.dimensions.devicePanelWidth,
      zIndex: theme.layers.panel,
    },
    [theme.breakpoints.down('md')]: {
      position: 'relative',
      zIndex: theme.layers.panel,
      height: '100%',
      width: '100%',
    },
  },
  sidebarCollapsed: {
    // Folded, only the search floats over the map.
    [theme.breakpoints.up('md')]: {
      insetInlineStart: theme.dimensions.panelGap,
      top: theme.dimensions.panelGap,
      bottom: 'auto',
      '& > div': {
        border: `1px solid ${theme.palette.surface.border}`,
        borderRadius: theme.tokens.radius.lg,
        boxShadow: theme.shadows[3],
      },
    },
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    flex: 1,
    [theme.breakpoints.up('md')]: {
      // Docked beside the menu, as tall as the map.
      backgroundColor: theme.palette.background.paper,
      borderInlineEnd: `1px solid ${theme.palette.surface.border}`,
      pointerEvents: 'auto',
      position: 'relative',
      overflow: 'hidden',
    },
  },
  header: {
    pointerEvents: 'auto',
    zIndex: 6,
    position: 'relative',
    [theme.breakpoints.down('md')]: {
      pointerEvents: 'none',
      paddingTop: 'var(--header-inset, 0px)',
      '& > *': { pointerEvents: 'auto' },
      transition: theme.transitions.create('background-color', { duration: 180 }),
    },
  },
  headerOpen: {
    [theme.breakpoints.down('md')]: {
      backgroundColor: theme.palette.background.paper,
    },
  },
  divider: {
    height: 1,
    marginInline: theme.spacing(2),
    backgroundColor: theme.palette.surface.border,
  },
  middle: {
    flex: 1,
    display: 'grid',
    minHeight: 0,
    position: 'relative',
    [theme.breakpoints.down('md')]: {
      overflow: 'hidden',
    },
  },
  middleHidden: {
    [theme.breakpoints.up('md')]: {
      display: 'none',
    },
  },
  middleIn: {
    [theme.breakpoints.up('md')]: {
      animation: `${unfold} ${PANEL_MS}ms ${theme.tokens.motion.easing.emphasized} both`,
    },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
  middleOut: {
    [theme.breakpoints.up('md')]: {
      animation: `${fold} ${PANEL_MS}ms ${theme.tokens.motion.easing.exit} both`,
    },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
  contentMap: {
    pointerEvents: 'auto',
    position: 'absolute',
    inset: 0,
  },
  connection: {
    position: 'absolute',
    top: `calc(var(--header-inset, 0px) + ${theme.spacing(1)})`,
    insetInlineStart: theme.spacing(1.5),
    borderRadius: theme.tokens.radius.pill,
    backgroundColor: theme.palette.background.paper,
  },
  // AI-02: beside the map, clear of the map controls at the end side.
  insights: {
    position: 'absolute',
    zIndex: theme.layers.panel,
    [theme.breakpoints.up('md')]: {
      top: theme.dimensions.panelGap,
      insetInlineEnd: 76,
    },
    [theme.breakpoints.down('md')]: {
      top: `calc(var(--map-top, 0px) + ${theme.spacing(1)})`,
      insetInlineStart: theme.spacing(1.5),
      zIndex: 3,
    },
  },
  contentList: {
    pointerEvents: 'auto',
    gridArea: '1 / 1',
    zIndex: 4,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    [theme.breakpoints.down('md')]: {
      backgroundColor: theme.palette.background.paper,
    },
  },
  empty: {
    flex: 1,
  },
}));

const MainPage = () => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();

  const features = useFeatures();
  const deviceReadonly = useDeviceReadonly();
  const administrator = useAdministrator();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const readonly = useRestriction('readonly');

  const mapOnSelect = useAttributePreference('mapOnSelect', true);
  const weatherAlerts = useAttributePreference('weatherAlerts', false);
  const picking = useSelector((state) => state.devices.picked != null);

  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  const cardHidden = useSelector((state) => state.devices.cardHidden);
  const livePositions = useSelector((state) => state.session.positions);
  // Locations hidden by the privacy policy never reach the map or the card (ISR-03).
  const { positions, hidden: hiddenPositions } = useVisiblePositions(livePositions);
  const devicesLoaded = useSelector((state) => state.devices.loaded);
  const deviceCount = useSelector((state) => Object.keys(state.devices.items).length);
  const [filteredPositions, setFilteredPositions] = useState([]);
  const selectedPosition = filteredPositions.find(
    (position) => selectedDeviceId && position.deviceId === selectedDeviceId,
  );

  const [filteredDevices, setFilteredDevices] = useState([]);

  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = usePersistedState('deviceFilter', {
    activities: [],
    statuses: [],
    groups: [],
    geofences: [],
  });
  const [filterSort, setFilterSort] = usePersistedState('filterSort', '');
  // LIV-11: the map shows what the list shows, unless switched off.
  const [filterMap, setFilterMap] = usePersistedState('filterMap', true);
  const [favorites] = usePersistedState('favoriteDevices', []);

  // LIV-22: a shared view link (?view=…) applies the view once, then leaves a clean address.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const encoded = searchParams.get('view');
    if (!encoded) return;
    const view = decodeView(encoded);
    if (view) {
      setFilter(view.filter);
      setFilterSort(view.sort);
      setFilterMap(view.filterMap);
      fitView(view);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setFilter, setFilterSort, setFilterMap]);

  const [devicesShown, setDevicesShown] = useState(desktop);
  const devicesOpen = devicesShown;
  const [folding, setFolding] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  // On a desktop the list plays its fold before it is hidden; on a phone the switch is a page.
  const setDevicesOpen = (open) => {
    if (!open && desktop && devicesOpen && !reducedMotion()) {
      setFolding(true);
    } else {
      setUnfolded(open && desktop);
      setDevicesShown(open);
    }
  };
  useEffect(() => {
    if (!folding) return undefined;
    const timer = setTimeout(() => {
      setFolding(false);
      setDevicesShown(false);
    }, PANEL_MS);
    return () => clearTimeout(timer);
  }, [folding]);

  useEffect(() => {
    if (!desktop && mapOnSelect && selectedDeviceId) {
      setDevicesShown(false);
    }
  }, [desktop, mapOnSelect, selectedDeviceId]);

  // A driver starts in the driver area (ADM-09), once per session; the map stays one tab away.
  const driverRole = useSelector((state) => state.fleet.profile?.role === 'driver');
  useEffect(() => {
    if (driverRole && !sessionStorage.getItem('driverLanded')) {
      sessionStorage.setItem('driverLanded', '1');
      navigate('/driver', { replace: true });
    }
  }, [driverRole, navigate]);

  // LIV-16: the browser tab names the screen.
  useEffect(() => {
    document.title = `${t('mapLiveTitle')} · viper fleet`;
  }, [t]);

  useEffect(() => {
    if (selectedDeviceId) {
      rememberDevice(selectedDeviceId);
      // Opening a vehicle shows where it is now: recorded in the view log (ISR-03).
      logPrivacyView([selectedDeviceId], 'live');
    }
  }, [selectedDeviceId]);

  useFilter(
    keyword,
    filter,
    filterSort,
    filterMap && !features.disableDeviceList,
    positions,
    setFilteredDevices,
    setFilteredPositions,
    favorites,
  );

  const panelOffset = features.disableDeviceList ? '0px' : `${theme.dimensions.devicePanelWidth}px`;

  // The docked vehicle covers the list: what is under it leaves the tab order.
  const cardDocked =
    desktop &&
    Boolean(selectedDeviceId) &&
    !cardHidden &&
    !features.disableStatusCard &&
    !features.disableDeviceList;

  const showEmpty = devicesLoaded && deviceCount === 0;

  const cardShown = Boolean(selectedDeviceId) && !cardHidden && !features.disableStatusCard;

  const list = showEmpty ? (
    // Who is looking decides what an empty fleet says (ADM-01): a viewer waits
    // for the installation, the operator opens the setup wizard, a manager adds
    // the first vehicle.
    <EmptyState
      className={classes.empty}
      icon={<DnsRoundedIcon />}
      title={t(deviceReadonly ? 'deviceEmptyReadonly' : 'deviceRegisterFirst')}
      description={t(deviceReadonly ? 'deviceEmptyReadonlyHelp' : 'deviceRegisterFirstHelp')}
      action={
        !deviceReadonly && (
          <Button
            variant="contained"
            onClick={() => navigate(administrator ? '/admin/device' : '/fleet/vehicle/new')}
          >
            {t(administrator ? 'deviceSetupWizard' : 'shellAddDevice')}
          </Button>
        )
      }
    />
  ) : !devicesLoaded ? (
    // LIV-11: rows of shimmer while the fleet loads, not an empty list.
    <DeviceListShimmer />
  ) : filteredDevices.length === 0 && deviceCount > 0 ? (
    <EmptyState
      className={classes.empty}
      icon={<FilterAltOffRoundedIcon />}
      title={t('deviceFilterNoMatch')}
      action={
        <Button
          onClick={() => {
            setFilter({ activities: [], statuses: [], groups: [], geofences: [] });
            setKeyword('');
          }}
        >
          {t('deviceFilterClear')}
        </Button>
      }
    />
  ) : (
    <>
      <Suspense fallback={null}>
        {weatherAlerts && <WeatherBanner />}
        {picking && <PickedBar shown={filteredDevices} />}
      </Suspense>
      <DeviceList
        devices={filteredDevices}
        grouped={filterSort === 'group'}
        keyword={keyword}
        favorites={favorites}
      />
    </>
  );

  return (
    <div className={classes.root}>
      <Suspense fallback={null}>
        <MainShortcuts devices={filteredDevices} />
      </Suspense>
      {desktop && (
        <Suspense fallback={null}>
          <MainMap filteredPositions={filteredPositions} selectedPosition={selectedPosition} />
        </Suspense>
      )}
      {desktop && <MorningInsights className={classes.insights} />}
      {!desktop && (
        <div className={classes.contentMap}>
          <Suspense fallback={null}>
            <MainMap filteredPositions={filteredPositions} selectedPosition={selectedPosition} />
          </Suspense>
          <MorningInsights className={classes.insights} />
          {/* Without the search field (see MainToolbar), the connection's state is on the map. */}
          {features.disableDeviceList && (
            <div className={classes.connection}>
              <SocketStatusPill issuesOnly />
            </div>
          )}
        </div>
      )}
      <div
        className={cx(classes.sidebar, desktop && !devicesOpen && classes.sidebarCollapsed)}
        inert={cardDocked}
      >
        {(!desktop || !features.disableDeviceList) && (
          <div className={classes.panel}>
            {!features.disableDeviceList && (
              <div className={cx(classes.header, devicesOpen && classes.headerOpen)}>
                <MainToolbar
                  filteredDevices={filteredDevices}
                  devicesOpen={devicesOpen}
                  setDevicesOpen={setDevicesOpen}
                  keyword={keyword}
                  setKeyword={setKeyword}
                  filter={filter}
                  setFilter={setFilter}
                  filterSort={filterSort}
                  setFilterSort={setFilterSort}
                  filterMap={filterMap}
                  setFilterMap={setFilterMap}
                />
                {(devicesOpen || !desktop) && !showEmpty && (
                  <FleetStats filter={filter} setFilter={setFilter} />
                )}
                {devicesOpen && !showEmpty && (
                  <ActiveFilters
                    filter={filter}
                    setFilter={setFilter}
                    keyword={keyword}
                    setKeyword={setKeyword}
                    shown={filteredDevices.length}
                    total={deviceCount}
                  />
                )}
                {devicesOpen && !showEmpty && !readonly && <ExpiryTiles compact />}
                {devicesOpen && desktop && <div className={classes.divider} />}
              </div>
            )}
            <div
              className={cx(
                classes.middle,
                !devicesOpen && classes.middleHidden,
                unfolded && !folding && classes.middleIn,
                folding && classes.middleOut,
              )}
            >
              {!features.disableDeviceList &&
                (desktop ? (
                  <div
                    className={classes.contentList}
                    style={devicesOpen ? {} : { visibility: 'hidden' }}
                  >
                    {list}
                  </div>
                ) : (
                  <FleetSheet
                    open={devicesOpen}
                    onOpenChange={setDevicesOpen}
                    hidden={cardShown && !devicesOpen}
                  >
                    {list}
                  </FleetSheet>
                ))}
            </div>
          </div>
        )}
      </div>
      {selectedDeviceId && !cardHidden && !features.disableStatusCard && (
        <Suspense fallback={null}>
          <StatusCard
            deviceId={selectedDeviceId}
            position={selectedPosition}
            privacy={hiddenPositions[selectedDeviceId]}
            onClose={() => dispatch(devicesActions.hideCard())}
            desktopPadding={panelOffset}
            docked={!features.disableDeviceList}
            onStep={(step) =>
              dispatch(
                devicesActions.selectId(nextVehicle(filteredDevices, selectedDeviceId, step)),
              )
            }
          />
        </Suspense>
      )}
    </div>
  );
};

export default MainPage;
