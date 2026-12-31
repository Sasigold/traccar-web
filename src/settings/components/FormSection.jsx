import { useId, useState } from 'react';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Paper, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';

// A dropdown field (MUI Select or TextField select) inside a section.
const selectRow = '.MuiFormControl-root:has(> .MuiInputBase-root .MuiSelect-select)';

const useStyles = makeStyles()((theme, { tone }) => {
  const accent = tone === 'danger' ? theme.palette.error.main : theme.palette.primary.main;
  return {
    // Direction A card: a titled header split from the body by a hairline.
    root: {
      borderRadius: theme.tokens.radius.md,
      display: 'flex',
      flexDirection: 'column',
      containerType: 'inline-size',
      ...(tone === 'danger' && {
        borderColor: alpha(theme.palette.error.main, 0.35),
      }),
    },
    // With room for it, a section reads across: what it is about at the start, its fields beside.
    split: {
      '@container (min-width: 820px)': {
        display: 'grid',
        gridTemplateColumns: 'minmax(220px, 280px) minmax(0, 1fr)',
        alignItems: 'start',
        '& > :first-of-type': {
          borderBottom: 0,
          alignItems: 'flex-start',
          padding: theme.spacing(3, 3, 3),
        },
        '& > :last-of-type': {
          minHeight: '100%',
          padding: theme.spacing(3),
          borderInlineStart: `1px solid ${theme.palette.surface.border}`,
        },
      },
    },
    header: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: theme.spacing(1.5),
      padding: theme.spacing(1.75, 2.5),
      borderBottom: `1px solid ${theme.palette.surface.border}`,
      [theme.breakpoints.down('sm')]: {
        padding: theme.spacing(1.5, 2),
      },
    },
    icon: {
      width: 34,
      height: 34,
      flexShrink: 0,
      borderRadius: theme.tokens.radius.sm,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tone === 'danger' ? alpha(accent, 0.1) : theme.palette.surface.tint,
      color: accent,
      '& svg': {
        fontSize: 20,
      },
    },
    titles: {
      flex: 1,
      minWidth: 0,
      // On phones a header action (e.g. "Add") wraps under the title instead of squeezing it.
      [theme.breakpoints.down('sm')]: {
        flexBasis: 'calc(100% - 48px)',
      },
    },
    title: {
      fontWeight: 600,
      color: tone === 'danger' ? theme.palette.error.main : theme.palette.text.primary,
    },
    body: {
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing(2),
      padding: theme.spacing(2.25, 2.5, 2.5),
      [theme.breakpoints.down('sm')]: {
        padding: theme.spacing(2),
      },
      // Direction A on phones: a dropdown reads as one setting row, the name on one side
      // and the current value with its arrow on the other.
      [theme.breakpoints.down('md')]: {
        [`& ${selectRow}`]: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: theme.spacing(1.5),
          minHeight: 48,
          '& > .MuiInputLabel-root': {
            position: 'static',
            transform: 'none',
            flex: '1 1 0',
            minWidth: 0,
            maxWidth: 'none',
            whiteSpace: 'normal',
            fontSize: '0.9375rem',
            fontWeight: 500,
            color: theme.palette.text.primary,
          },
          '& > .MuiInputBase-root': {
            flex: '0 1 auto',
            maxWidth: '58%',
            borderRadius: theme.tokens.radius.sm,
            backgroundColor: 'transparent',
            '& fieldset': {
              border: 0,
            },
            '& .MuiSelect-select': {
              paddingBlock: theme.spacing(1),
              paddingInlineStart: theme.spacing(1),
              textAlign: 'end',
              color: theme.palette.text.secondary,
              fontSize: '0.875rem',
            },
            '&.Mui-focused': {
              backgroundColor: theme.palette.surface.tint,
            },
          },
          '& > .MuiFormHelperText-root': {
            flexBasis: '100%',
            marginInline: 0,
            marginTop: 0,
          },
        },
        [`& ${selectRow} + ${selectRow}`]: {
          borderTop: `1px solid ${theme.palette.surface.border}`,
          paddingTop: theme.spacing(1),
        },
      },
    },
  };
});

// A titled card that groups related form fields. ADM-16: `collapsible` folds it shut under its
// title (advanced settings most people never need); it opens when the title is pressed.
const FormSection = ({
  id,
  title,
  description,
  icon,
  actions,
  tone = 'default',
  collapsible = false,
  defaultOpen = false,
  // Wide contents (a table, a gallery) keep the title above them.
  wide = false,
  children,
}) => {
  const { classes, cx } = useStyles({ tone });
  const bodyId = useId();
  const [open, setOpen] = useState(!collapsible || defaultOpen);
  return (
    <Paper id={id} elevation={0} className={classes.root} component="section">
      <div className={cx(title && !collapsible && !wide && classes.split)}>
        {(title || actions) && (
          <div
            className={classes.header}
            {...(collapsible
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-expanded': open,
                  'aria-controls': bodyId,
                  onClick: () => setOpen(!open),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setOpen(!open);
                    }
                  },
                  style: { cursor: 'pointer' },
                }
              : {})}
          >
            {icon && <span className={classes.icon}>{icon}</span>}
            <div className={classes.titles}>
              {title && (
                <Typography variant="subtitle1" className={classes.title}>
                  {title}
                </Typography>
              )}
              {description && (
                <Typography variant="body2" color="textSecondary">
                  {description}
                </Typography>
              )}
            </div>
            {actions}
            {collapsible && (
              <ExpandMoreRoundedIcon
                color="action"
                style={{
                  transform: open ? 'rotate(180deg)' : undefined,
                  transition: 'transform 0.2s',
                }}
              />
            )}
          </div>
        )}
        <div
          id={bodyId}
          className={classes.body}
          hidden={!open}
          style={open ? undefined : { display: 'none' }}
        >
          {children}
        </div>
      </div>
    </Paper>
  );
};

export default FormSection;
