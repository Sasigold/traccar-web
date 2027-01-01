import { Button, Typography } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { glass } from '../../common/theme/surfaces';
import { useTranslation } from '../../common/components/LocalizationProvider';

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'sticky',
    bottom: 0,
    zIndex: 2,
    marginTop: 'auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    padding: theme.spacing(1.5, 3),
    ...glass(theme, 0.9),
    border: 'none',
    borderTop: `1px solid ${theme.palette.surface.border}`,
    boxShadow: 'none',
    [theme.breakpoints.down('md')]: {
      padding: theme.spacing(1.25, 2),
    },
    '@media print': {
      display: 'none',
    },
  },
  extra: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
  },
  // On a phone the buttons share the row, one line each.
  button: {
    minWidth: 120,
    [theme.breakpoints.down('sm')]: {
      flex: '1 1 0',
      minWidth: 0,
      whiteSpace: 'nowrap',
    },
  },
  hint: {
    color: theme.palette.text.secondary,
    marginInlineEnd: 'auto',
    [theme.breakpoints.down('sm')]: {
      flexBasis: '100%',
    },
  },
}));

// Sticky action bar for forms: cancel on the side, primary save at inline-end. ADM-14: a new
// item can also be saved and kept open (onSaveAndContinue), and a disabled save says why
// (disabledHint).
const SaveBar = ({
  onCancel,
  onSave,
  onSaveAndContinue,
  saving = false,
  disabled = false,
  disabledHint,
  saveLabel,
  cancelLabel,
  saveColor = 'primary',
  children,
}) => {
  const { classes } = useStyles();
  const t = useTranslation();
  // Extra buttons that all render nothing (`{id && ...}` on a new item) are no extra.
  const extra = Array.isArray(children) ? children.some(Boolean) : Boolean(children);
  return (
    <div className={classes.root}>
      {extra && <div className={classes.extra}>{children}</div>}
      {disabled && disabledHint && !extra && (
        <Typography variant="body2" className={classes.hint} role="status">
          {disabledHint}
        </Typography>
      )}
      {onCancel && (
        <Button variant="outlined" color="inherit" className={classes.button} onClick={onCancel}>
          {cancelLabel || t('sharedCancel')}
        </Button>
      )}
      {onSaveAndContinue && (
        <Button
          variant="outlined"
          color="inherit"
          className={classes.button}
          onClick={onSaveAndContinue}
          disabled={disabled || saving}
        >
          {t('sharedSaveAndContinue')}
        </Button>
      )}
      {onSave && (
        <Button
          variant="contained"
          color={saveColor}
          className={classes.button}
          onClick={onSave}
          loading={saving}
          disabled={disabled}
        >
          {saveLabel || t('sharedSave')}
        </Button>
      )}
    </div>
  );
};

export default SaveBar;
