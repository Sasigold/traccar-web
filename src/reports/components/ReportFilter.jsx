import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import EventRepeatRoundedIcon from '@mui/icons-material/EventRepeatRounded';
import BookmarkAddRoundedIcon from '@mui/icons-material/BookmarkAddRounded';
import usePersistedState from '../../common/util/usePersistedState';
import { addSavedReport, reportOptions, savedReportView } from '../common/savedReports';
import ReportColumnsContext, { ReportFilterOptionsContext } from './reportColumns';
import { useTranslation } from '../../common/components/LocalizationProvider';
import useReportStyles from '../common/useReportStyles';
import SplitButton from '../../common/components/SplitButton';
import ScheduleDialog from './ScheduleDialog';
import { useReportsSectionItems } from './reportsSections';
import VehiclePicker from '../../common/components/vehiclePicker/VehiclePicker';
import { useRestriction } from '../../common/util/permissions';
import { messagesActions, reportsActions } from '../../store';
import ReportIntro from './ReportIntro';
import PrintHeader from './PrintHeader';
import { getFormatLocale } from '../../common/util/formatter';
import { DateRangeField } from '../../common/components/pickers';
import { PERIODS, periodRange, shiftRange } from '../../dashboard/data/periods';
import { PERIOD_KEYS } from '../../dashboard/components/periodLabel';
import { NextPeriodIcon, PreviousPeriodIcon } from '../../common/components/PeriodArrowIcons';

// The same presets as the dashboard. Older saved choices ("day", "week", "month") still work.
const LEGACY_PERIODS = { day: 'today', week: 'thisWeek', month: 'thisMonth' };
const normalizePeriod = (period) => {
  const value = LEGACY_PERIODS[period] || period;
  return PERIODS.includes(value) ? value : 'today';
};

// A new custom period starts with today, from midnight until now.
const getPeriodRange = (period) => {
  if (period === 'custom') {
    return [dayjs().startOf('day').toISOString(), dayjs().toISOString()];
  }
  const { from, to } = periodRange(period);
  return [from.toISOString(), to.toISOString()];
};

export const updateReportParams = (searchParams, setSearchParams, key, values) => {
  const newParams = new URLSearchParams(searchParams);
  newParams.delete(key);
  newParams.delete('from');
  newParams.delete('to');
  values.forEach((value) => newParams.append(key, value));
  setSearchParams(newParams, { replace: true });
};

const ReportFilter = ({
  children,
  onShow,
  onExport,
  onSchedule,
  deviceType,
  loading,
  formats,
  // REP-10: a cheap report runs again by itself after a change; position-heavy ones say false.
  autoRun = true,
}) => {
  const location = useLocation();
  const reportName = useReportsSectionItems().find((item) =>
    item.match(location.pathname),
  )?.titleKey;
  const { classes } = useReportStyles();
  const t = useTranslation();
  const dispatch = useDispatch();

  const [searchParams, setSearchParams] = useSearchParams();

  const readonly = useRestriction('readonly');

  const savedPeriod = useSelector((state) => state.reports.period);
  const savedRange = useSelector((state) => state.reports.range);
  const deviceIds = useMemo(
    () => searchParams.getAll('deviceId').map((it) => (it === 'all' ? it : Number(it))),
    [searchParams],
  );
  const groupIds = useMemo(() => searchParams.getAll('groupId').map(Number), [searchParams]);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const [period, setPeriod] = useState(() =>
    normalizePeriod(searchParams.get('period') || (from && to ? 'custom' : savedPeriod)),
  );
  const [range, setRange] = useState(() =>
    from && to
      ? [from, to]
      : (searchParams.has('period') ? null : savedRange) || getPeriodRange(period),
  );
  const [selectedOption, setSelectedOption] = useState('json');

  // The address can change the period from outside the filter (for example "the last 30 days"
  // in an empty report); the shown period follows it.
  const urlPeriod = searchParams.get('period');
  useEffect(() => {
    if (from && to) {
      setRange([from, to]);
      setPeriod(normalizePeriod(urlPeriod || 'custom'));
    }
  }, [from, to, urlPeriod]);

  const [optionsSlot, setOptionsSlot] = useState(null);
  // On a phone a filter that has done its job folds to one line, so the results come first.
  const [foldChoice, setFoldChoice] = useState(null);
  const devices = useSelector((state) => state.devices.items);
  const groups = useSelector((state) => state.groups.items);

  const [scheduling, setScheduling] = useState(false);
  // REP-09: this report, these vehicles and this period preset, under a name.
  const [savedReports, setSavedReports] = usePersistedState('savedReports', []);
  const columnsRef = useRef(null);
  const [viewName, setViewName] = useState(null);
  const saveView = () => {
    setSavedReports(
      addSavedReport(
        savedReports,
        savedReportView({
          name: viewName,
          path: location.pathname,
          deviceIds,
          groupIds,
          period,
          options: reportOptions(searchParams),
          columns: columnsRef.current,
        }),
      ),
    );
    setViewName(null);
    dispatch(messagesActions.push({ message: t('reportViewSaved'), severity: 'success' }));
  };

  const selectedFrom = dayjs(range[0]);
  const selectedTo = dayjs(range[1]);
  const validRange =
    selectedFrom.isValid() && selectedTo.isValid() && selectedTo.isAfter(selectedFrom);

  const evaluateDisabled = () => {
    if (deviceType === 'single' && !deviceIds.length) {
      return true;
    }
    if (deviceType === 'multiple' && !deviceIds.length && !groupIds.length) {
      return true;
    }
    return loading || !validRange;
  };
  const disabled = evaluateDisabled();
  const loaded = from && to && !loading;

  const evaluateOptions = () => {
    const result = {
      json: t('reportShow'),
    };
    if (onExport && loaded) {
      formats.forEach((format) => {
        result[format] = `${t('reportExport')} (${format.toUpperCase()})`;
      });
      result.print = t('reportPrint');
    }
    return result;
  };
  const options = evaluateOptions();

  // REP-10: what the results on screen were made for. Once the filter no longer says that (other
  // vehicles, or a period not applied yet), the results dim and a bar offers to update them.
  const [shownFor, setShownFor] = useState(null);
  useEffect(() => {
    if (from && to) {
      onShow({ deviceIds: deviceIds.filter((it) => it !== 'all'), groupIds, from, to });
      setShownFor({ from, to });
    }
  }, [deviceIds, groupIds, from, to, onShow]);
  const stale = Boolean(
    shownFor &&
    (!from || !to || !dayjs(range[0]).isSame(dayjs(from)) || !dayjs(range[1]).isSame(dayjs(to))),
  );
  const rootRef = useRef(null);
  useEffect(() => {
    const header = rootRef.current?.parentElement;
    if (!header) return undefined;
    header.dataset.stale = String(stale);
    return () => {
      delete header.dataset.stale;
    };
  }, [stale]);

  // REP-10: a short period and a few vehicles is cheap: 400ms after the filter changed, or once
  // vehicles were chosen (a link, a saved view or the picker), it runs without "Show".
  const span = validRange ? selectedTo.diff(selectedFrom, 'day', true) : Infinity;
  const vehicleCount = deviceIds.filter((it) => it !== 'all').length + groupIds.length * 10;
  const cheap = autoRun && !disabled && span <= 7 && vehicleCount <= 20;
  // Arriving with everything chosen (a link, a saved view, a vehicle's menu) counts as done.
  const [arrivedReady] = useState(() => Boolean(from && to) || cheap);
  const folded = foldChoice ?? arrivedReady;
  const showReportRef = useRef(null);
  useEffect(() => {
    if (!cheap || (shownFor ? !stale : Boolean(from && to))) return undefined;
    const timer = setTimeout(() => showReportRef.current?.(), 400);
    return () => clearTimeout(timer);
  }, [stale, cheap, shownFor, from, to, range, deviceIds, groupIds]);

  const dateFormat = new Intl.DateTimeFormat(getFormatLocale(), {
    year: 'numeric',
    month: period.endsWith('Month') ? 'long' : 'short',
    day: period.endsWith('Month') ? undefined : 'numeric',
  });
  const periodLabel =
    period === 'custom' || !validRange
      ? t('reportCustom')
      : dateFormat.formatRange(selectedFrom.toDate(), selectedTo.toDate());

  const showReport = () => {
    dispatch(reportsActions.updatePeriod({ period, range }));
    const newParams = new URLSearchParams(searchParams);
    newParams.set('period', period);
    newParams.set('from', selectedFrom.toISOString());
    newParams.set('to', selectedTo.toISOString());
    setSearchParams(newParams, { replace: true });
  };
  showReportRef.current = showReport;

  // The arrows move by whole periods (a month stays a whole month); a custom period moves by its
  // own length. Nothing after now.
  const shifted = (direction) =>
    shiftRange(period, { from: selectedFrom, to: selectedTo }, direction);
  const shiftPeriod = (direction) => {
    const { from: start, to: end } = shifted(direction);
    setRange([start.toISOString(), end.toISOString()]);
  };
  const nextInFuture = validRange && shifted(1).from.isAfter(dayjs());

  const onSelected = (type) => {
    switch (type) {
      case 'xlsx':
      case 'csv':
      case 'gpx':
      case 'kml':
      case 'kmz':
        onExport({
          deviceIds: deviceIds.filter((it) => it !== 'all'),
          groupIds,
          from,
          to,
          format: type,
        });
        break;
      case 'print':
        window.print();
        break;
      default:
        setSelectedOption(type);
        break;
    }
  };

  const onClick = (type) => {
    switch (type) {
      case 'json':
      default:
        showReport();
        setFoldChoice(true);
        break;
    }
  };

  const chosen = deviceIds.filter((it) => it !== 'all');
  const chosenLabel = [
    ...groupIds.map((id) => groups[id]?.name),
    chosen.length === 1
      ? devices[chosen[0]]?.name
      : chosen.length > 1 && t('exportVehiclesCount').replace('{0}', chosen.length),
  ]
    .filter(Boolean)
    .join(', ');

  let hint = null;
  if (deviceType === 'multiple') {
    hint = t('reportFilterHint');
  } else if (deviceType === 'single') {
    hint = t('reportFilterHintSingle');
  }

  return (
    <ReportColumnsContext value={columnsRef}>
      <ReportFilterOptionsContext value={optionsSlot}>
        <div className={classes.filter} ref={rootRef} data-folded={folded}>
          <Button
            fullWidth
            className={classes.filterSummary}
            onClick={() => setFoldChoice(false)}
            endIcon={<TuneRoundedIcon />}
            aria-expanded={!folded}
          >
            <span>{[chosenLabel, periodLabel].filter(Boolean).join(' · ')}</span>
          </Button>
          <PrintHeader
            title={reportName ? t(reportName) : ''}
            from={from}
            to={to}
            deviceIds={deviceIds}
            groupIds={groupIds}
          />
          {deviceType !== 'none' && (
            <div
              className={`${classes.filterItem} wide`}
              style={{ flex: '2 1 240px', maxWidth: 420 }}
            >
              {/* REP-05: one picker for vehicles and groups, with search by plate. */}
              <VehiclePicker
                label={t(deviceType === 'multiple' ? 'deviceTitle' : 'reportDevice')}
                multiple={deviceType === 'multiple'}
                value={{ deviceIds, groupIds: deviceType === 'multiple' ? groupIds : [] }}
                onChange={(selection) => {
                  const newParams = new URLSearchParams(searchParams);
                  ['deviceId', 'groupId', 'from', 'to'].forEach((key) => newParams.delete(key));
                  selection.deviceIds.forEach((id) => newParams.append('deviceId', id));
                  selection.groupIds.forEach((id) => newParams.append('groupId', id));
                  setSearchParams(newParams, { replace: true });
                }}
              />
            </div>
          )}
          <>
            <div
              className={`${classes.filterItem} wide`}
              style={{ flex: '1.4 1 230px', maxWidth: 320 }}
            >
              <FormControl fullWidth>
                <InputLabel id="report-filter-report-period-label" shrink>
                  {t('reportPeriod')}
                </InputLabel>
                <Select
                  labelId="report-filter-report-period-label"
                  label={t('reportPeriod')}
                  value=""
                  displayEmpty
                  renderValue={() => periodLabel}
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    if (e.target.value !== 'custom') {
                      setRange(getPeriodRange(e.target.value));
                    }
                  }}
                  startAdornment={
                    <InputAdornment position="start">
                      <IconButton
                        edge="start"
                        size="small"
                        disabled={loading || !validRange}
                        onClick={() => shiftPeriod(-1)}
                        aria-label={t('a11yPreviousPeriod')}
                      >
                        <PreviousPeriodIcon />
                      </IconButton>
                    </InputAdornment>
                  }
                  endAdornment={
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        size="small"
                        disabled={loading || !validRange || nextInFuture}
                        onClick={() => shiftPeriod(1)}
                        aria-label={t('a11yNextPeriod')}
                      >
                        <NextPeriodIcon />
                      </IconButton>
                    </InputAdornment>
                  }
                >
                  {PERIODS.map((value) => (
                    <MenuItem key={value} value={value}>
                      {t(PERIOD_KEYS[value])}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </div>
            {period === 'custom' && (
              <div
                className={`${classes.filterItem} wide`}
                style={{ flex: '2 1 300px', maxWidth: 460 }}
              >
                <DateRangeField
                  withTime
                  label={t('reportPeriod')}
                  from={
                    range[0] && selectedFrom.isValid()
                      ? selectedFrom.locale('en').format('YYYY-MM-DDTHH:mm')
                      : ''
                  }
                  to={
                    range[1] && selectedTo.isValid()
                      ? selectedTo.locale('en').format('YYYY-MM-DDTHH:mm')
                      : ''
                  }
                  onChange={(_from, _to, { from: start, to: end }) =>
                    setRange([
                      start ? start.toISOString() : '',
                      end ? end.endOf('minute').toISOString() : '',
                    ])
                  }
                  fullWidth
                />
              </div>
            )}
          </>
          {children}
          <div className={classes.filterRun}>
            {Object.keys(options).length === 1 ? (
              <Button
                fullWidth
                variant="contained"
                color="primary"
                disabled={disabled}
                onClick={onClick}
              >
                <Typography variant="button" noWrap>
                  {t(loading ? 'sharedLoading' : 'reportShow')}
                </Typography>
              </Button>
            ) : (
              <SplitButton
                fullWidth
                variant="contained"
                color="primary"
                disabled={disabled}
                onClick={onClick}
                selected={selectedOption}
                setSelected={onSelected}
                options={options}
              />
            )}
          </div>
          {/* What the report shows, and what can be done with this filter besides showing it. */}
          <div className={classes.filterFoot}>
            <ReportIntro hint={shownFor ? null : hint} className={classes.filterIntro} />
            <div ref={setOptionsSlot} className={classes.filterOptions} />
            {onSchedule && !readonly && (
              <Button
                size="small"
                startIcon={<EventRepeatRoundedIcon />}
                disabled={!deviceIds.filter((it) => it !== 'all').length && !groupIds.length}
                onClick={() => setScheduling(true)}
              >
                {t('reportScheduleButton')}
              </Button>
            )}
            {deviceType !== 'none' && (
              <Button
                size="small"
                startIcon={<BookmarkAddRoundedIcon />}
                disabled={!deviceIds.length && !groupIds.length}
                onClick={() => setViewName(reportName ? t(reportName) : '')}
              >
                {t('reportSaveView')}
              </Button>
            )}
          </div>
          {viewName !== null && (
            <Dialog open onClose={() => setViewName(null)} fullWidth maxWidth="xs">
              <DialogTitle>{t('reportSaveView')}</DialogTitle>
              <DialogContent>
                <TextField
                  autoFocus
                  fullWidth
                  margin="dense"
                  label={t('viewName')}
                  helperText={t('reportSaveViewHint')}
                  value={viewName}
                  onChange={(event) => setViewName(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 60 } }}
                />
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setViewName(null)}>{t('sharedCancel')}</Button>
                <Button onClick={saveView} disabled={!viewName.trim()}>
                  {t('sharedSave')}
                </Button>
              </DialogActions>
            </Dialog>
          )}
          {stale && (
            <div className={classes.staleBar} role="status">
              <Typography variant="body2">{t('reportFilterChanged')}</Typography>
              <Button size="small" variant="outlined" onClick={showReport} disabled={disabled}>
                {t('reportUpdate')}
              </Button>
            </div>
          )}
          {scheduling && (
            <ScheduleDialog
              title={t('reportScheduleButton')}
              defaultName={reportName ? t(reportName) : ''}
              onClose={() => setScheduling(false)}
              onSave={async (schedule) => {
                await onSchedule(
                  deviceIds.filter((it) => it !== 'all'),
                  groupIds,
                  schedule,
                );
                setScheduling(false);
              }}
            />
          )}
        </div>
      </ReportFilterOptionsContext>
    </ReportColumnsContext>
  );
};

export default ReportFilter;
