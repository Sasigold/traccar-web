import { useSelector } from 'react-redux';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from './LocalizationProvider';
import useActivityText, { toneColor } from './useActivityText';
import { useLivePosition } from '../fleet/usePrivacy';
import { formatSpeed } from '../util/formatter';
import { useAttributePreference } from '../util/preferences';

const useStyles = makeStyles()((theme) => ({
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  speed: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
  },
}));

// What a vehicle is doing now, for a table cell: the dot, the words of the map's list, the speed.
export const VehicleStatus = ({ device }) => {
  const { classes, theme } = useStyles();
  const t = useTranslation();
  const position = useLivePosition(device.id);
  const { activity, label, tone } = useActivityText(device, position);
  const speedUnit = useAttributePreference('speedUnit');
  return (
    <span className={classes.status}>
      <span className={classes.dot} style={{ backgroundColor: toneColor(theme, tone) }} />
      {label}
      {activity === 'moving' && (
        <span className={classes.speed}>{formatSpeed(position.speed, speedUnit, t)}</span>
      )}
    </span>
  );
};

// Who drives a vehicle now, by its last report.
export const VehicleDriver = ({ deviceId }) => {
  const uniqueId = useLivePosition(deviceId)?.attributes?.driverUniqueId;
  const driver = useSelector((state) => (uniqueId ? state.drivers.items[uniqueId] : null));
  return driver?.name || uniqueId || '—';
};
