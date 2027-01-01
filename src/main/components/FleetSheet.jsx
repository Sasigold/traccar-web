import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { ButtonBase } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { activityGroup, activityOf } from '../../common/util/activity';
import useMinuteNow from '../../common/util/useMinuteNow';

export const PEEK_HEIGHT = 60;
const FLICK = 0.4; // px per ms

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    pointerEvents: 'auto',
    backgroundColor: theme.palette.background.paper,
    borderRadius: `${theme.tokens.radius.xl}px ${theme.tokens.radius.xl}px 0 0`,
    boxShadow: theme.shadows[3],
    transition: `transform ${theme.tokens.motion.duration.slow}ms ${theme.tokens.motion.easing.emphasized}`,
    '@media (prefers-reduced-motion: reduce)': {
      transition: 'none',
    },
  },
  // Open, the sheet is one surface with the search above it.
  open: {
    borderRadius: 0,
    boxShadow: 'none',
  },
  handle: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    width: '100%',
    height: PEEK_HEIGHT,
    paddingTop: 8,
    gap: 8,
    touchAction: 'none',
    fontFamily: 'inherit',
    fontSize: '0.9375rem',
    fontWeight: 600,
    color: theme.palette.text.primary,
    borderRadius: 'inherit',
    '&::before': {
      content: '""',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.palette.surface.borderStrong,
    },
  },
  handleOpen: {
    height: 24,
  },
  body: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
}));

// MOB-01: on a phone the vehicle list is a sheet over the live map. Closed, it shows how many
// vehicles there are and how many are moving; it follows the finger and opens up to the search.
// A tap on the handle does the same, for the keyboard and screen readers.
const FleetSheet = ({ open, onOpenChange, hidden, children }) => {
  const { classes, cx } = useStyles();
  const t = useTranslation();
  const rootRef = useRef(null);
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const now = useMinuteNow();
  const summary = useMemo(() => {
    const items = Object.values(devices);
    const moving = items.filter(
      (device) => activityGroup(activityOf(device, positions[device.id], now)) === 'moving',
    ).length;
    return t('mapFleetSheet').replace('{0}', items.length).replace('{1}', moving);
  }, [devices, positions, now, t]);

  const range = () => rootRef.current.offsetHeight - PEEK_HEIGHT;
  const offsetOf = (drag, event) =>
    Math.min(Math.max((open ? 0 : range()) + event.clientY - drag.startY, 0), range());

  const onPointerDown = (event) => {
    if (event.button > 0) return;
    dragRef.current = {
      id: event.pointerId,
      startY: event.clientY,
      startTime: event.timeStamp,
      moved: false,
    };
    // Captured from the start: a fast mouse leaves the handle before the first move.
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.abs(event.clientY - drag.startY) < 6) return;
      drag.moved = true;
      setDragging(true);
    }
    rootRef.current.style.transition = 'none';
    rootRef.current.style.transform = `translateY(${offsetOf(drag, event)}px)`;
  };
  const onPointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag?.moved) {
      dragRef.current = null;
      return;
    }
    const moved = event.clientY - drag.startY;
    const speed = moved / Math.max(1, event.timeStamp - drag.startTime);
    const next =
      event.type !== 'pointercancel' && Math.abs(speed) > FLICK
        ? speed < 0
        : offsetOf(drag, event) < range() / 2;
    rootRef.current.style.transition = '';
    rootRef.current.style.transform = rest(next);
    setDragging(false);
    onOpenChange(next);
    // The click that ends the drag is not a tap.
    setTimeout(() => {
      dragRef.current = null;
    }, 0);
  };
  const rest = (value) => {
    if (hidden) return 'translateY(100%)';
    return value ? 'none' : `translateY(calc(100% - ${PEEK_HEIGHT}px))`;
  };

  const shown = open || dragging;
  return (
    <div
      ref={rootRef}
      className={cx(classes.root, open && classes.open)}
      style={{ transform: rest(open) }}
      data-fleet-sheet={open ? 'open' : 'peek'}
      inert={hidden}
    >
      <ButtonBase
        className={cx(classes.handle, open && classes.handleOpen)}
        aria-expanded={open}
        aria-label={open ? t('sheetCollapse') : undefined}
        onClick={() => {
          if (!dragRef.current?.moved) onOpenChange(!open);
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {!open && summary}
      </ButtonBase>
      <div
        className={classes.body}
        style={{ visibility: shown ? 'visible' : 'hidden' }}
        inert={!open}
      >
        {children}
      </div>
    </div>
  );
};

export default FleetSheet;
