import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Link as RouterLink } from 'react-router-dom';
import {
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../../common/components/LocalizationProvider';
import DeviceTile from '../../common/components/brand/DeviceTile';
import { VehicleDriver, VehicleStatus } from '../../common/components/VehicleStatus';
import { useLivePosition, useLivePositions } from '../../common/fleet/usePrivacy';
import { activityOf } from '../../common/util/activity';
import useMinuteNow from '../../common/util/useMinuteNow';

const LIMIT = 8;
// Who works now comes first, then who needs a look.
const ORDER = ['moving', 'idling', 'stale', 'offline', 'stopped'];
const rank = (activity) => {
  const index = ORDER.indexOf(activity);
  return index < 0 ? ORDER.length : index;
};

const useStyles = makeStyles()((theme) => ({
  root: {
    borderRadius: theme.tokens.radius.md,
    overflow: 'hidden',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing(1.75, 2.5),
    '& h2': { fontWeight: 600 },
  },
  table: {
    tableLayout: 'fixed',
    '& th, & td': {
      paddingInline: theme.spacing(1.25),
    },
    '& th:first-of-type, & td:first-of-type': {
      paddingInlineStart: theme.spacing(2.5),
      width: '34%',
    },
    '& tbody tr:last-of-type td': {
      borderBottom: 'none',
    },
  },
  vehicle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
    minWidth: 0,
    '& > span:last-of-type': { minWidth: 0 },
  },
  name: {
    display: 'block',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  plate: {
    display: 'block',
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    fontVariantNumeric: 'tabular-nums',
  },
}));

const VehicleRow = ({ device }) => {
  const { classes } = useStyles();
  const position = useLivePosition(device.id);
  return (
    <TableRow hover>
      <TableCell>
        <span className={classes.vehicle}>
          <DeviceTile category={device.category} status={device.status} size={32} />
          <span>
            <Link
              component={RouterLink}
              to={`/fleet/vehicle/${device.id}`}
              color="inherit"
              underline="hover"
              className={classes.name}
            >
              {device.name}
            </Link>
            {device.attributes?.plateNumber && (
              <bdi dir="ltr" className={classes.plate}>
                {device.attributes.plateNumber}
              </bdi>
            )}
          </span>
        </span>
      </TableCell>
      <TableCell>
        <VehicleStatus device={device} />
      </TableCell>
      <TableCell>
        <VehicleDriver deviceId={device.id} />
      </TableCell>
      <TableCell>{position?.address || '—'}</TableCell>
    </TableRow>
  );
};

// The fleet overview's live table: what each vehicle is doing, who drives it and where it is.
const FleetNow = () => {
  const { classes } = useStyles();
  const t = useTranslation();
  const now = useMinuteNow();
  const devices = useSelector((state) => state.devices.items);
  const positions = useLivePositions();
  const shown = useMemo(
    () =>
      Object.values(devices)
        .map((device) => ({ device, order: rank(activityOf(device, positions[device.id], now)) }))
        .sort((a, b) => a.order - b.order || a.device.name.localeCompare(b.device.name))
        .slice(0, LIMIT)
        .map(({ device }) => device),
    [devices, positions, now],
  );

  if (!shown.length) {
    return null;
  }

  return (
    <Paper elevation={0} component="section" className={classes.root}>
      <div className={classes.head}>
        <Typography variant="subtitle1" component="h2">
          {t('fleetNowTitle')}
        </Typography>
        <Link component={RouterLink} to="/fleet/vehicles" variant="body2" underline="hover">
          {`${t('cardAllVehicles')} (${Object.keys(devices).length})`}
        </Link>
      </div>
      <Table size="small" className={classes.table}>
        <TableHead>
          <TableRow>
            <TableCell>{t('sharedDevice')}</TableCell>
            <TableCell>{t('deviceStatus')}</TableCell>
            <TableCell>{t('sharedDriver')}</TableCell>
            <TableCell>{t('positionAddress')}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map((device) => (
            <VehicleRow key={device.id} device={device} />
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
};

export default FleetNow;
