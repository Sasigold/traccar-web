import { useEffect, useRef } from 'react';
import { Table, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';

const useStyles = makeStyles()((theme) => ({
  // Phone layout: every row becomes a card, its cells a two-column grid of label over value.
  // Labels come from the header cells (copied into data-label by the effect below).
  stacked: {
    minWidth: '0 !important',
    '&, & > tbody, & > tfoot': {
      display: 'block',
      width: '100%',
    },
    '& > thead': {
      display: 'none',
    },
    '& > tbody, & > tfoot': {
      padding: theme.spacing(1, 1.5),
    },
    '& > tbody > tr, & > tfoot > tr': {
      position: 'relative',
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: theme.spacing(1.25, 2),
      marginBottom: theme.spacing(1),
      padding: theme.spacing(1.5, 1.75),
      borderRadius: theme.tokens.radius.md,
      border: `1px solid ${theme.palette.surface.border}`,
      backgroundColor: theme.palette.background.paper,
    },
    '& > tbody > tr > td, & > tfoot > tr > td, & > tfoot > tr > th': {
      display: 'flex',
      flexDirection: 'column !important',
      alignItems: 'flex-start',
      justifyContent: 'flex-start',
      gap: 2,
      width: 'auto !important',
      minWidth: 0,
      border: 'none',
      padding: '0 !important',
      textAlign: 'start !important',
      overflowWrap: 'anywhere',
      whiteSpace: 'normal',
    },
    '& > tbody > tr > td[data-label]::before, & > tfoot > tr > td[data-label]::before': {
      content: 'attr(data-label)',
      flexShrink: 0,
      fontSize: '0.75rem',
      fontWeight: 500,
      color: theme.palette.text.secondary,
    },
    // The first labelled cell is the card title (usually the name), shown without its label.
    '& > tbody > tr > td[data-first], & > tfoot > tr > td[data-first]': {
      gridColumn: '1 / -1',
      fontWeight: 600,
      fontSize: '0.9375rem',
      '&::before': {
        display: 'none',
      },
    },
    '& > tbody > tr[data-actions] > td[data-first]': {
      paddingInlineEnd: `${theme.spacing(5)} !important`,
    },
    // The row's checkbox stands before its name.
    '& > tbody > tr[data-select] > td[data-first]': {
      paddingInlineStart: `${theme.spacing(4.5)} !important`,
      minHeight: 28,
      justifyContent: 'center',
    },
    '& > tbody > tr > td[data-select]': {
      position: 'absolute',
      insetBlockStart: theme.spacing(0.75),
      insetInlineStart: theme.spacing(0.5),
    },
    // Row actions (a cell of icon buttons without a header) float in the card's top corner.
    '& > tbody > tr > td[data-actions]': {
      position: 'absolute',
      insetBlockStart: theme.spacing(0.75),
      insetInlineEnd: 0,
      minHeight: 0,
      paddingInline: `${theme.spacing(0.5)} !important`,
      flexDirection: 'row !important',
    },
    // Actions revealed on hover in the grid stay visible on cards.
    '& > tbody > tr > td[data-actions] > *': {
      opacity: 1,
    },
    // Cells without a header (row actions, checkboxes) sit at the end of the card.
    '& > tbody > tr > td:not([data-label], [data-actions], [data-select])': {
      gridColumn: '1 / -1',
      alignItems: 'stretch',
    },
    '& > tbody > tr > td[data-empty], & > tfoot > tr > td[data-empty], & > tfoot > tr > td:empty': {
      display: 'none',
    },
    // The totals are one tinted card that scrolls with the rest, not cells held at the bottom.
    '& > tfoot > tr': {
      backgroundColor: theme.palette.surface.tint,
    },
    '& > tfoot > tr > td': {
      position: 'static !important',
      backgroundColor: 'transparent !important',
    },
  },
}));

const headerLabels = (table) => {
  const row = table.tHead?.rows[table.tHead.rows.length - 1];
  const labels = [];
  if (row) {
    Array.from(row.cells).forEach((cell) => {
      const text = cell.textContent.trim();
      for (let i = 0; i < (cell.colSpan || 1); i += 1) {
        labels.push(text);
      }
    });
  }
  return labels;
};

const setAttr = (element, name, value) => {
  if (value == null) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
};

const labelCells = (table) => {
  const labels = headerLabels(table);
  const sections = [...table.tBodies, ...(table.tFoot ? [table.tFoot] : [])];
  sections.forEach((section) => {
    Array.from(section.rows).forEach((row) => {
      let column = 0;
      let first = true;
      const cells = Array.from(row.cells);
      // Icon buttons stand in the corner; buttons with words get a line of their own.
      const isActions = (cell, label) =>
        cells.length > 1 &&
        !label &&
        (cell?.colSpan || 1) === 1 &&
        !cell.textContent.trim() &&
        Boolean(cell.querySelector('button, a'));
      const last = cells[cells.length - 1];
      const actionCell =
        (isActions(last, labels[labels.length - 1]) && last) ||
        (isActions(cells[0], labels[0]) && cells[0]) ||
        null;
      setAttr(row, 'data-actions', actionCell ? '' : null);
      const select =
        cells.length > 1 && !labels[0] && Boolean(cells[0].querySelector('input[type="checkbox"]'));
      setAttr(row, 'data-select', select ? '' : null);
      cells.forEach((cell) => {
        setAttr(cell, 'data-select', select && cell === cells[0] ? '' : null);
        const span = cell.colSpan || 1;
        const label = span === 1 ? labels[column] : null;
        setAttr(cell, 'data-label', label || null);
        const isFirst = Boolean(label) && first;
        setAttr(cell, 'data-first', isFirst ? '' : null);
        if (label) first = false;
        const empty =
          Boolean(label) &&
          !cell.textContent.trim() &&
          !cell.querySelector('svg, img, input, button, .MuiSkeleton-root');
        setAttr(cell, 'data-empty', empty ? '' : null);
        setAttr(cell, 'data-actions', cell === actionCell ? '' : null);
        column += span;
      });
    });
  });
};

// Drop-in replacement for MUI <Table>. On phones and tablets the table is shown as a list of
// cards (one per row) instead of a wide table that needs horizontal scrolling.
// Pass responsive={false} for tables that must stay a grid.
const ResponsiveTable = ({ responsive = true, className, style, ref: externalRef, ...props }) => {
  const { classes, cx } = useStyles();
  const theme = useTheme();
  // Same breakpoint where the app switches to its mobile navigation (phones and tablets).
  // Cards on narrow screens only: a printed page always gets the table (REP-16).
  const compact = useMediaQuery(
    theme.breakpoints.down('md').replace('@media', '@media screen and'),
  );
  const stacked = responsive && compact;
  const ref = useRef(null);

  useEffect(() => {
    const table = ref.current;
    if (!stacked || !table) return undefined;
    labelCells(table);
    let frame;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => labelCells(table));
    });
    // PRF-08: rows and cells coming and going, not every change of text (live tables change
    // text all the time; a cell that gets its first text gets a new text node, a child).
    observer.observe(table, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [stacked]);

  const setRef = (node) => {
    ref.current = node;
    if (typeof externalRef === 'function') externalRef(node);
    else if (externalRef) externalRef.current = node;
  };

  return (
    <Table
      ref={setRef}
      className={cx(className, stacked && classes.stacked)}
      style={stacked ? undefined : style}
      {...props}
      stickyHeader={stacked ? false : props.stickyHeader}
    />
  );
};

export default ResponsiveTable;
