import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, IconButton, InputAdornment, TextField, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { useTranslation } from '../LocalizationProvider';
import { useRestriction } from '../../util/permissions';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1.5, 2),
    borderBottom: `1px solid ${theme.palette.surface.border}`,
    '@media print': {
      display: 'none',
    },
  },
  search: {
    width: 280,
    maxWidth: '100%',
    [theme.breakpoints.down('sm')]: {
      flex: '1 1 0',
      minWidth: 160,
      width: 'auto',
    },
  },
  // The number of rows, quiet beside the search.
  count: {
    fontSize: '0.8125rem',
    fontVariantNumeric: 'tabular-nums',
    color: theme.palette.text.secondary,
  },
  filters: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing(0.75),
    minWidth: 0,
    // On a phone the filters are one line that scrolls sideways.
    [theme.breakpoints.down('md')]: {
      flex: '1 1 100%',
      order: 3,
      flexWrap: 'nowrap',
      overflowX: 'auto',
      scrollbarWidth: 'none',
      paddingBlock: 6,
      marginBlock: -6,
      '& > *': { flexShrink: 0 },
      '&::-webkit-scrollbar': { display: 'none' },
    },
  },
  spacer: {
    flex: 1,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
  },
}));

// Toolbar row for data tables: debounced search, count, filters, export and add.
const TableToolbar = ({
  search,
  count,
  filters,
  actions,
  addPath,
  addLabel,
  addDisabled = false,
  exportHandler,
}) => {
  const { classes } = useStyles();
  const theme = useTheme();
  const navigate = useNavigate();
  const t = useTranslation();

  const readonly = useRestriction('readonly');
  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const [input, setInput] = useState(search?.value ?? '');
  const timerRef = useRef();
  const onChange = search?.onChange;

  useEffect(() => {
    if (!onChange) return undefined;
    timerRef.current = setTimeout(() => onChange(input), 500);
    return () => clearTimeout(timerRef.current);
  }, [input, onChange]);

  const hasFilters = Array.isArray(filters) ? filters.some(Boolean) : Boolean(filters);

  return (
    <div className={classes.root}>
      {search && (
        <TextField
          className={classes.search}
          size="small"
          placeholder={search.placeholder || t('sharedSearch')}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
      )}
      {count != null && <span className={classes.count}>{count}</span>}
      {hasFilters && <div className={classes.filters}>{filters}</div>}
      {desktop && <div className={classes.spacer} />}
      <div className={classes.actions}>
        {exportHandler && !desktop && (
          <IconButton onClick={exportHandler} aria-label={t('reportExport')}>
            <DownloadRoundedIcon />
          </IconButton>
        )}
        {exportHandler && desktop && (
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={<DownloadRoundedIcon />}
            onClick={exportHandler}
          >
            {t('reportExport')}
          </Button>
        )}
        {actions}
        {addPath && desktop && !readonly && !addDisabled && (
          <Button
            variant="contained"
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => navigate(addPath)}
          >
            {addLabel || t('sharedAdd')}
          </Button>
        )}
      </div>
    </div>
  );
};

export default TableToolbar;
