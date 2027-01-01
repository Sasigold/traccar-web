// @ts-nocheck -- ARC-11: not type-clean yet; remove this line when fixing the file.
import { makeStyles } from 'tss-react/mui';

const SIDE_BY_SIDE = '@media screen and (min-width: 1700px)';

export default makeStyles()((theme) => ({
  container: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    // On a wide screen the map stands beside the results, so both stay in view.
    [SIDE_BY_SIDE]: {
      flexDirection: 'row',
      '& > .report-resize': {
        display: 'none',
      },
    },
  },
  containerMap: {
    // REP-11: the map opens smoothly instead of jumping in.
    animation: `vf-report-map-in 220ms ${theme.tokens.motion.easing.standard}`,
    '@media (prefers-reduced-motion: reduce)': {
      animation: 'none',
    },
    '@keyframes vf-report-map-in': {
      from: { opacity: 0, transform: 'translateY(-8px)' },
      to: { opacity: 1, transform: 'none' },
    },
    flexBasis: 'var(--report-map-height, 40%)',
    flexShrink: 0,
    margin: theme.spacing(0.5, 3, 0),
    borderRadius: theme.tokens.radius.lg,
    overflow: 'hidden',
    border: `1px solid ${theme.palette.surface.border}`,
    position: 'relative',
    [SIDE_BY_SIDE]: {
      order: 1,
      flexBasis: '40%',
      margin: theme.spacing(0.5, 3, 3, 0),
    },
    [theme.breakpoints.down('md')]: {
      margin: 0,
      borderRadius: 0,
      borderInline: 'none',
    },
    '@media print': {
      display: 'none',
    },
  },
  containerMain: {
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    // On phones and tablets the whole column scrolls (filter, totals, results) instead of
    // squeezing the results into whatever height is left under the filter.
    [theme.breakpoints.down('md')]: {
      '& > *': {
        flex: '0 0 auto !important',
      },
    },
  },
  // REP-11: the row shown on the map: an ice row with a 3px bar at the start.
  selectedRow: {
    backgroundColor: `${theme.palette.surface.tint} !important`,
    '& > td:first-of-type': {
      boxShadow: 'none',
      borderInlineStart: `3px solid ${theme.palette.primary.main}`,
    },
  },
  // OPS-04: the note above a fleet report's table.
  recommendation: {
    margin: theme.spacing(0, 3, 2),
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(0, 2, 2),
    },
  },
  // REP-09: the change from the previous period, under the value (text only).
  delta: {
    display: 'block',
    fontSize: '0.75rem',
    color: theme.palette.text.secondary,
  },
  // REP-10: results made for another filter are dimmed until updated.
  staleBar: {
    flexBasis: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1, 2),
    borderRadius: theme.tokens.radius.sm,
    backgroundColor: theme.palette.surface.tint,
    color: theme.palette.text.primary,
    '& .MuiButton-root': {
      whiteSpace: 'nowrap',
      flexShrink: 0,
    },
  },
  header: {
    '& ~ *': {
      transition: 'opacity 160ms ease',
    },
    '&[data-stale="true"] ~ *': {
      opacity: 0.55,
    },
    position: 'sticky',
    top: 0,
    left: 0,
    zIndex: 2,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    backgroundColor: theme.palette.background.default,
    // On phones and tablets the filter is tall; it scrolls away so the results get the screen.
    [theme.breakpoints.down('md')]: {
      position: 'static',
    },
    '@media print': {
      position: 'static',
    },
  },
  columnAction: {
    width: '1%',
    paddingInlineStart: theme.spacing(1),
    '@media print': {
      display: 'none',
    },
  },
  columnActionContainer: {
    display: 'flex',
  },
  filter: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: theme.spacing(1.5),
    margin: theme.spacing(0.5, 3, 1.5),
    padding: theme.spacing(2, 2, 0),
    borderRadius: theme.tokens.radius.lg,
    border: `1px solid ${theme.palette.surface.border}`,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(1.5, 2),
    },
    // On paper the filter is its print header, folded or not.
    [theme.breakpoints.down('sm').replace('@media', '@media screen and')]: {
      '&[data-folded="true"]': {
        padding: 0,
        gap: 0,
        '& > *': { display: 'none' },
        '& > button': { display: 'flex' },
        '& > [role="status"]': { display: 'flex', margin: theme.spacing(0, 1.5, 1.5) },
      },
    },
    // REP-16: on paper only the print header of the filter remains.
    '@media print': {
      display: 'block !important',
      margin: 0,
      padding: 0,
      border: 'none',
      boxShadow: 'none',
      '& > *:not(.vf-print-header)': {
        display: 'none !important',
      },
    },
  },
  filterItem: {
    minWidth: 0,
    flex: '1 1 150px',
    maxWidth: 260,
    [theme.breakpoints.down('md')]: {
      flexBasis: 'calc(50% - 6px)',
      maxWidth: 'none !important',
    },
    [theme.breakpoints.down('sm')]: {
      flexBasis: 'calc(50% - 6px)',
      '&.wide': { flexBasis: '100% !important' },
    },
  },
  // The main action closes the row of fields, as wide as its words.
  filterRun: {
    flex: '0 0 auto',
    '& .MuiButton-root': { minWidth: 104 },
    '& .MuiButtonGroup-root .MuiButton-root:last-of-type': { minWidth: 44 },
    [theme.breakpoints.down('md')]: {
      flex: '1 1 100%',
    },
  },
  filterFoot: {
    // Edge to edge of the card.
    flex: `0 0 calc(100% + ${theme.spacing(4)})`,
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    minHeight: 48,
    marginInline: theme.spacing(-2),
    padding: theme.spacing(0.75, 1, 0.75, 2),
    borderTop: `1px solid ${theme.palette.surface.border}`,
    '& .MuiButton-root': {
      flexShrink: 0,
      paddingInline: theme.spacing(1.25),
    },
    [theme.breakpoints.down('md')]: {
      flexWrap: 'wrap',
      padding: theme.spacing(1),
    },
  },
  filterOptions: {
    flexShrink: 0,
    '&:empty': { display: 'none' },
    [theme.breakpoints.down('md')]: {
      flexBasis: '100%',
      paddingInline: theme.spacing(0.5),
    },
  },
  // Phones only: the whole filter as one line, pressed to change it.
  filterSummary: {
    display: 'none',
    justifyContent: 'space-between',
    minHeight: 48,
    fontWeight: 600,
    textAlign: 'start',
    '& > span:first-of-type': {
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
  },
  filterIntro: {
    flex: '1 1 0',
    minWidth: 0,
    [theme.breakpoints.down('md')]: {
      flexBasis: '100%',
      paddingInline: theme.spacing(1),
    },
  },
  filterButtons: {
    display: 'flex',
    gap: theme.spacing(1),
    flex: `1 1 ${theme.dimensions.filterFormWidth}`,
  },
  filterButton: {
    flexGrow: 1,
  },
  // REP-15: the charts of the chart report, one per value, sharing the time axis.
  chartStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    margin: theme.spacing(0, 3, 3),
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(0, 1, 2),
    },
  },
  chartPanel: {
    padding: theme.spacing(1.5, 1, 1),
    borderRadius: theme.tokens.radius.lg,
    border: `1px solid ${theme.palette.surface.border}`,
    backgroundColor: theme.palette.background.paper,
  },
  chartTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    paddingInline: theme.spacing(1.5),
  },
  chartSwatch: {
    width: 12,
    height: 3,
    borderRadius: 2,
  },
  chartBody: {
    height: 200,
  },
  // REP-14: the summary's distance per day, above the table.
  dailyChart: {
    margin: theme.spacing(0, 3, 2),
    padding: theme.spacing(1.5, 1, 1),
    borderRadius: theme.tokens.radius.lg,
    border: `1px solid ${theme.palette.surface.border}`,
    backgroundColor: theme.palette.background.paper,
    '& figcaption': {
      ...theme.typography.subtitle2,
      paddingInline: theme.spacing(1.5),
      marginBottom: theme.spacing(0.5),
    },
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(0, 1, 2),
    },
    '@media print': {
      breakInside: 'avoid',
    },
  },
  chartLoading: {
    display: 'flex',
    justifyContent: 'center',
    padding: theme.spacing(6),
  },
  chart: {
    flexGrow: 1,
    overflow: 'hidden',
    margin: theme.spacing(0, 3, 3),
    padding: theme.spacing(2, 1, 1),
    borderRadius: theme.tokens.radius.lg,
    border: `1px solid ${theme.palette.surface.border}`,
    backgroundColor: theme.palette.background.paper,
    [theme.breakpoints.down('md')]: {
      margin: theme.spacing(0, 1, 2),
    },
  },
  actionCellPadding: {
    '&.MuiTableCell-body': {
      paddingTop: 0,
      paddingBottom: 0,
    },
    '@media print': {
      display: 'none',
    },
  },
}));
