import { makeStyles } from 'tss-react/mui';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import useAnimatedNumber from '../../common/components/telemetry/useAnimatedNumber';
import Sparkline from './Sparkline';
import { useChartTheme } from './chartTheme';

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'relative',
    height: '100%',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    padding: theme.spacing(1.25, 1.5),
    borderRadius: theme.tokens.radius.md,
    backgroundColor: theme.palette.surface.tint,
    overflow: 'hidden',
    transition: `opacity ${theme.tokens.motion.duration.base}ms`,
  },
  // With room to spare the tile spreads out: the name and its icon on top, the figure under
  // them, and at the foot the change beside a small trend line.
  card: {
    justifyContent: 'space-between',
    gap: 0,
    padding: theme.spacing(1.75, 2),
  },
  cardTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    minWidth: 0,
  },
  cardIcon: {
    display: 'inline-flex',
    color: theme.palette.primary.main,
    '& svg': { fontSize: 20 },
  },
  cardLabel: {
    fontSize: '0.8125rem',
  },
  cardFoot: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    minWidth: 0,
  },
  cardChange: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    minWidth: 0,
    whiteSpace: 'nowrap',
  },
  flat: {
    backgroundColor: 'transparent',
    padding: 0,
  },
  top: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
    minWidth: 0,
  },
  figures: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
  },
  icon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: theme.tokens.radius.sm,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.primary.main,
    '& svg': { fontSize: 22 },
  },
  // The change sits at the end of the name's row, so the figure keeps a line to itself.
  labelRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    minWidth: 0,
  },
  label: {
    ...theme.typography.caption,
    fontWeight: 600,
    color: theme.palette.surface.textSecondaryOnTint,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  line: {
    display: 'flex',
    alignItems: 'baseline',
    gap: theme.spacing(0.75),
    minWidth: 0,
  },
  value: {
    ...theme.typography.kpi,
    color: theme.palette.text.primary,
    whiteSpace: 'nowrap',
  },
  small: {
    ...theme.typography.h4,
  },
  unit: {
    ...theme.typography.body2,
    color: theme.palette.surface.textSecondaryOnTint,
    fontWeight: 500,
  },
  delta: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    ...theme.typography.caption,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  deltaIcon: {
    fontSize: 14,
  },
  context: {
    ...theme.typography.caption,
    color: theme.palette.surface.textSecondaryOnTint,
  },
  spark: {
    marginTop: 'auto',
    minHeight: 0,
  },
}));

// Stat tile: label, value (+ unit), change against the comparable earlier period, and
// a small trend line when there is room. The value counts smoothly to new numbers.
const StatTile = ({
  label,
  value,
  format,
  unit,
  deltaValue,
  deltaText,
  // REP-18: what the change is against ("לעומת 1.11–7.11") and an optional target line.
  deltaContext,
  targetText,
  // Kept for callers; a change is no longer colored as good or bad (REP-18).
  // eslint-disable-next-line no-unused-vars
  goodWhenUp = true,
  points,
  width,
  height,
  flat = false,
  stale = false,
  title,
  icon,
  // The narrowest tile of a group, so all of its tiles pick the same type size.
  basis = width,
}) => {
  const { classes, cx } = useStyles();
  const chart = useChartTheme();
  const animated = useAnimatedNumber(value ?? 0);
  const shown = value == null ? '—' : format(animated);
  // REP-18: a change is a fact, not a verdict: text color with an arrow, and what it is against.
  const deltaColor = chart.text;
  const compact = basis < 160 || height < 76;
  const sparkHeight = Math.min(48, height - 84);
  const delta = deltaText && (
    <span className={classes.delta} style={{ color: deltaColor }} dir="ltr">
      {deltaValue > 0 && <ArrowUpwardRoundedIcon className={classes.deltaIcon} />}
      {deltaValue < 0 && <ArrowDownwardRoundedIcon className={classes.deltaIcon} />}
      {deltaValue ? deltaText.replace(/^[+−]/, '') : deltaText}
    </span>
  );
  const figure = (
    <div className={classes.line}>
      <span className={cx(classes.value, compact && classes.small)} dir="ltr">
        {shown}
        {unit === '%' && value != null ? '%' : ''}
      </span>
      {unit && unit !== '%' && <span className={classes.unit}>{unit}</span>}
    </div>
  );

  if (!flat && !compact && height >= 96) {
    const trend = points?.length > 1;
    return (
      <div
        className={cx(classes.root, classes.card)}
        style={{ opacity: stale ? 0.6 : 1 }}
        title={title}
      >
        <div className={classes.cardTop}>
          <span className={cx(classes.label, classes.cardLabel)} title={label}>
            {label}
          </span>
          {icon && (
            <span className={classes.cardIcon} aria-hidden>
              {icon}
            </span>
          )}
        </div>
        {figure}
        {(deltaText || targetText || trend) && (
          <div className={classes.cardFoot}>
            <span className={classes.cardChange}>
              {delta}
              <span className={classes.context}>
                {[deltaText && deltaContext, targetText].filter(Boolean).join(', ')}
              </span>
            </span>
            {trend && basis >= 210 && (
              <Sparkline
                values={points}
                width={Math.round(Math.min(120, width * 0.34))}
                height={24}
                color={chart.axis}
                accent={chart.accent}
                surface={chart.surface}
              />
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cx(classes.root, flat && classes.flat)}
      style={{
        opacity: stale ? 0.6 : 1,
        // Without a trend line, a tall tile centers its figure instead of leaving a hole.
        justifyContent: points && sparkHeight >= 18 && width > 90 ? 'flex-start' : 'center',
      }}
      // A short tile has no room for what the change is against; the tooltip says it.
      title={title ?? ((deltaText && deltaContext) || undefined)}
    >
      <div className={classes.top}>
        {icon && basis >= 160 && (
          <span className={classes.icon} aria-hidden>
            {icon}
          </span>
        )}
        <div className={classes.figures}>
          <div className={classes.labelRow}>
            <span className={classes.label} title={label}>
              {label}
            </span>
            {delta}
          </div>
          {figure}
        </div>
      </div>
      {!compact && height >= 96 && ((deltaText && deltaContext) || targetText) ? (
        <span className={classes.context}>
          {[deltaText && deltaContext, targetText].filter(Boolean).join(' · ')}
        </span>
      ) : null}
      {points && sparkHeight >= 18 && width > 90 && (
        <div className={classes.spark}>
          <Sparkline
            values={points}
            width={Math.max(0, width - (flat ? 0 : 24))}
            height={sparkHeight}
            // The axis tone: a trend line is information and needs 3:1 (the "other" tone is
            // about 1.5:1 on white).
            color={chart.axis}
            accent={chart.accent}
            surface={chart.surface}
          />
        </div>
      )}
    </div>
  );
};

export default StatTile;
