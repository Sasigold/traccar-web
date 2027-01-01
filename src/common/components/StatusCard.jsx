import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { Rnd } from 'react-rnd';
import BottomSheet from './BottomSheet';
import {
  Alert,
  Button,
  Card,
  Divider,
  Typography,
  ButtonBase,
  IconButton,
  Menu,
  MenuItem,
  CardMedia,
  Link,
  Tooltip,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import { alpha } from '@mui/material/styles';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import VideocamRoundedIcon from '@mui/icons-material/VideocamRounded';
import HexagonRoundedIcon from '@mui/icons-material/HexagonRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ShareRoundedIcon from '@mui/icons-material/ShareRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import ChatRoundedIcon from '@mui/icons-material/ChatRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import StarOutlineRoundedIcon from '@mui/icons-material/StarOutlineRounded';
import usePersistedState from '../util/usePersistedState';
import { toggleFavorite } from '../../main/savedViews';
import { glass } from '../theme/surfaces';
import DeviceTile from './brand/DeviceTile';
import TelemetryStrip from './telemetry/TelemetryStrip';
import { setStatusCardElement, statusCardMoved } from './statusCardArea';
import { useTranslation } from './LocalizationProvider';
import PositionValue from './PositionValue';
import DayActivity from '../../fleet/components/DayActivity';
import FaultCodes from '../../fleet/components/FaultCodes';
import { faultCodes } from '../fleet/fleetFields';
import { useDeviceReadonly, useRestriction } from '../util/permissions';
import usePositionAttributes from '../attributes/usePositionAttributes';
import { useAttributePreference } from '../util/preferences';
import { formatSpeed, formatTime } from '../util/formatter';
import useActivityText, { toneColor } from './useActivityText';
import { whatsappLink } from '../fleet/dispatch';
import CommandDialog from './commands/CommandDialog';
import CommandStatus from './commands/CommandStatus';
import FocusedEventBanner from './FocusedEventBanner';
import DirectionsRoundedIcon from '@mui/icons-material/DirectionsRounded';
import { wazeUrl } from '../util/waze';

const useStyles = makeStyles()((theme, { desktopPadding }) => ({
  card: {
    ...glass(theme, 0.93),
    pointerEvents: 'auto',
    position: 'relative',
    width: 340,
    maxWidth: 'calc(100vw - 32px)',
    borderRadius: theme.tokens.radius.lg,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1.75, 1.25, 1, 2),
    color: theme.palette.text.primary,
    cursor: 'grab',
  },
  // Over a vehicle photo the header is a flat ink bar at the bottom (brand: no gradients).
  headerMedia: {
    color: theme.palette.common.white,
    backgroundColor: alpha(theme.palette.brand.ink, 0.72),
    alignItems: 'flex-end',
  },
  titles: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontWeight: 700,
    lineHeight: 1.25,
  },
  subline: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    marginTop: 2,
    minWidth: 0,
  },
  plate: {
    display: 'inline-flex',
    alignItems: 'center',
    height: 22,
    paddingInline: 8,
    borderRadius: theme.tokens.radius.sm,
    backgroundColor: theme.palette.surface.sunken,
    color: theme.palette.text.primary,
    fontSize: '0.75rem',
    fontWeight: 600,
    letterSpacing: '0.02em',
    whiteSpace: 'nowrap',
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: '0.75rem',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
  },
  media: {
    height: theme.dimensions.popupImageHeight,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
  },
  privacy: {
    margin: theme.spacing(1, 2, 0),
  },
  content: {
    padding: theme.spacing(0.5, 2, 1.5),
    maxHeight: theme.dimensions.cardContentMaxHeight,
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.75),
  },
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)',
    gap: theme.spacing(1.5),
    alignItems: 'baseline',
    paddingBlock: 4,
    borderBottom: `1px solid ${theme.palette.surface.border}`,
    '&:last-of-type': {
      borderBottom: 'none',
    },
  },
  rowLabel: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    fontWeight: 500,
  },
  rowValue: {
    fontSize: '0.8125rem',
    fontWeight: 600,
    overflowWrap: 'anywhere',
  },
  details: {
    fontSize: '0.8125rem',
    fontWeight: 600,
    marginTop: theme.spacing(0.5),
  },
  actions: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.5, 2, 1),
  },
  action: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 52,
    paddingBlock: theme.spacing(0.75),
    borderRadius: theme.tokens.radius.sm,
    border: `1px solid ${theme.palette.surface.borderStrong}`,
    color: theme.palette.primary.main,
    fontSize: '0.6875rem',
    fontWeight: 600,
    lineHeight: 1.2,
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.08),
    },
    '&.Mui-disabled': {
      borderColor: theme.palette.surface.border,
      color: theme.palette.text.disabled,
    },
  },
  primaryAction: {
    display: 'flex',
    margin: theme.spacing(0, 2, 2),
    width: `calc(100% - ${theme.spacing(4)})`,
    height: 44,
    whiteSpace: 'nowrap',
  },
  driverLine: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    padding: theme.spacing(0, 2, 0.5),
    fontSize: '0.8125rem',
    color: theme.palette.text.secondary,
  },
  speedChip: {
    fontVariantNumeric: 'tabular-nums',
    fontWeight: 700,
    color: theme.palette.text.primary,
  },
  root: {
    pointerEvents: 'none',
    position: 'fixed',
    zIndex: theme.layers.statusCard,
    left: '50%',
    [theme.breakpoints.up('md')]: {
      left: `calc(50% + (var(--shell-rail, 0px) + ${desktopPadding}) / 2)`,
      bottom: `calc(${theme.spacing(3)} + env(safe-area-inset-bottom, 0px))`,
    },
    [theme.breakpoints.down('md')]: {
      left: '50%',
      bottom: `calc(${theme.spacing(2)} + var(--shell-bottom, 0px))`,
    },
    transform: 'translateX(-50%)',
  },
  // LIV-14: the card rises in (220ms); with reduced motion it only fades in.
  enter: {
    animation: 'vf-card-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
    '@keyframes vf-card-in': {
      from: { opacity: 0, transform: 'translateY(16px)' },
      to: { opacity: 1, transform: 'none' },
    },
    '@media (prefers-reduced-motion: reduce)': {
      animation: 'vf-card-fade 160ms linear',
    },
    '@keyframes vf-card-fade': {
      from: { opacity: 0 },
      to: { opacity: 1 },
    },
  },
  // LIV-14: it leaves over 160ms (only fading with reduced motion), then closes.
  exit: {
    animation: 'vf-card-out 160ms cubic-bezier(0.4, 0, 1, 1) forwards',
    '@keyframes vf-card-out': {
      from: { opacity: 1, transform: 'none' },
      to: { opacity: 0, transform: 'translateY(16px)' },
    },
    '@media (prefers-reduced-motion: reduce)': {
      animation: 'vf-card-fade-out 160ms linear forwards',
    },
    '@keyframes vf-card-fade-out': {
      from: { opacity: 1 },
      to: { opacity: 0 },
    },
  },
  // On a desktop map the vehicle takes the list's place beside the map, and nothing covers the map.
  dock: {
    position: 'absolute',
    insetInlineStart: 0,
    insetBlock: 0,
    width: theme.dimensions.devicePanelWidth,
    zIndex: theme.layers.statusCard,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.background.paper,
    borderInlineEnd: `1px solid ${theme.palette.surface.border}`,
    borderRadius: 0,
    animation: 'vf-card-fade 160ms linear',
    '@keyframes vf-card-fade': {
      from: { opacity: 0 },
      to: { opacity: 1 },
    },
  },
  dockExit: {
    animation: 'vf-dock-out 160ms linear forwards',
    '@keyframes vf-dock-out': {
      from: { opacity: 1 },
      to: { opacity: 0 },
    },
  },
  dockBar: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.25),
    flexShrink: 0,
    height: 52,
    paddingInline: theme.spacing(1),
    borderBottom: `1px solid ${theme.palette.surface.border}`,
  },
  dockScroll: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    scrollbarWidth: 'thin',
  },
  dockPhoto: {
    height: 160,
  },
  dockHead: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    padding: theme.spacing(2, 2, 1.5),
  },
  dockTitle: {
    fontSize: '1.1875rem',
    fontWeight: 600,
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  },
  dockWhere: {
    padding: theme.spacing(0, 2, 1.5),
    '& p + p': {
      marginTop: 2,
    },
  },
  dockDriver: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    marginInline: theme.spacing(2),
    paddingBlock: theme.spacing(1),
    borderTop: `1px solid ${theme.palette.surface.border}`,
    fontSize: '0.875rem',
    fontWeight: 500,
    '& > span': {
      flex: 1,
      minWidth: 0,
    },
  },
  dockSection: {
    margin: theme.spacing(0, 2),
    paddingBlock: theme.spacing(2),
    borderTop: `1px solid ${theme.palette.surface.border}`,
  },
  dockLive: {
    margin: theme.spacing(0, 2, 1),
    paddingTop: theme.spacing(2),
    borderTop: `1px solid ${theme.palette.surface.border}`,
    fontWeight: 600,
  },
  dockContent: {
    maxHeight: 'none',
    overflow: 'visible',
    paddingBottom: theme.spacing(2),
  },
  dockFoot: {
    flexShrink: 0,
    paddingTop: theme.spacing(1.5),
    borderTop: `1px solid ${theme.palette.surface.border}`,
  },
  sheetRoot: {
    [theme.breakpoints.down('md')]: {
      left: 0,
      right: 0,
      bottom: 'var(--shell-bottom, 0px)',
      transform: 'none',
    },
  },
  sheetCard: {
    width: '100%',
    maxWidth: 'none',
    borderRadius: `${theme.tokens.radius.xl}px ${theme.tokens.radius.xl}px 0 0`,
    borderInline: 'none',
    borderBottom: 'none',
  },
}));

const StatusCard = ({
  deviceId,
  position,
  privacy,
  onClose,
  disableActions,
  desktopPadding = '0px',
  // The live map docks the card in the place of the list; the other maps float it.
  docked = false,
  onStep,
}) => {
  const { classes, cx, theme } = useStyles({ desktopPadding });
  const phone = useMediaQuery(theme.breakpoints.down('md'));
  const [dragKey, setDragKey] = useState(0);
  // LIV-14: closing plays the exit first.
  const [closing, setClosing] = useState(false);
  const close = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 160);
  };
  const navigate = useNavigate();
  const t = useTranslation();

  const readonly = useRestriction('readonly');
  const deviceReadonly = useDeviceReadonly();

  const shareDisabled = useSelector((state) => state.session.server.attributes.disableShare);
  const user = useSelector((state) => state.session.user);
  const device = useSelector((state) => state.devices.items[deviceId]);

  const deviceImage = device?.attributes?.deviceImage;

  const positionAttributes = usePositionAttributes(t);
  const positionItems = useAttributePreference(
    'positionItems',
    'fixTime,address,speed,totalDistance',
  );

  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [anchorEl, setAnchorEl] = useState(null);
  // LIV-22: a favorite vehicle stays at the top of the list.
  const [favorites, setFavorites] = usePersistedState('favoriteDevices', []);
  const favorite = favorites.includes(deviceId);
  const [driverAnchor, setDriverAnchor] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);

  const speedUnit = useAttributePreference('speedUnit');
  const { activity, label: activityLabel, tone } = useActivityText(device, position);
  const driverUniqueId = position?.attributes?.driverUniqueId;
  const driver = useSelector((state) =>
    driverUniqueId ? state.drivers.items[driverUniqueId] : null,
  );
  const driverName = driver?.name || driverUniqueId;
  const driverPhone = driver?.attributes?.phone;

  // LIV-14: a new geofence opens as a draft; nothing is created until it is saved.
  const handleGeofence = () =>
    navigate(
      `/settings/geofence?${new URLSearchParams({
        latitude: position.latitude,
        longitude: position.longitude,
        deviceId: position.deviceId,
      })}`,
    );

  const dock = docked && !phone;
  const moving = activity === 'moving';
  const plateNumber = device?.attributes?.plateNumber;

  const statusLine = (
    <Typography
      component="span"
      color={deviceImage && !dock ? 'inherit' : 'textSecondary'}
      className={classes.status}
    >
      <span className={classes.dot} style={{ backgroundColor: toneColor(theme, tone) }} />
      {activityLabel}
      {moving && position && (
        <span className={classes.speedChip}>
          {' · '}
          {formatSpeed(position.speed, speedUnit, t)}
        </span>
      )}
    </Typography>
  );

  const header = device && (
    <div className={cx(classes.header, deviceImage && classes.headerMedia)}>
      <DeviceTile category={device.category} status={device.status} size={36} />
      <div className={classes.titles}>
        <Typography variant="subtitle2" color="inherit" className={classes.title} noWrap>
          {device.name}
        </Typography>
        <div className={classes.subline}>
          {plateNumber && (
            <span className={classes.plate} dir="ltr">
              {plateNumber}
            </span>
          )}
          {statusLine}
        </div>
      </div>
      <IconButton aria-label={t('a11yClose')} color="inherit" onClick={close}>
        <CloseRoundedIcon fontSize="small" />
      </IconButton>
    </div>
  );

  const top = (handleClass) =>
    deviceImage ? (
      <CardMedia
        className={cx(handleClass, classes.media)}
        image={`api/media/${device.uniqueId}/${deviceImage}`}
      >
        {header}
      </CardMedia>
    ) : (
      <div className={handleClass}>{header}</div>
    );

  // What the vehicle is doing now (privacy, an alert in focus, a command's reply): shown even
  // when the phone sheet is at its peek.
  const notices = (
    <>
      {/* LIV-14: a vehicle that never reported says so instead of an empty card. */}
      {!position && (
        <Alert severity="info" className={classes.privacy}>
          {t('cardNoPosition')}
        </Alert>
      )}
      {privacy && (
        <Alert severity="info" icon={<VisibilityOffRoundedIcon />} className={classes.privacy}>
          {t(privacy === 'private' ? 'privacyHiddenPrivate' : 'privacyHiddenHours')}
        </Alert>
      )}
      <FocusedEventBanner deviceId={deviceId} />
      <CommandStatus deviceId={deviceId} />
    </>
  );

  const details = (
    <>
      {position && <TelemetryStrip position={position} device={device} />}
      {position && (
        <div className={cx(classes.content, dock && classes.dockContent)}>
          {positionItems
            .split(',')
            .filter(
              (key) =>
                key !== 'dtcs' &&
                // The docked card says these at its top.
                !(dock && ['fixTime', 'address', 'speed'].includes(key)) &&
                (position.hasOwnProperty(key) || position.attributes.hasOwnProperty(key)),
            )
            .map((key) => (
              <div className={classes.row} key={key}>
                <span className={classes.rowLabel}>{positionAttributes[key]?.name || key}</span>
                <span className={classes.rowValue}>
                  <PositionValue
                    position={position}
                    property={position.hasOwnProperty(key) ? key : null}
                    attribute={position.hasOwnProperty(key) ? null : key}
                  />
                </span>
              </div>
            ))}
          {faultCodes(position).length > 0 && (
            <div className={classes.row}>
              <span className={classes.rowLabel}>{t('fleetFaultCodes')}</span>
              <span className={classes.rowValue}>
                <FaultCodes position={position} deviceId={deviceId} driverPhone={driverPhone} />
              </span>
            </div>
          )}
          <Link
            component={RouterLink}
            to={`/position/${position.id}`}
            underline="hover"
            className={classes.details}
          >
            {t('sharedShowDetails')}
          </Link>
        </div>
      )}
      {driverName && !dock && (
        <div className={classes.driverLine}>
          <PersonRoundedIcon fontSize="inherit" />
          {t('cardDriverName').replace('{0}', driverName)}
        </div>
      )}
    </>
  );

  const quickActions = (
    <div className={classes.actions}>
      {moving ? (
        <ButtonBase
          className={classes.action}
          onClick={() => navigate(`/replay?deviceId=${deviceId}`)}
          disabled={disableActions || !position}
        >
          <RouteRoundedIcon fontSize="small" />
          {t('cardReplay')}
        </ButtonBase>
      ) : (
        <ButtonBase
          className={classes.action}
          onClick={() => navigate(`/telemetry/${deviceId}`)}
          disabled={disableActions || !position}
        >
          <SpeedRoundedIcon fontSize="small" />
          {t('cardDials')}
        </ButtonBase>
      )}
      <ButtonBase
        className={classes.action}
        onClick={() => setCommandOpen(true)}
        disabled={disableActions}
        aria-haspopup="dialog"
      >
        <SendRoundedIcon fontSize="small" />
        {t('cardCommand')}
      </ButtonBase>
      <Tooltip
        title={!driverName ? t('cardNoDriver') : !driverPhone ? t('cardNoDriverPhone') : ''}
        describeChild
      >
        <span style={{ display: 'grid' }}>
          <ButtonBase
            className={classes.action}
            onClick={(e) => setDriverAnchor(e.currentTarget)}
            disabled={!driverPhone}
            aria-haspopup="menu"
          >
            <PhoneRoundedIcon fontSize="small" />
            {t('cardDriver')}
          </ButtonBase>
        </span>
      </Tooltip>
      <ButtonBase
        className={classes.action}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        aria-haspopup="menu"
        aria-label={t('sharedExtra')}
      >
        <MoreHorizRoundedIcon fontSize="small" />
        {t('cardMore')}
      </ButtonBase>
    </div>
  );

  const mainAction = (
    <Button
      variant="contained"
      className={classes.primaryAction}
      startIcon={moving ? <SpeedRoundedIcon /> : <RouteRoundedIcon />}
      onClick={() => navigate(moving ? `/telemetry/${deviceId}` : `/replay?deviceId=${deviceId}`)}
      disabled={disableActions || !position}
    >
      {moving ? t('cardLiveDials') : t('cardReplayToday')}
    </Button>
  );

  const actionsBlock = (
    <>
      {quickActions}
      {mainAction}
    </>
  );

  const BackIcon = theme.direction === 'rtl' ? ArrowForwardRoundedIcon : ArrowBackRoundedIcon;

  const dockedCard = dock && device && (
    <section className={cx(classes.dock, closing && classes.dockExit)} aria-label={device.name}>
      <div className={classes.dockBar}>
        <Button size="small" startIcon={<BackIcon />} onClick={close}>
          {t('cardAllVehicles')}
        </Button>
        <span style={{ flex: 1 }} />
        {onStep && (
          <>
            <Tooltip title={t('cardPreviousVehicle')}>
              <IconButton size="small" onClick={() => onStep(-1)}>
                <KeyboardArrowUpRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('cardNextVehicle')}>
              <IconButton size="small" onClick={() => onStep(1)}>
                <KeyboardArrowDownRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </>
        )}
        <Tooltip title={t(favorite ? 'deviceUnpin' : 'devicePin')}>
          <IconButton
            size="small"
            aria-pressed={favorite}
            onClick={() => setFavorites(toggleFavorite(favorites, deviceId))}
          >
            {favorite ? (
              <StarRoundedIcon fontSize="small" />
            ) : (
              <StarOutlineRoundedIcon fontSize="small" />
            )}
          </IconButton>
        </Tooltip>
      </div>
      <div className={classes.dockScroll} key={deviceId}>
        {deviceImage && (
          <CardMedia
            className={classes.dockPhoto}
            image={`api/media/${device.uniqueId}/${deviceImage}`}
          />
        )}
        <div className={classes.dockHead}>
          <DeviceTile category={device.category} status={device.status} size={48} />
          <div className={classes.titles}>
            <Typography component="h2" className={classes.dockTitle}>
              {device.name}
            </Typography>
            <div className={classes.subline}>
              {plateNumber && (
                <span className={classes.plate} dir="ltr">
                  {plateNumber}
                </span>
              )}
              {statusLine}
            </div>
          </div>
        </div>
        {position && (
          <div className={classes.dockWhere}>
            <Typography variant="body2">
              <PositionValue position={position} property="address" />
            </Typography>
            <Typography variant="caption" component="p" color="textSecondary">
              {t('cardUpdatedAt').replace('{0}', formatTime(position.fixTime, 'seconds'))}
            </Typography>
          </div>
        )}
        {quickActions}
        {notices}
        {driverName && (
          <div className={classes.dockDriver}>
            <PersonRoundedIcon fontSize="small" color="action" />
            <span>{t('cardDriverName').replace('{0}', driverName)}</span>
          </div>
        )}
        {position && !user.temporary && (
          <div className={classes.dockSection}>
            <DayActivity deviceId={deviceId} motion={moving} />
          </div>
        )}
        {position && (
          <Typography variant="subtitle2" component="h3" className={classes.dockLive}>
            {t('cardLiveData')}
          </Typography>
        )}
        {details}
      </div>
      <div className={classes.dockFoot}>{mainAction}</div>
    </section>
  );

  return (
    <>
      {dockedCard}
      <div className={cx(classes.root, phone && classes.sheetRoot)}>
        {device &&
          !dock &&
          (phone ? (
            // LIV-09: on a phone the card is a sheet at the bottom: a peek with the name, the
            // status and the actions, then half and full height for the details.
            <Card
              elevation={0}
              className={cx(
                classes.card,
                classes.sheetCard,
                closing ? classes.exit : classes.enter,
              )}
              role="region"
              aria-label={device.name}
            >
              <BottomSheet
                sheetRef={setStatusCardElement}
                topInset={theme.dimensions.topBarHeightMobile + 64}
                handle={top()}
                peek={
                  <>
                    {notices}
                    {actionsBlock}
                  </>
                }
              >
                {details}
              </BottomSheet>
            </Card>
          ) : (
            <Rnd
              // LIV-14: a double click on the title puts a dragged card back in its place.
              key={dragKey}
              default={{ x: 0, y: 0, width: 'auto', height: 'auto' }}
              enableResizing={false}
              dragHandleClassName="draggable-header"
              style={{ position: 'relative' }}
              onDragStop={statusCardMoved}
            >
              <Card
                elevation={0}
                className={cx(classes.card, closing ? classes.exit : classes.enter)}
                ref={setStatusCardElement}
                role="region"
                aria-label={device.name}
                onDoubleClick={(event) => {
                  if (event.target.closest('.draggable-header')) setDragKey((key) => key + 1);
                }}
              >
                {top('draggable-header')}
                {notices}
                {details}
                {actionsBlock}
              </Card>
            </Rnd>
          ))}
      </div>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        {!user.temporary && (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              navigate(`/fleet/vehicle/${deviceId}`);
            }}
          >
            <ListItemIcon>
              <BadgeRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('vehicleCard')}</ListItemText>
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            setFavorites(toggleFavorite(favorites, deviceId));
          }}
        >
          <ListItemIcon>
            {favorite ? (
              <StarRoundedIcon fontSize="small" />
            ) : (
              <StarOutlineRoundedIcon fontSize="small" />
            )}
          </ListItemIcon>
          <ListItemText>{t(favorite ? 'deviceUnpin' : 'devicePin')}</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchorEl(null);
            navigate(`/settings/device/${deviceId}`);
          }}
          disabled={disableActions || deviceReadonly}
        >
          <ListItemIcon>
            <EditRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t('sharedEdit')}</ListItemText>
        </MenuItem>
        {position && !shareDisabled && !user.temporary && (
          <MenuItem onClick={() => navigate(`/settings/device/${deviceId}/share`)}>
            <ListItemIcon>
              <ShareRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('sharedShare')}</ListItemText>
          </MenuItem>
        )}
        {position && (
          <MenuItem
            onClick={() => navigate(`/stream?deviceId=${deviceId}`)}
            disabled={position.protocol !== 'jt808'}
          >
            <ListItemIcon>
              <VideocamRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary={t('linkLiveVideo')}
              secondary={position.protocol !== 'jt808' ? t('cardNoVideo') : undefined}
            />
          </MenuItem>
        )}
        {position && !readonly && (
          <MenuItem onClick={handleGeofence}>
            <ListItemIcon>
              <HexagonRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('sharedCreateGeofence')}</ListItemText>
          </MenuItem>
        )}
        {position && <Divider />}
        {position && (
          <MenuItem
            component="a"
            target="_blank"
            rel="noopener noreferrer"
            href={wazeUrl(position)}
            onClick={() => setAnchorEl(null)}
          >
            <ListItemIcon>
              <DirectionsRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('cardNavigateToVehicle')}</ListItemText>
          </MenuItem>
        )}
        {position && (
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/search/?api=1&query=${position.latitude}%2C${position.longitude}`}
          >
            <ListItemIcon>
              <OpenInNewRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('linkGoogleMaps')}</ListItemText>
          </MenuItem>
        )}
        {position && (
          <MenuItem
            component="a"
            target="_blank"
            href={`https://maps.apple.com/?ll=${position.latitude},${position.longitude}`}
          >
            <ListItemIcon>
              <OpenInNewRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('linkAppleMaps')}</ListItemText>
          </MenuItem>
        )}
        {position && (
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position.latitude}%2C${position.longitude}&heading=${position.course}`}
          >
            <ListItemIcon>
              <OpenInNewRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t('linkStreetView')}</ListItemText>
          </MenuItem>
        )}
        {position && navigationAppTitle && navigationAppLink && (
          <MenuItem
            component="a"
            target="_blank"
            href={navigationAppLink
              .replace('{latitude}', position.latitude)
              .replace('{longitude}', position.longitude)}
          >
            <ListItemIcon>
              <OpenInNewRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{navigationAppTitle}</ListItemText>
          </MenuItem>
        )}
      </Menu>
      {commandOpen && <CommandDialog deviceId={deviceId} onClose={() => setCommandOpen(false)} />}
      <Menu
        anchorEl={driverAnchor}
        open={Boolean(driverAnchor)}
        onClose={() => setDriverAnchor(null)}
      >
        <MenuItem component="a" href={`tel:${driverPhone}`} onClick={() => setDriverAnchor(null)}>
          <ListItemIcon>
            <PhoneRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t('cardCall')} secondary={<bdi dir="ltr">{driverPhone}</bdi>} />
        </MenuItem>
        <MenuItem
          component="a"
          target="_blank"
          rel="noopener"
          href={whatsappLink(
            driverPhone,
            t('cardWhatsappGreeting').replace('{0}', driverName || ''),
          )}
          onClick={() => setDriverAnchor(null)}
        >
          <ListItemIcon>
            <ChatRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>{t('cardWhatsapp')}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default StatusCard;
