import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { activityGroup, activityOf } from '../../common/util/activity';
import useMinuteNow from '../../common/util/useMinuteNow';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    // One ice strip of four figures; the chosen ones stand out of it in white.
    gap: 2,
    padding: 3,
    margin: theme.spacing(0, 2, 1.5),
    borderRadius: theme.tokens.radius.md,
    backgroundColor: theme.palette.surface.tint,
    [theme.breakpoints.down('md')]: {
      // MOB-01: on a phone, a row of filter pills that scrolls sideways, over the map and the
      // list alike.
      display: 'flex',
      gap: theme.spacing(1),
      margin: 0,
      padding: theme.spacing(0.25, 1.5, 1),
      borderRadius: 0,
      backgroundColor: 'transparent',
      overflowX: 'auto',
      scrollbarWidth: 'none',
      '&::-webkit-scrollbar': { display: 'none' },
    },
  },
  tile: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    textAlign: 'start',
    gap: 2,
    padding: theme.spacing(0.75, 1),
    borderRadius: theme.tokens.radius.md - 3,
    overflow: 'hidden',
    border: '1px solid transparent',
    transition: `border-color ${theme.tokens.motion.duration.base}ms ${theme.tokens.motion.easing.standard}, background-color ${theme.tokens.motion.duration.base}ms ${theme.tokens.motion.easing.standard}`,
    '&:hover': {
      backgroundColor: alpha(theme.palette.background.paper, 0.6),
    },
    [theme.breakpoints.down('md')]: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 36,
      padding: theme.spacing(0, 1.5),
      borderRadius: theme.tokens.radius.pill,
      borderColor: theme.palette.surface.border,
      backgroundColor: theme.palette.background.paper,
      boxShadow: theme.shadows[1],
      '&:hover': { backgroundColor: theme.palette.background.paper },
      '& .vf-stat-label': { fontSize: '0.8125rem', color: theme.palette.text.primary },
      '& .vf-stat-value': { fontSize: '0.875rem' },
      '& .vf-stat-hint': { display: 'none' },
      // The chosen pill is filled, like every filter.
      '&[aria-pressed="true"], &[aria-pressed="true"]:hover': {
        borderColor: theme.palette.primary.main,
        backgroundColor: theme.palette.primary.main,
        '& .vf-stat-label, & .vf-stat-value': { color: theme.palette.primary.contrastText },
      },
    },
    '&.Mui-focusVisible': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 2,
    },
  },
  tileActive: {
    [theme.breakpoints.up('md')]: {
      borderColor: theme.palette.surface.borderStrong,
      backgroundColor: theme.palette.background.paper,
    },
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: theme.palette.surface.textSecondaryOnTint,
    minWidth: 0,
  },
  labelText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    flexShrink: 0,
  },
  value: {
    fontSize: '1.25rem',
    fontWeight: 600,
    lineHeight: 1.2,
    letterSpacing: '-0.01em',
    color: theme.palette.text.primary,
    fontVariantNumeric: 'tabular-nums',
  },
  hint: {
    fontSize: '0.6875rem',
    color: theme.palette.surface.textSecondaryOnTint,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
}));

// The tiles answer "what is the fleet doing now" (brand mockup p.14: vehicles / moving), and
// filter the list: all, moving, stopped (idling counted inside), not reporting.
const FleetStats = ({ filter, setFilter }) => {
  const { classes, cx, theme } = useStyles();
  const t = useTranslation();

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const now = useMinuteNow();

  const counts = useMemo(() => {
    const result = { total: 0, moving: 0, stopped: 0, idling: 0, offline: 0 };
    Object.values(devices).forEach((device) => {
      const activity = activityOf(device, positions[device.id], now);
      result.total += 1;
      result[activityGroup(activity)] += 1;
      if (activity === 'idling') {
        result.idling += 1;
      }
    });
    return result;
  }, [devices, positions, now]);

  const activities = filter.activities || [];
  const toggle = (group) => {
    const selected = activities.includes(group)
      ? activities.filter((it) => it !== group)
      : [...activities, group];
    setFilter({ ...filter, activities: selected });
  };

  const tiles = [
    { key: 'moving', label: t('fleetStatsMoving'), color: theme.palette.success.main },
    {
      key: 'stopped',
      label: t('fleetStatsStopped'),
      color: theme.palette.neutral.main,
      hint: counts.idling ? t('fleetStatsIdlingCount').replace('{0}', counts.idling) : null,
    },
    { key: 'offline', label: t('fleetStatsNotReporting'), color: theme.palette.error.main },
  ];

  const allActive = !activities.length;

  return (
    <div className={classes.root}>
      <ButtonBase
        className={cx(classes.tile, allActive && classes.tileActive)}
        onClick={() => setFilter({ ...filter, activities: [] })}
        aria-pressed={allActive}
      >
        <span className={cx(classes.label, 'vf-stat-label')}>
          <span className={classes.dot} style={{ backgroundColor: theme.palette.primary.main }} />
          <span className={classes.labelText}>{t('fleetStatsAll')}</span>
        </span>
        <Typography component="span" className={cx(classes.value, 'vf-stat-value')}>
          {counts.total}
        </Typography>
      </ButtonBase>
      {tiles.map(({ key, label, color, hint }) => {
        return (
          <ButtonBase
            key={key}
            className={cx(classes.tile, activities.includes(key) && classes.tileActive)}
            onClick={() => toggle(key)}
            title={hint ? `${label} · ${hint}` : label}
            aria-pressed={activities.includes(key)}
          >
            <span className={cx(classes.label, 'vf-stat-label')}>
              <span className={classes.dot} style={{ backgroundColor: color }} />
              <span className={classes.labelText}>{label}</span>
            </span>
            <Typography component="span" className={cx(classes.value, 'vf-stat-value')}>
              {counts[key]}
            </Typography>
            {hint && <span className={cx(classes.hint, 'vf-stat-hint')}>{hint}</span>}
          </ButtonBase>
        );
      })}
    </div>
  );
};

export default FleetStats;
