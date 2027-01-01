import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch } from 'react-redux';
import MapView, { map } from '../map/core/MapView';
import MapSelectedDevice from '../map/main/MapSelectedDevice';
import MapAccuracy from '../map/main/MapAccuracy';
import MapGeofence from '../map/MapGeofence';
import MapCurrentLocation from '../map/MapCurrentLocation';
import PoiMap from '../map/main/PoiMap';
import MapPadding from '../map/MapPadding';
import { devicesActions } from '../store';
import MapDefaultCamera from '../map/main/MapDefaultCamera';
import MapLiveRoutes from '../map/main/MapLiveRoutes';
import MapPositionMarkers from '../map/MapPositionMarkers';
import MapOverlay from '../map/overlay/MapOverlay';
import MapGeocoder from '../map/control/MapGeocoder';
import MapScale from '../map/MapScale';
import MapRuler from '../map/control/MapRuler';
import MapFitFleet from '../map/control/MapFitFleet';
import MapFocusedEvent from '../map/main/MapFocusedEvent';
import MapContextMenu from '../map/main/MapContextMenu';
import GeofenceInside from '../map/main/GeofenceInside';
import MapAreaSelect from '../map/main/MapAreaSelect';
import MapSelectedTrail from '../map/main/MapSelectedTrail';
import MapHoverCard from './MapHoverCard';
import useFeatures from '../common/util/useFeatures';
import { useStableArray } from '../common/util/stableArray';
import RewindToggle from './RewindToggle';

// On a phone the search is over the top of the map and the list's sheet over its bottom.
const PHONE_PADDING = { top: 200, bottom: 110, left: 64, right: 64 };

const MainMap = ({ filteredPositions, selectedPosition }) => {
  const theme = useTheme();
  const dispatch = useDispatch();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const features = useFeatures();

  const [rulerActive, setRulerActive] = useState(false);
  // LIV-12: the vehicle under the mouse, for the hover card.
  const [hover, setHover] = useState(null);
  const onMarkerHover = useCallback(
    (properties, point) =>
      setHover(properties ? { deviceId: properties.deviceId, ...point } : null),
    [],
  );
  // LIV-26: the fleet at a past moment, or null for live.
  const [rewound, setRewound] = useState(null);
  const [geofenceTarget, setGeofenceTarget] = useState(null);

  const deviceIds = useStableArray(
    useMemo(() => filteredPositions.map((position) => position.deviceId), [filteredPositions]),
  );

  const onMarkerClick = useCallback(
    (_, deviceId) => {
      dispatch(devicesActions.selectId(deviceId));
    },
    [dispatch],
  );

  // A click on an empty part of the map (not a marker, cluster or the ruler) clears the
  // selection. It waits for a possible second click: a double click zooms and keeps it.
  const clickTimerRef = useRef(null);
  const onMapClick = useCallback(() => {
    if (rulerActive) {
      return;
    }
    clearTimeout(clickTimerRef.current);
    clickTimerRef.current = setTimeout(() => dispatch(devicesActions.selectId(null)), 300);
  }, [dispatch, rulerActive]);

  // The hover card stays where the marker was; it goes when the map moves.
  useEffect(() => {
    const hide = () => setHover(null);
    map.on('movestart', hide);
    return () => map.off('movestart', hide);
  }, []);

  useEffect(() => {
    const onDoubleClick = () => clearTimeout(clickTimerRef.current);
    map.on('dblclick', onDoubleClick);
    return () => {
      map.off('dblclick', onDoubleClick);
      clearTimeout(clickTimerRef.current);
    };
  }, []);

  return (
    <>
      <MapView>
        <MapOverlay />
        <MapGeofence onGeofenceClick={setGeofenceTarget} />
        {/* LIV-12: the accuracy circle only for the selected vehicle. */}
        <MapAccuracy positions={selectedPosition ? [selectedPosition] : []} />
        {!rewound && <MapLiveRoutes deviceIds={deviceIds} />}
        {!rewound && <MapSelectedTrail />}
        <PoiMap />
        <MapPositionMarkers
          positions={rewound || filteredPositions}
          onMarkerClick={onMarkerClick}
          onMapClick={onMapClick}
          onMarkerHover={desktop ? onMarkerHover : undefined}
          selectedPosition={selectedPosition}
          showStatus
          // A past moment is shown as it was, at once.
          smooth={!rewound}
          selectionRing
          disabled={rulerActive}
        />
        <MapDefaultCamera
          filteredPositions={filteredPositions}
          padding={desktop ? undefined : PHONE_PADDING}
        />
        <MapSelectedDevice />
        <MapFocusedEvent />
        <MapRuler positions={filteredPositions} onActiveChange={setRulerActive} />
        <MapFitFleet
          positions={rewound || filteredPositions}
          padding={desktop ? undefined : PHONE_PADDING}
        />
        <MapAreaSelect positions={rewound || filteredPositions} />
      </MapView>
      <MapScale />
      <MapCurrentLocation />
      <MapGeocoder />
      <MapContextMenu />
      <GeofenceInside target={geofenceTarget} onClose={() => setGeofenceTarget(null)} />
      <MapHoverCard hover={hover} />
      <RewindToggle
        deviceIds={deviceIds}
        onRewind={(positions) => setRewound(positions)}
        startPadding={
          desktop && !features.disableDeviceList
            ? theme.dimensions.devicePanelWidth + theme.dimensions.panelGap
            : 0
        }
      />
      {desktop && !features.disableDeviceList && (
        <MapPadding start={theme.dimensions.devicePanelWidth + theme.dimensions.panelGap} />
      )}
    </>
  );
};

export default MainMap;
