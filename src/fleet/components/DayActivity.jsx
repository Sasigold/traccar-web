import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, ButtonBase, Skeleton, Tooltip, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import dayjs from 'dayjs';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { privateRows } from '../../common/fleet/privacyData';
import { formatDistance, formatTime } from '../../common/util/formatter';
import { useAttributePreference } from '../../common/util/preferences';
import { capitalize } from '../../common/util/stringUtils';
import { formatHours } from '../../dashboard/data/format';
import { timelineTotals, vehicleTimeline } from '../../reports/common/timeline';

const HOUR = 3600000;
const REFRESH = 5 * 60 * 1000;
const TICKS = [0, 6, 12, 18, 24];

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
  },
  head: {
    display: 'flex',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
  },
  title: {
    fontWeight: 600,
  },
  totals: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    margin: 0,
    '& > div + div': {
      borderInlineStart: `1px solid ${theme.palette.surface.border}`,
      paddingInlineStart: theme.spacing(1.5),
    },
    '& dt': {
      ...theme.typography.caption,
      color: theme.palette.text.secondary,
    },
    '& dd': {
      margin: 0,
      fontSize: '1.0625rem',
      fontWeight: 600,
      fontVariantNumeric: 'tabular-nums',
    },
  },
  track: {
    position: 'relative',
    height: 20,
    borderRadius: theme.tokens.radius.xs,
    backgroundColor: theme.palette.surface.tint,
    overflow: 'hidden',
  },
  segment: {
    position: 'absolute',
    insetBlock: 0,
    minWidth: 2,
  },
  driving: { backgroundColor: theme.palette.dataviz.single },
  idle: { backgroundColor: theme.palette.warning.main },
  parked: { backgroundColor: theme.palette.dataviz.track },
  nodata: { backgroundColor: 'transparent' },
  ticks: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: theme.spacing(0.5),
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    fontVariantNumeric: 'tabular-nums',
  },
  trips: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
  },
  // A trip reads as a route: the line joins where it started to where it ended.
  trip: {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'auto 12px minmax(0, 1fr)',
    columnGap: theme.spacing(1.25),
    alignItems: 'stretch',
    textAlign: 'start',
    padding: theme.spacing(1, 1),
    marginInline: theme.spacing(-1),
    boxSizing: 'content-box',
    borderRadius: theme.tokens.radius.sm,
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.8125rem',
    lineHeight: '20px',
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
  },
  times: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  },
  rail: {
    position: 'relative',
    '&::before': {
      content: '""',
      position: 'absolute',
      insetBlock: 10,
      insetInlineStart: 5,
      width: 2,
      backgroundColor: theme.palette.surface.borderStrong,
    },
  },
  stop: {
    position: 'absolute',
    insetInlineStart: 1,
    width: 10,
    height: 10,
    borderRadius: '50%',
    border: `2px solid ${theme.palette.primary.main}`,
    backgroundColor: theme.palette.background.paper,
  },
  end: {
    backgroundColor: theme.palette.primary.main,
  },
  places: {
    minWidth: 0,
    '& > span': {
      display: 'block',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
  },
  meta: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
  },
}));

// Today's trips and stops of one vehicle, as the daily timeline report reads them.
const useDayActivity = (deviceId, motion) => {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setState({ status: 'loading' }), [deviceId]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      const from = dayjs().startOf('day');
      const to = from.add(1, 'day');
      const query = new URLSearchParams({
        deviceId,
        from: from.toISOString(),
        to: to.toISOString(),
      });
      const rows = async (type) => {
        const response = await fetchOrThrow(`api/reports/${type}?${query}`, {
          headers: { Accept: 'application/json' },
          signal,
        });
        const range = { deviceIds: [deviceId], from: from.valueOf(), to: to.valueOf() };
        return (await privateRows(await response.json(), range)).rows;
      };
      try {
        const [trips, stops] = await Promise.all([rows('trips'), rows('stops')]);
        if (signal.aborted) return;
        const segments = vehicleTimeline(trips, stops, from.valueOf(), to.valueOf());
        setState({
          status: 'ready',
          from: from.valueOf(),
          segments,
          totals: timelineTotals(segments),
          distance: trips.reduce((sum, trip) => sum + (trip.distance || 0), 0),
          trips: [...trips].sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime)),
        });
      } catch {
        // A refresh that failed keeps what is on screen.
        if (!signal.aborted) {
          setState((old) => (old.status === 'ready' ? old : { status: 'error' }));
        }
      }
    };
    load();
    const timer = setInterval(load, REFRESH);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [deviceId, motion, attempt]);

  return [
    state,
    () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
  ];
};

// What one vehicle did today: distance and hours, the day as a bar, and its latest trips.
// A trip opens its replay.
const DayActivity = ({ deviceId, motion, limit = 4, hideTitle = false }) => {
  const { classes, cx } = useStyles();
  const t = useTranslation();
  const navigate = useNavigate();
  const distanceUnit = useAttributePreference('distanceUnit');
  const [all, setAll] = useState(false);
  const [day, retry] = useDayActivity(deviceId, motion);

  const place = (trip, key) =>
    trip.privacy
      ? t('privacyHiddenShort')
      : trip[`${key}Address`] ||
        (trip[`${key}Lat`] != null
          ? `${trip[`${key}Lat`].toFixed(4)}, ${trip[`${key}Lon`].toFixed(4)}`
          : '—');

  const replay = (trip) =>
    navigate(
      `/replay?${new URLSearchParams({
        deviceId,
        from: new Date(trip.startTime).toISOString(),
        to: new Date(trip.endTime).toISOString(),
      })}`,
    );

  const describe = (segment) =>
    `${t(`timeline${capitalize(segment.type)}`)}, ${formatTime(segment.start, 'clock')}–${formatTime(segment.end, 'clock')}`;

  return (
    <section className={classes.root} aria-label={t('dayActivityTitle')}>
      {!hideTitle && (
        <Typography variant="subtitle2" component="h3" className={classes.title}>
          {t('dayActivityTitle')}
        </Typography>
      )}
      {day.status === 'loading' && (
        <div aria-hidden>
          <Skeleton width="100%" height={40} />
          <Skeleton variant="rounded" width="100%" height={20} />
          <Skeleton width="80%" height={40} />
        </div>
      )}
      {day.status === 'error' && (
        <div className={classes.head}>
          <Typography variant="body2" color="textSecondary">
            {t('dashboardLoadError')}
          </Typography>
          <Button size="small" onClick={retry}>
            {t('dashboardRetry')}
          </Button>
        </div>
      )}
      {day.status === 'ready' && !day.trips.length && (
        <Typography variant="body2" color="textSecondary">
          {t('dayActivityEmpty')}
        </Typography>
      )}
      {day.status === 'ready' && day.trips.length > 0 && (
        <>
          <dl className={classes.totals}>
            <div>
              <dt>{t('sharedDistance')}</dt>
              <dd>{formatDistance(day.distance, distanceUnit, t)}</dd>
            </div>
            <div>
              <dt>{t('timelineDriving')}</dt>
              <dd>{formatHours(day.totals.driving / HOUR)}</dd>
            </div>
            <div>
              <dt>{t('timelineIdle')}</dt>
              <dd>{formatHours(day.totals.idle / HOUR)}</dd>
            </div>
          </dl>
          <div>
            <div className={classes.track} aria-hidden>
              {day.segments.map((segment) => (
                <Tooltip key={`${segment.type}-${segment.start}`} title={describe(segment)}>
                  <span
                    className={cx(classes.segment, classes[segment.type])}
                    style={{
                      insetInlineStart: `${((segment.start - day.from) / (24 * HOUR)) * 100}%`,
                      width: `${((segment.end - segment.start) / (24 * HOUR)) * 100}%`,
                    }}
                  />
                </Tooltip>
              ))}
            </div>
            <div className={classes.ticks} aria-hidden>
              {TICKS.map((hour) => (
                <span key={hour}>{String(hour).padStart(2, '0')}</span>
              ))}
            </div>
          </div>
          <ul className={classes.trips}>
            {(all ? day.trips : day.trips.slice(0, limit)).map((trip) => (
              <li key={trip.startTime}>
                <ButtonBase className={classes.trip} onClick={() => replay(trip)}>
                  <span className={classes.times}>
                    <span>{formatTime(trip.startTime, 'clock')}</span>
                    <span>{formatTime(trip.endTime, 'clock')}</span>
                  </span>
                  <span className={classes.rail} aria-hidden>
                    <span className={classes.stop} style={{ top: 5 }} />
                    <span className={cx(classes.stop, classes.end)} style={{ bottom: 5 }} />
                  </span>
                  <span className={classes.places}>
                    <span>{place(trip, 'start')}</span>
                    <span className={classes.meta}>
                      {formatDistance(trip.distance, distanceUnit, t)}
                      {', '}
                      {formatHours(trip.duration / HOUR)}
                    </span>
                    <span>{place(trip, 'end')}</span>
                  </span>
                </ButtonBase>
              </li>
            ))}
          </ul>
          {!all && day.trips.length > limit && (
            <Button size="small" onClick={() => setAll(true)} sx={{ alignSelf: 'flex-start' }}>
              {t('dayActivityAll').replace('{0}', day.trips.length)}
            </Button>
          )}
        </>
      )}
    </section>
  );
};

export default DayActivity;
