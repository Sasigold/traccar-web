import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Chip,
  Link,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import BuildRoundedIcon from '@mui/icons-material/BuildRounded';
import CarCrashRoundedIcon from '@mui/icons-material/CarCrashRounded';
import QrCode2RoundedIcon from '@mui/icons-material/QrCode2Rounded';
import CheckInQrDialog from './components/CheckInQrDialog';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from '../settings/components/SettingsMenu';
import FleetDocumentsSection from '../settings/components/FleetDocumentsSection';
import HistorySection from './components/HistorySection';
import TiresSection from './components/TiresSection';
import useActivityText, { toneColor } from '../common/components/useActivityText';
import { useAsyncTask } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { formatDistance, formatTime, getFormatLocale } from '../common/util/formatter';
import { vehicleFields } from '../common/fleet/fleetFields';
import { useAttributePreference } from '../common/util/preferences';
import { formatDays } from '../common/util/plural';
import DeviceTile from '../common/components/brand/DeviceTile';
import { getFleetClient } from '../common/fleet/client';
import { useFleetPermission, useFleetReady } from '../common/fleet/useFleet';
import { useLivePosition } from '../common/fleet/usePrivacy';
import { periodStart } from '../common/fleet/costs';
import {
  monthCost,
  nearestExpiry,
  nextMaintenance,
  openWorkOrders,
} from '../common/fleet/vehicle360';
import { devicesActions } from '../store';
import useExpiries from './useExpiries';
import { money } from './fleetData';
import { monthlyBenefit, propulsionOf } from '../common/fleet/benefit';
import { workOrderStatusKey } from './WorkOrdersPage';
import { incidentKey } from './IncidentsPage';
import { capitalize } from '../common/util/stringUtils';
import DayActivity from './components/DayActivity';
import EvCard from './components/EvCard';
import LeaseCard from './components/LeaseCard';
import BrandLoader from '../common/components/brand/BrandLoader';

// The map code loads only when the overview shows a position.
const VehicleMap = lazy(() => import('./components/VehicleMap'));

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    padding: theme.spacing(0, 3, 3),
    maxWidth: 1440,
    [theme.breakpoints.down('md')]: {
      padding: theme.spacing(2),
    },
  },
  // The vehicle and its figures are one card: who it is on top, the month's numbers under it.
  hero: {
    overflow: 'hidden',
    borderRadius: theme.tokens.radius.lg,
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(2),
    flexWrap: 'wrap',
    padding: theme.spacing(2.5),
    [theme.breakpoints.down('md')]: {
      padding: theme.spacing(2),
    },
  },
  // A plate reads as a plate: framed, left to right, with tabular digits.
  plate: {
    alignSelf: 'flex-start',
    padding: theme.spacing(0.25, 1.25),
    borderRadius: theme.tokens.radius.sm,
    border: `1px solid ${theme.palette.surface.borderStrong}`,
    fontVariantNumeric: 'tabular-nums',
    letterSpacing: '0.02em',
  },
  identity: {
    flex: 1,
    minWidth: 200,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.75),
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    color: theme.palette.text.secondary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  actions: {
    display: 'flex',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
  },
  tiles: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
    // 1px gaps over the border color draw the dividers, however the tiles wrap.
    gap: 1,
    borderTop: `1px solid ${theme.palette.surface.border}`,
    backgroundColor: theme.palette.surface.border,
    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
      '& > *': { gridColumn: 'span 2' },
      '& > :nth-of-type(n + 4)': { gridColumn: 'span 3' },
    },
    [theme.breakpoints.down('sm')]: {
      '& > *, & > :nth-of-type(n + 4)': { gridColumn: 'span 3' },
      '& > :first-of-type': { gridColumn: '1 / -1' },
    },
  },
  tile: {
    padding: theme.spacing(1.75, 2.5),
    backgroundColor: theme.palette.surface.tint,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    minHeight: 84,
  },
  // Slate on ice misses AA; tiles use the tint's own secondary shade (as ExpiryTiles do).
  tileLabel: {
    color: theme.palette.surface.textSecondaryOnTint,
  },
  tileValue: {
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  panel: {
    padding: theme.spacing(2.5),
    borderRadius: theme.tokens.radius.lg,
    border: `1px solid ${theme.palette.divider}`,
    overflowX: 'auto',
  },
  // The overview: the vehicle's details and open items beside the live map.
  overview: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 3fr) minmax(320px, 2fr)',
    gap: theme.spacing(2),
    alignItems: 'stretch',
    [theme.breakpoints.down('lg')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
    },
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    minWidth: 0,
  },
  panelTitle: {
    fontWeight: 600,
    marginBottom: theme.spacing(2),
  },
  mapCard: {
    alignSelf: 'start',
    width: '100%',
    [theme.breakpoints.up('lg')]: {
      position: 'sticky',
      top: theme.spacing(2),
      height: 480,
    },
    display: 'flex',
    flexDirection: 'column',
    borderRadius: theme.tokens.radius.lg,
    overflow: 'hidden',
  },
  mapHead: {
    padding: theme.spacing(2, 2.5),
    '& p': { color: theme.palette.text.secondary },
  },
  mapBody: {
    position: 'relative',
    flex: 1,
    minHeight: 280,
    borderTop: `1px solid ${theme.palette.surface.border}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: theme.palette.text.secondary,
  },
  mapFill: {
    position: 'absolute',
    inset: 0,
  },
  openList: {
    listStyle: 'none',
    margin: theme.spacing(-1, 0),
    padding: 0,
    '& > li': {
      display: 'flex',
      alignItems: 'center',
      gap: theme.spacing(1.5),
      paddingBlock: theme.spacing(1.25),
    },
    '& > li + li': {
      borderTop: `1px solid ${theme.palette.surface.border}`,
    },
  },
  openMain: {
    flex: 1,
    minWidth: 0,
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: theme.spacing(2.5, 3),
    [theme.breakpoints.down('sm')]: {
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: theme.spacing(2),
    },
    margin: 0,
    '& dt': {
      ...theme.typography.body2,
      color: theme.palette.text.secondary,
    },
    '& dd': {
      ...theme.typography.body1,
      fontWeight: 500,
      margin: 0,
      overflowWrap: 'anywhere',
    },
  },
}));

// Vehicle details shown on the overview, labelled as on the vehicle form.
const FACT_FIELDS = vehicleFields.filter((field) =>
  ['make', 'vehicleModel', 'modelYear', 'vin'].includes(field.key),
);
const monthLabel = (month) =>
  new Intl.DateTimeFormat(getFormatLocale(), { month: 'long', year: 'numeric' }).format(
    new Date(`${month}-01T00:00:00`),
  );

const TABS = [
  'overview',
  'maintenance',
  'incidents',
  'inspections',
  'costs',
  'documents',
  'history',
];

const monthStartIso = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
};

// Traccar side: this month's distance and the maintenance plan of the vehicle.
const useTraccarFacts = (deviceId) => {
  const [facts, setFacts] = useState({ distance: null, maintenances: [] });
  useAsyncTask(
    async ({ signal }) => {
      const query = new URLSearchParams({
        deviceId,
        from: monthStartIso(),
        to: new Date().toISOString(),
      });
      const [summary, maintenances] = await Promise.all([
        fetchOrThrow(`api/reports/summary?${query}`, {
          headers: { Accept: 'application/json' },
          signal,
        }).then((response) => response.json()),
        fetchOrThrow(`api/maintenance?deviceId=${deviceId}`, { signal }).then((response) =>
          response.json(),
        ),
      ]);
      setFacts({ distance: summary?.[0]?.distance ?? null, maintenances });
    },
    [deviceId],
  );
  return facts;
};

// Fleet database side: the vehicle row and what hangs off it.
const useFleetFacts = (deviceId) => {
  const ready = useFleetReady();
  const [facts, setFacts] = useState(null);
  useAsyncTask(async () => {
    if (!ready) {
      return;
    }
    const client = getFleetClient();
    const { data: vehicle } = await client
      .from('vehicles')
      .select('id, plate_number, checkin_code')
      .eq('traccar_device_id', deviceId)
      .maybeSingle();
    if (!vehicle) {
      setFacts({ vehicle: null });
      return;
    }
    const rows = (result) => result.data || [];
    const [assignment, workOrders, incidents, inspections, costs, handovers] = await Promise.all([
      client.from('current_assignments').select('*').eq('vehicle_id', vehicle.id).limit(1),
      client
        .from('work_orders')
        .select('id, number, title, type, status, opened_at, total_cost')
        .eq('vehicle_id', vehicle.id)
        .order('opened_at', { ascending: false })
        .limit(20),
      client
        .from('incidents')
        .select('id, number, type, status, occurred_at, injuries')
        .eq('vehicle_id', vehicle.id)
        .order('occurred_at', { ascending: false })
        .limit(20),
      client
        .from('inspections')
        .select('id, template_name, started_at, result')
        .eq('vehicle_id', vehicle.id)
        .order('started_at', { ascending: false })
        .limit(20),
      client
        .from('vehicle_monthly_costs')
        .select('month, category, amount')
        .eq('vehicle_id', vehicle.id)
        .gte('month', periodStart(6)),
      // ISR-11: the handovers and returns, signed.
      client
        .from('vehicle_handovers')
        .select('id, kind, created_at, odometer_km, drivers(full_name)')
        .eq('vehicle_id', vehicle.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    const current = rows(assignment)[0] || null;
    const driver = current?.driver_id
      ? (await client.from('drivers').select('full_name').eq('id', current.driver_id).maybeSingle())
          .data
      : null;
    setFacts({
      vehicle,
      driverName: driver?.full_name || null,
      workOrders: rows(workOrders),
      incidents: rows(incidents),
      inspections: rows(inspections),
      costs: rows(costs),
      handovers: rows(handovers),
    });
  }, [ready, deviceId]);
  return facts;
};

const Tile = ({ label, value, hint }) => {
  const { classes } = useStyles();
  return (
    <div className={classes.tile}>
      <Typography variant="body2" className={classes.tileLabel}>
        {label}
      </Typography>
      <Typography variant="h6" component="p" className={classes.tileValue}>
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" className={classes.tileLabel}>
          {hint}
        </Typography>
      )}
    </div>
  );
};

const RowsTable = ({ head, rows, empty }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  return (
    <Paper elevation={0} className={classes.panel}>
      {rows.length ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              {head.map((key) => (
                <TableCell key={key}>{t(key)}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>{rows}</TableBody>
        </Table>
      ) : (
        <Typography variant="body2" color="textSecondary">
          {t(empty)}
        </Typography>
      )}
    </Paper>
  );
};

const Fact = ({ label, ltr = false, children }) => (
  <div>
    <dt>{label}</dt>
    <dd>{ltr ? <bdi dir="ltr">{children}</bdi> : children}</dd>
  </div>
);

// /fleet/vehicle/:id (ADM-12): one vehicle at a glance. Who drives it, where it is, what it costs,
// what is open and what is due, with the detail in tabs. Editing stays in the vehicle form.
const VehiclePage = () => {
  const { classes, theme } = useStyles();
  const t = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const deviceId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'overview';

  const device = useSelector((state) => state.devices.items[deviceId]);
  const benefit = monthlyBenefit(
    device?.attributes?.listPrice,
    propulsionOf(device?.attributes?.fuelType),
  );
  const position = useLivePosition(deviceId);
  const distanceUnit = useAttributePreference('distanceUnit');
  const canDocuments = useFleetPermission('documents.read');
  const { label: activity, tone } = useActivityText(device, position);
  const expiries = useExpiries();
  const traccar = useTraccarFacts(deviceId);
  const fleet = useFleetFacts(deviceId);
  // SAF-02: the cabin QR for the drivers' check-in.
  const canWriteVehicles = useFleetPermission('vehicles.write');
  const [qrOpen, setQrOpen] = useState(false);

  const expiry = nearestExpiry(expiries.rows, deviceId);
  const maintenance = nextMaintenance(traccar.maintenances, position);
  const open = fleet?.workOrders ? openWorkOrders(fleet.workOrders) : null;
  const cost = fleet?.costs ? monthCost(fleet.costs, periodStart(1)) : null;
  const plate = device?.attributes?.plateNumber || fleet?.vehicle?.plate_number;

  const costMonths = useMemo(() => {
    const byMonth = new Map();
    (fleet?.costs || []).forEach((row) => {
      const month = String(row.month).slice(0, 7);
      const line = byMonth.get(month) || { month, fuel: 0, maintenance: 0, other: 0 };
      const bucket = ['fuel', 'maintenance'].includes(row.category) ? row.category : 'other';
      line[bucket] += Number(row.amount) || 0;
      byMonth.set(month, line);
    });
    return [...byMonth.values()].sort((a, b) => b.month.localeCompare(a.month));
  }, [fleet]);

  const showOnMap = useCallback(() => {
    dispatch(devicesActions.selectId(deviceId));
    navigate('/');
  }, [dispatch, navigate, deviceId]);

  if (!device) {
    return (
      <PageLayout menu={<SettingsMenu />} breadcrumbs={['fleetTitle', 'deviceTitle']}>
        <div className={classes.root}>
          <Typography color="textSecondary">{t('vehicleNotFound')}</Typography>
        </div>
      </PageLayout>
    );
  }

  const dash = '—';

  const openIncidents = (fleet?.incidents || []).filter((item) => item.status !== 'closed');
  const openItems = [
    ...(open || []).map((order) => ({
      key: `order-${order.id}`,
      icon: <BuildRoundedIcon color="action" fontSize="small" />,
      to: `/fleet/work-order/${order.id}`,
      title: order.title || t(`fleetWorkOrderNumber`),
      detail: formatTime(order.opened_at, 'date'),
      status: t(workOrderStatusKey(order.status)),
    })),
    ...openIncidents.map((item) => ({
      key: `incident-${item.id}`,
      icon: <CarCrashRoundedIcon color="action" fontSize="small" />,
      to: `/fleet/incident/${item.id}`,
      title: t(incidentKey('Type', item.type)),
      detail: formatTime(item.occurred_at, 'date'),
      status: t(incidentKey('Status', item.status)),
    })),
  ].slice(0, 6);

  return (
    <PageLayout
      menu={<SettingsMenu />}
      breadcrumbs={['fleetTitle', 'deviceTitle']}
      title={device.name}
    >
      <div className={classes.root}>
        <Paper elevation={0} className={classes.hero}>
          <div className={classes.head}>
            <DeviceTile category={device.category} status={device.status} size={56} />
            <div className={classes.identity}>
              {plate && (
                <Typography variant="h6" component="p" dir="ltr" className={classes.plate}>
                  {plate}
                </Typography>
              )}
              <Typography variant="body2" className={classes.status}>
                <span className={classes.dot} style={{ backgroundColor: toneColor(theme, tone) }} />
                {activity}
                {fleet?.driverName && ` · ${t('sharedDriver')}: ${fleet.driverName}`}
              </Typography>
            </div>
            <div className={classes.actions}>
              <Button startIcon={<MapRoundedIcon />} onClick={showOnMap}>
                {t('vehicleShowOnMap')}
              </Button>
              <Button
                startIcon={<RouteRoundedIcon />}
                component={RouterLink}
                to={`/replay?deviceId=${deviceId}`}
              >
                {t('reportReplay')}
              </Button>
              {fleet?.vehicle?.checkin_code && canWriteVehicles && (
                <Button startIcon={<QrCode2RoundedIcon />} onClick={() => setQrOpen(true)}>
                  {t('checkinQrTitle')}
                </Button>
              )}
              <Button
                variant="outlined"
                startIcon={<EditRoundedIcon />}
                component={RouterLink}
                to={`/settings/device/${deviceId}`}
              >
                {t('vehicleEdit')}
              </Button>
            </div>
          </div>

          <div className={classes.tiles}>
            <Tile
              label={t('vehicleKmMonth')}
              value={
                traccar.distance == null ? dash : formatDistance(traccar.distance, distanceUnit, t)
              }
            />
            <Tile
              label={t('vehicleCostMonth')}
              value={cost == null ? dash : money(cost) || money(0)}
            />
            <Tile label={t('vehicleOpenWorkOrders')} value={open == null ? dash : open.length} />
            <Tile
              label={t('vehicleNextMaintenance')}
              value={maintenance ? maintenance.maintenance.name : dash}
              hint={
                maintenance && maintenance.state.status !== 'unknown'
                  ? t(`vehicleMaintenance${capitalize(maintenance.state.status)}`)
                  : undefined
              }
            />
            <Tile
              label={t('vehicleValidity')}
              value={expiry ? t(expiry.labelKey) : t('vehicleValidityNone')}
              hint={
                expiry &&
                (expiry.days < 0
                  ? `${t('fleetViolationOverdue')} ${formatDays(expiry.days, t)}`
                  : t('fleetViolationDaysLeft').replace('{0}', formatDays(expiry.days, t)))
              }
            />
          </div>
        </Paper>

        <Tabs
          value={tab}
          onChange={(_, value) => setSearchParams({ tab: value }, { replace: true })}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label={device.name}
        >
          {TABS.map((key) => (
            <Tab key={key} value={key} label={t(`vehicleTab${capitalize(key)}`)} />
          ))}
        </Tabs>

        {tab === 'overview' && (
          <div className={classes.overview}>
            <div className={classes.column}>
              {position && (
                <Paper elevation={0} className={classes.panel}>
                  <Typography variant="subtitle1" component="h2" className={classes.panelTitle}>
                    {t('dayActivityTitle')}
                  </Typography>
                  <DayActivity
                    deviceId={deviceId}
                    motion={tone === 'success'}
                    limit={3}
                    hideTitle
                  />
                </Paper>
              )}
              <Paper elevation={0} className={classes.panel}>
                <Typography variant="subtitle1" component="h2" className={classes.panelTitle}>
                  {t('vehicleDetails')}
                </Typography>
                <dl className={classes.facts}>
                  <Fact label={t('deviceStatus')}>{activity}</Fact>
                  <Fact label={t('positionAddress')}>
                    {position?.address ||
                      (position
                        ? `${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}`
                        : dash)}
                  </Fact>
                  <Fact label={t('deviceLastUpdate')}>
                    {device.lastUpdate ? formatTime(device.lastUpdate, 'minutes') : dash}
                  </Fact>
                  <Fact label={t('deviceIdentifier')} ltr>
                    {device.uniqueId}
                  </Fact>
                  {FACT_FIELDS.map(
                    ({ key, labelKey }) =>
                      device.attributes?.[key] && (
                        <Fact key={key} label={t(labelKey)}>
                          {device.attributes[key]}
                        </Fact>
                      ),
                  )}
                  {benefit != null && (
                    <Fact label={t('fleetMonthlyBenefit')}>
                      {`${money(benefit)} · ${t('fleetMonthlyBenefitHint')}`}
                    </Fact>
                  )}
                </dl>
              </Paper>
              {fleet?.vehicle && (
                <Paper elevation={0} className={classes.panel}>
                  <Typography variant="subtitle1" component="h2" className={classes.panelTitle}>
                    {t('vehicleOpenItems')}
                  </Typography>
                  {openItems.length ? (
                    <ul className={classes.openList}>
                      {openItems.map((item) => (
                        <li key={item.key}>
                          {item.icon}
                          <div className={classes.openMain}>
                            <Link component={RouterLink} to={item.to} underline="hover">
                              {item.title}
                            </Link>
                            <Typography variant="body2" color="textSecondary">
                              {item.detail}
                            </Typography>
                          </div>
                          <Chip size="small" color="warning" label={item.status} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      {t('vehicleOpenItemsNone')}
                    </Typography>
                  )}
                </Paper>
              )}
            </div>
            <Paper elevation={0} className={classes.mapCard}>
              <div className={classes.mapHead}>
                <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
                  {t('vehicleWhereNow')}
                </Typography>
                {position?.address && <Typography variant="body2">{position.address}</Typography>}
              </div>
              <div className={classes.mapBody}>
                {position ? (
                  <div className={classes.mapFill}>
                    <Suspense fallback={<BrandLoader />}>
                      <VehicleMap position={position} onOpen={showOnMap} />
                    </Suspense>
                  </div>
                ) : (
                  <Typography variant="body2">{t('vehicleNoPosition')}</Typography>
                )}
              </div>
            </Paper>
          </div>
        )}

        {tab === 'overview' && <EvCard device={device} position={position} />}
        {tab === 'overview' && <LeaseCard device={device} position={position} />}

        {tab === 'maintenance' && (
          <>
            <RowsTable
              head={['sharedName', 'deviceStatus']}
              empty="vehicleNoMaintenance"
              rows={traccar.maintenances.map((item) => {
                const state = nextMaintenance([item], position)?.state;
                return (
                  <TableRow key={item.id}>
                    <TableCell>{item.name}</TableCell>
                    <TableCell>
                      {state && state.status !== 'unknown'
                        ? t(`vehicleMaintenance${capitalize(state.status)}`)
                        : dash}
                    </TableCell>
                  </TableRow>
                );
              })}
            />
            <RowsTable
              head={['fleetWorkOrderNumber', 'sharedName', 'deviceStatus', 'fleetWorkOrderTotal']}
              empty="vehicleNoWorkOrders"
              rows={(fleet?.workOrders || []).map((order) => (
                <TableRow key={order.id} hover>
                  <TableCell>
                    <Link component={RouterLink} to={`/fleet/work-order/${order.id}`}>
                      #{order.number}
                    </Link>
                  </TableCell>
                  <TableCell>{order.title}</TableCell>
                  <TableCell>{t(workOrderStatusKey(order.status))}</TableCell>
                  <TableCell>{money(order.total_cost)}</TableCell>
                </TableRow>
              ))}
            />
            <TiresSection device={device} position={position} />
          </>
        )}

        {tab === 'incidents' && (
          <RowsTable
            head={['fleetIncidentOccurred', 'sharedType', 'deviceStatus']}
            empty="vehicleNoIncidents"
            rows={(fleet?.incidents || []).map((incident) => (
              <TableRow key={incident.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/fleet/incident/${incident.id}`}>
                    {formatTime(incident.occurred_at, 'minutes')}
                  </Link>
                </TableCell>
                <TableCell>
                  {t(incidentKey('Type', incident.type))}
                  {incident.injuries && (
                    <Chip
                      size="small"
                      color="error"
                      sx={{ mx: 0.5 }}
                      label={t('vehicleInjuries')}
                    />
                  )}
                </TableCell>
                <TableCell>{t(incidentKey('Status', incident.status))}</TableCell>
              </TableRow>
            ))}
          />
        )}

        {tab === 'inspections' && (
          <RowsTable
            head={['fleetExpenseDate', 'fleetInspectionTemplate', 'deviceStatus']}
            empty="vehicleNoInspections"
            rows={(fleet?.inspections || []).map((inspection) => (
              <TableRow key={inspection.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/fleet/inspection/${inspection.id}`}>
                    {formatTime(inspection.started_at, 'minutes')}
                  </Link>
                </TableCell>
                <TableCell>{inspection.template_name}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={inspection.result === 'pass' ? 'success' : 'error'}
                    label={t(
                      inspection.result === 'pass' ? 'fleetInspectionPass' : 'fleetInspectionFail',
                    )}
                  />
                </TableCell>
              </TableRow>
            ))}
          />
        )}
        {tab === 'inspections' && (fleet?.handovers || []).length > 0 && (
          <RowsTable
            head={['fleetExpenseDate', 'driverHandover', 'sharedDriver', 'driverHandoverKm']}
            empty="vehicleNoInspections"
            rows={fleet.handovers.map((handover) => (
              <TableRow key={handover.id} hover>
                <TableCell>
                  <Link component={RouterLink} to={`/fleet/handover/${handover.id}`}>
                    {formatTime(handover.created_at, 'minutes')}
                  </Link>
                </TableCell>
                <TableCell>
                  {t(handover.kind === 'return' ? 'driverHandoverReturn' : 'driverHandoverTake')}
                </TableCell>
                <TableCell>{handover.drivers?.full_name || '—'}</TableCell>
                <TableCell>{handover.odometer_km ?? '—'}</TableCell>
              </TableRow>
            ))}
          />
        )}

        {tab === 'costs' && (
          <RowsTable
            head={['vehicleMonth', 'fleetCostFuel', 'fleetCostMaintenance', 'fleetCostOther']}
            empty="vehicleNoCosts"
            rows={costMonths.map((line) => (
              <TableRow key={line.month}>
                <TableCell>{monthLabel(line.month)}</TableCell>
                <TableCell>{money(line.fuel)}</TableCell>
                <TableCell>{money(line.maintenance)}</TableCell>
                <TableCell>{money(line.other)}</TableCell>
              </TableRow>
            ))}
          />
        )}

        {tab === 'documents' &&
          (canDocuments ? (
            <FleetDocumentsSection
              entity="vehicle"
              traccarId={device.id}
              name={device.name}
              identifier={device.uniqueId}
            />
          ) : (
            <Typography color="textSecondary">{t('vehicleNoDocuments')}</Typography>
          ))}

        {tab === 'history' && <HistorySection entity="vehicle" traccarId={device.id} />}
      </div>
      {qrOpen && fleet?.vehicle && (
        <CheckInQrDialog
          vehicle={fleet.vehicle}
          deviceId={deviceId}
          name={device.name}
          onClose={() => setQrOpen(false)}
        />
      )}
    </PageLayout>
  );
};

export default VehiclePage;
