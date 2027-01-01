import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { ButtonBase, Chip, Link, Paper, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import { useTranslation } from '../../common/components/LocalizationProvider';
import EmptyState from '../../common/components/table/EmptyState';
import { formatDays } from '../../common/util/plural';
import useExpiries from '../useExpiries';

const useStyles = makeStyles()((theme) => ({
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
}));

// What runs out: the expired first, then the nearest dates.
const ExpiryAttention = ({ limit = 5, title }) => {
  const { classes } = useStyles();
  const t = useTranslation();
  const { rows, counts } = useExpiries();
  const attention = useMemo(
    () =>
      rows
        .filter((row) => row.status === 'expired' || row.status === 'expiring')
        .sort((a, b) => a.days - b.days)
        .slice(0, limit),
    [rows, limit],
  );

  return (
    <Paper elevation={0} component="section" className={classes.attention}>
      <div className={classes.attentionHead}>
        <Typography variant="subtitle1" component="h2">
          {title || t('todayAttention')}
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
  );
};

export default ExpiryAttention;
