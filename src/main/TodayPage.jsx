import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { ButtonBase, Chip, Link, Paper, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useShell } from '../common/components/shell/ShellContext';
import { savePersistedState } from '../common/util/usePersistedState';
import { unreadCount } from '../common/util/eventSeverity';
import { todaySummary } from './today';
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import useExpiries from '../fleet/useExpiries';
import { useRestriction } from '../common/util/permissions';
import { formatDays } from '../common/util/plural';
import EmptyState from '../common/components/table/EmptyState';

const useStyles = makeStyles()((theme) => ({
  root: {
    padding: theme.spacing(3, 2, 4),
    width: '100%',
    maxWidth: 560,
    marginInline: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    // On a computer: the figures beside the shortcuts, using the page's width.
    [theme.breakpoints.up('md')]: {
      maxWidth: 1280,
      marginInline: 0,
      padding: theme.spacing(3),
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
      gridTemplateRows: 'auto auto auto auto 1fr',
      gap: theme.spacing(2, 3),
      '& > div:first-of-type': { gridColumn: '1 / -1' },
      '& > ul': { gridColumn: 2, gridRow: '2 / span 2' },
      '& > section': { gridColumn: '1 / -1' },
    },
  },
  greeting: {
    fontWeight: 600,
  },
  // The brand mockup's hero tile: navy with the number in white and an aqua label.
  hero: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: theme.spacing(1),
    padding: theme.spacing(3),
    borderRadius: theme.tokens.radius.xl,
    backgroundColor: theme.palette.brand.navy,
    color: theme.palette.brand.white,
    border: theme.palette.mode === 'dark' ? `1px solid ${theme.palette.brand.aqua}` : 'none',
    textAlign: 'start',
    width: '100%',
  },
  heroNumber: {
    fontSize: '3.5rem',
    lineHeight: 1,
    fontWeight: 600,
  },
  heroLabel: {
    color: theme.palette.brand.aqua,
    fontWeight: 600,
  },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: theme.spacing(1.5),
  },
  tile: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    padding: theme.spacing(1.5, 2),
    borderRadius: theme.tokens.radius.md,
    backgroundColor: theme.palette.surface.tint,
    color: theme.palette.text.primary,
    textAlign: 'start',
  },
  tileNumber: {
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
  },
  tileLabel: {
    color: theme.palette.surface.textSecondaryOnTint,
    fontSize: '0.8125rem',
  },
  shortcuts: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.25),
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  shortcut: {
    width: '100%',
    justifyContent: 'flex-start',
    gap: theme.spacing(1.5),
    padding: theme.spacing(2, 2.5),
    borderRadius: theme.tokens.radius.md,
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.surface.border}`,
    color: theme.palette.text.primary,
    fontSize: '1rem',
    transition: `border-color ${theme.tokens.motion.duration.fast}ms`,
    '&:hover': {
      borderColor: theme.palette.surface.borderStrong,
    },
    fontWeight: 500,
  },
  attention: {
    borderRadius: theme.tokens.radius.md,
    overflow: 'hidden',
  },
  attentionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing(1.75, 2.5),
    '& h2': { fontWeight: 600 },
  },
  attentionRow: {
    width: '100%',
    justifyContent: 'flex-start',
    gap: theme.spacing(1.5),
    minHeight: 56,
    padding: theme.spacing(1, 2.5),
    borderTop: `1px solid ${theme.palette.surface.border}`,
    transition: `background-color ${theme.tokens.motion.duration.fast}ms`,
    '&:hover': { backgroundColor: theme.palette.action.hover },
    '& > svg': { color: theme.palette.text.secondary, fontSize: 20 },
  },
  attentionText: {
    flexGrow: 1,
    minWidth: 0,
    textAlign: 'start',
  },
  grow: {
    flexGrow: 1,
    textAlign: 'start',
  },
}));

const ATTENTION = 5;
const EMPTY_FILTER = { activities: [], statuses: [], groups: [], geofences: [] };

// LIV-23: the phone's first tab, after page 15 of the brand book: a greeting, the number that
// matters (vehicles moving), tiles for the rest, and the three most used destinations.
const TodayPage = () => {
  const { classes, theme } = useStyles();
  const t = useTranslation();
  const navigate = useNavigate();
  const { openEvents } = useShell();

  const user = useSelector((state) => state.session.user);
  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const unread = useSelector((state) => unreadCount(state.events.items, state.events.lastSeen));
  const fleetAlerts = useSelector((state) => state.fleet.alertsCount);

  // The counts follow the clock too (a vehicle goes stale without a new message).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const summary = useMemo(() => todaySummary(devices, positions, now), [devices, positions, now]);

  useEffect(() => {
    document.title = `${t('todayTitle')} · viper fleet`;
  }, [t]);

  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const Chevron = theme.direction === 'rtl' ? ChevronLeftRoundedIcon : ChevronRightRoundedIcon;

  // What runs out: the expired first, then the nearest dates.
  const readonly = useRestriction('readonly');
  const { rows, counts } = useExpiries();
  const attention = useMemo(
    () =>
      rows
        .filter((row) => row.status === 'expired' || row.status === 'expiring')
        .sort((a, b) => a.days - b.days)
        .slice(0, ATTENTION),
    [rows],
  );

  // A tile opens the map filtered to what it counts.
  const showOnMap = (activity) => {
    savePersistedState('deviceFilter', { ...EMPTY_FILTER, activities: activity ? [activity] : [] });
    navigate('/');
  };

  const tiles = [
    {
      key: 'stopped',
      label: t('todayStopped'),
      value: summary.stopped,
      onClick: () => showOnMap('stopped'),
    },
    {
      key: 'offline',
      label: t('todayOffline'),
      value: summary.offline,
      onClick: () => showOnMap('offline'),
    },
    {
      key: 'alerts',
      label: t('sharedNotifications'),
      value: unread + (fleetAlerts || 0),
      onClick: openEvents,
    },
  ];

  const shortcuts = [
    {
      key: 'map',
      label: t('mapLiveTitle'),
      icon: <MapRoundedIcon />,
      onClick: () => showOnMap(null),
    },
    {
      key: 'trips',
      label: t('todayTripsReport'),
      icon: <RouteRoundedIcon />,
      onClick: () => navigate('/reports/trips'),
    },
    {
      key: 'alerts',
      label: t('sharedNotifications'),
      icon: <NotificationsRoundedIcon />,
      onClick: openEvents,
    },
  ];

  return (
    <div className={classes.root}>
      <div>
        <Typography variant="h5" component="h1" className={classes.greeting}>
          {firstName ? t('todayHello').replace('{0}', firstName) : t('todayHelloAnonymous')}
        </Typography>
        <Typography color="textSecondary">{t('todaySubtitle')}</Typography>
      </div>
      <ButtonBase className={classes.hero} onClick={() => showOnMap('moving')}>
        <span className={classes.heroNumber} dir="ltr">
          {summary.moving}
        </span>
        <span className={classes.heroLabel}>{t('todayMoving')}</span>
      </ButtonBase>
      <div className={classes.tiles}>
        {tiles.map((tile) => (
          <ButtonBase key={tile.key} className={classes.tile} onClick={tile.onClick}>
            <span className={classes.tileNumber}>{tile.value}</span>
            <span className={classes.tileLabel}>{tile.label}</span>
          </ButtonBase>
        ))}
      </div>
      <ul className={classes.shortcuts} aria-label={t('todayShortcuts')}>
        {shortcuts.map((item) => (
          <li key={item.key}>
            <ButtonBase className={classes.shortcut} onClick={item.onClick}>
              {item.icon}
              <span className={classes.grow}>{item.label}</span>
              <Chevron fontSize="small" />
            </ButtonBase>
          </li>
        ))}
      </ul>
      {!readonly && (
        <Paper elevation={0} component="section" className={classes.attention}>
          <div className={classes.attentionHead}>
            <Typography variant="subtitle1" component="h2">
              {t('todayAttention')}
            </Typography>
            {attention.length > 0 && (
              <Link component={RouterLink} to="/fleet/expiries" variant="body2" underline="hover">
                {`${t('todayAttentionAll')} (${counts.expired + counts.expiring})`}
              </Link>
            )}
          </div>
          {attention.length === 0 && (
            <EmptyState compact icon={<TaskAltRoundedIcon />} title={t('todayAttentionNone')} />
          )}
          {attention.map((row) => (
            <ButtonBase
              key={row.id}
              className={classes.attentionRow}
              component={RouterLink}
              to={
                row.entity === 'vehicle'
                  ? `/fleet/vehicle/${row.entityId}?tab=documents`
                  : '/fleet/expiries'
              }
            >
              <EventBusyRoundedIcon />
              <span className={classes.attentionText}>
                <Typography
                  variant="body2"
                  component="span"
                  noWrap
                  sx={{ display: 'block', fontWeight: 600 }}
                >
                  {row.name}
                </Typography>
                <Typography variant="body2" component="span" color="textSecondary">
                  {t(row.labelKey)}
                </Typography>
              </span>
              <Chip
                size="small"
                color={row.status === 'expired' ? 'error' : 'warning'}
                label={
                  row.days < 0
                    ? `${t('fleetViolationOverdue')} ${formatDays(row.days, t)}`
                    : t('fleetViolationDaysLeft').replace('{0}', formatDays(row.days, t))
                }
              />
            </ButtonBase>
          ))}
        </Paper>
      )}
    </div>
  );
};

export default TodayPage;
