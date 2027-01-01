import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Button, IconButton } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrongRounded';
import GpsFixedRoundedIcon from '@mui/icons-material/GpsFixedRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useLivePosition } from '../../common/fleet/usePrivacy';
import { devicesActions } from '../../store';
import { shortcutAllowed } from '../../common/util/keyboard';
import { useTranslation } from '../../common/components/LocalizationProvider';
import {
  getStatusCardRect,
  subscribeStatusCard,
  uncoveredOffset,
} from '../../common/components/statusCardArea';
import { map } from '../core/MapView';
import { usePrevious } from '../../reactHelper';
import { useAttributePreference } from '../../common/util/preferences';
import { toMapCoordinates } from '../core/mapUtil';
import { onPlaybackFrame, playedPosition } from '../core/livePlayback';
import { prefersReducedMotion } from '../core/movingIcon';

const useStyles = makeStyles()((theme) => ({
  pill: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    height: 40,
    paddingInlineStart: theme.spacing(1.5),
    paddingInlineEnd: theme.spacing(0.5),
    borderRadius: 999,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    boxShadow: theme.shadows[3],
    whiteSpace: 'nowrap',
    fontSize: '0.875rem',
    fontWeight: 600,
    maxWidth: 'calc(100vw - 32px)',
  },
  following: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  followIcon: {
    color: theme.palette.primary.main,
  },
  back: {
    borderRadius: 999,
    height: 32,
    paddingInline: theme.spacing(1),
    color: theme.palette.text.primary,
  },
}));

const PAN_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

// Selecting a vehicle (on the map or in the list) locks the camera onto it: the map slides under
// the vehicle so it stays at the same spot on screen, frame by frame, in step with the marker
// (both read the same playback, see livePlayback.js). Zooming and rotating keep the lock; dragging
// the map with one finger or the mouse, or panning it with the arrow keys, releases it; the "back
// to vehicle" button that then appears (or selecting the vehicle again) re-locks. Closing the
// vehicle card keeps the lock, and a "following …" pill says so. Its ✕, Esc (when no dialog or
// text field has the keyboard) or a click on an empty part of the map clears the selection.
// With the "map follows the selected vehicle" preference off, the map only centers once.
const MapSelectedDevice = () => {
  const t = useTranslation();
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const cardHidden = useSelector((state) => state.devices.cardHidden);
  const followReleaseTime = useSelector((state) => state.devices.followReleaseTime);
  const deviceName = useSelector((state) => state.devices.items[state.devices.selectedId]?.name);
  const currentTime = useSelector((state) => state.devices.selectTime);
  const currentId = useSelector((state) => state.devices.selectedId);
  const previousTime = usePrevious(currentTime);
  const previousId = usePrevious(currentId);

  const selectZoom = useAttributePreference('web.selectZoom', 10);
  const mapFollow = useAttributePreference('mapFollow', true);

  const position = useLivePosition(currentId);

  const followingRef = useRef(false);
  const positionRef = useRef(null); // the latest position, once the vehicle was centered
  const stopRef = useRef(null);
  // Vertical screen offset of the followed vehicle from the map's center: the middle of the part
  // of the map the vehicle card leaves uncovered, wherever the card sits (see statusCardArea).
  const offsetRef = useRef(0);
  const pointerDownRef = useRef(false);
  const [released, setReleased] = useState(false);
  const [following, setFollowing] = useState(false);

  // Put the followed vehicle back on its spot: easeTo for a soft settle after a gesture or the
  // initial fly-in, jumpTo for the per-frame glide.
  const centerOn = (coordinates, duration) => {
    const point = map.project(toMapCoordinates(coordinates.longitude, coordinates.latitude));
    const center = map.unproject([point.x, point.y - offsetRef.current]);
    if (duration) {
      map.easeTo({ center, duration });
    } else {
      map.jumpTo({ center });
    }
  };

  const shownCoordinates = (now) =>
    playedPosition(positionRef.current.deviceId, now) ?? positionRef.current;

  const stopLoop = () => {
    stopRef.current?.();
    stopRef.current = null;
  };

  // Per-frame follow while the vehicle moves. Frames where the map is already moving (the
  // fly-in, a pinch or wheel zoom in progress) or a finger or mouse button is down are skipped,
  // so the camera never fights or cancels a gesture.
  const startLoop = () => {
    stopRef.current ??= onPlaybackFrame((now) => {
      if (
        followingRef.current &&
        positionRef.current &&
        !map.isMoving() &&
        !pointerDownRef.current
      ) {
        centerOn(shownCoordinates(now));
      }
    });
  };

  const measureOffset = () => {
    const container = map.getContainer();
    const { top, bottom, left, right } = container.getBoundingClientRect();
    // What the phone's search covers at the top of the map (--map-top, see mapControls.css).
    const controls = container.querySelector('.maplibregl-ctrl-top-left');
    const inset = (controls && parseFloat(getComputedStyle(controls).top)) || 0;
    const visible = { top: top + inset, bottom, left, right };
    return uncoveredOffset(visible, getStatusCardRect()) + inset / 2;
  };

  // The card opened, closed, grew or was dragged: move the followed vehicle into the uncovered
  // part of the map.
  useEffect(() => {
    const update = () => {
      const next = measureOffset();
      if (Math.abs(next - offsetRef.current) < 1) {
        return;
      }
      offsetRef.current = next;
      if (
        followingRef.current &&
        positionRef.current &&
        !map.isMoving() &&
        !pointerDownRef.current
      ) {
        centerOn(shownCoordinates(), prefersReducedMotion() ? 0 : 300);
        startLoop();
      }
    };
    const unsubscribe = subscribeStatusCard(update);
    window.addEventListener('resize', update);
    return () => {
      unsubscribe();
      window.removeEventListener('resize', update);
    };
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, []);

  useEffect(() => {
    const onDragStart = (event) => {
      const touches = event.originalEvent?.touches;
      if (touches && touches.length > 1) {
        return; // two-finger pinch or rotate, not a pan away from the vehicle
      }
      if (followingRef.current && positionRef.current) {
        setReleased(true);
      }
      followingRef.current = false;
      setFollowing(false);
      stopLoop();
    };
    // Arrow keys pan the map (with Shift they rotate it): a pan is a move away from the vehicle.
    // Read from the key itself: during the fly-in the map is already moving and a keyboard pan
    // starts no new move.
    const onKeyDown = (event) => {
      if (PAN_KEYS.has(event.key) && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
        onDragStart({});
      }
    };
    // While a finger or the mouse button is down the user may be starting a drag: settling then
    // would cancel the gesture (camera moves stop map handlers), e.g. grabbing during the fly-in.
    const onPointerDown = () => {
      pointerDownRef.current = true;
    };
    const onPointerUp = () => {
      pointerDownRef.current = false;
    };
    const onMoveEnd = (event) => {
      // After a user zoom or rotate, or after the fly-in, settle back onto the vehicle.
      if (
        followingRef.current &&
        positionRef.current &&
        !pointerDownRef.current &&
        (event.originalEvent || event.followSettle)
      ) {
        centerOn(shownCoordinates(), prefersReducedMotion() ? 0 : 250);
        startLoop();
      }
    };
    const container = map.getContainer();
    container.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerUp, true);
    map.on('dragstart', onDragStart);
    // Capture phase: seen before the map's own keyboard handler moves the camera.
    container.addEventListener('keydown', onKeyDown, true);
    map.on('moveend', onMoveEnd);
    return () => {
      container.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerUp, true);
      map.off('dragstart', onDragStart);
      container.removeEventListener('keydown', onKeyDown, true);
      map.off('moveend', onMoveEnd);
      stopLoop();
    };
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!currentId) {
      followingRef.current = false;
      positionRef.current = null;
      stopLoop();
      setReleased(false);
      setFollowing(false);
      return;
    }
    if (!position) {
      return;
    }
    const selected = currentId !== previousId || currentTime !== previousTime;
    if (selected) {
      offsetRef.current = measureOffset();
      followingRef.current = mapFollow;
      setFollowing(mapFollow);
      setReleased(false);
      positionRef.current = position;
      stopLoop();
      const shown = shownCoordinates();
      map.easeTo(
        {
          center: toMapCoordinates(shown.longitude, shown.latitude),
          zoom: Math.max(map.getZoom(), selectZoom),
          offset: [0, offsetRef.current],
        },
        { followSettle: true },
      );
    } else if (positionRef.current && positionRef.current !== position) {
      positionRef.current = position;
      if (followingRef.current) {
        startLoop();
        // Not played back (reduced motion): the marker is already there, follow it at once.
        if (!playedPosition(currentId) && !map.isMoving() && !pointerDownRef.current) {
          centerOn(position);
        }
      }
    }
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [currentId, previousId, currentTime, previousTime, mapFollow, position, selectZoom]);

  // Released from outside (for example to show where an alert happened).
  useEffect(() => {
    if (followReleaseTime && followingRef.current && positionRef.current) {
      followingRef.current = false;
      setFollowing(false);
      setReleased(true);
      stopLoop();
    }
  }, [followReleaseTime]);

  useEffect(() => {
    if (!currentId) {
      return undefined;
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && shortcutAllowed(event)) {
        dispatch(devicesActions.selectId(null));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentId, dispatch]);

  const relock = () => {
    followingRef.current = true;
    setFollowing(true);
    setReleased(false);
    centerOn(shownCoordinates(), prefersReducedMotion() ? 0 : 400);
    startLoop();
  };

  // LIV-15: F follows the selected vehicle again (the physical key, so a Hebrew layout works).
  const relockRef = useRef(relock);
  relockRef.current = relock;
  useEffect(() => {
    if (!currentId) return undefined;
    const onKeyDown = (event) => {
      if (event.code === 'KeyF' && !event.shiftKey && shortcutAllowed(event)) {
        event.preventDefault();
        relockRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentId]);

  // While the card is open it shows the selection itself; the pill speaks up once it is closed,
  // or when the map was moved away from the vehicle.
  if (!currentId || !(released || (following && cardHidden))) {
    return null;
  }

  // Centered over the visible part of the map (the side panel pads one side of it). Physical
  // left on purpose: it is computed from the map's own padding and must not flip in RTL.
  const padding = map.getPadding();
  const style = {
    position: 'absolute',
    top: 'calc(var(--map-top, 0px) + 16px)',
    left: `calc(${padding.left}px + (100% - ${padding.left + padding.right}px) / 2)`,
    transform: 'translateX(-50%)',
    zIndex: 2,
  };

  return createPortal(
    <div style={style}>
      <div className={classes.pill} role="group" aria-label={deviceName}>
        {released ? (
          <Button className={classes.back} onClick={relock} startIcon={<CenterFocusStrongIcon />}>
            {t('mapBackToVehicle')}
          </Button>
        ) : (
          <span className={classes.following} role="status">
            <GpsFixedRoundedIcon fontSize="small" className={classes.followIcon} aria-hidden />
            {t('mapFollowing').replace('{0}', deviceName || '')}
          </span>
        )}
        <IconButton
          size="small"
          aria-label={t('mapStopFollowing')}
          onClick={() => dispatch(devicesActions.selectId(null))}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </div>
    </div>,
    map.getContainer(),
  );
};

export default MapSelectedDevice;
