import { useCallback, useEffect, useMemo, useRef } from 'react';
import MapView, { map } from '../../map/core/MapView';
import { toMapCoordinates } from '../../map/core/mapUtil';
import MapPositionMarkers from '../../map/MapPositionMarkers';

const ZOOM = 14;

// Where the vehicle is now, on its own page. The map opens on the vehicle and moves only when
// the vehicle drives out of view; following it closely is what the main map is for.
const VehicleMap = ({ position, onOpen }) => {
  const placedRef = useRef(false);
  const positions = useMemo(() => [position], [position]);
  const open = useCallback(() => onOpen(), [onOpen]);

  useEffect(() => {
    const center = toMapCoordinates(position.longitude, position.latitude);
    if (!placedRef.current) {
      placedRef.current = true;
      map.jumpTo({ center, zoom: ZOOM });
    } else if (!map.getBounds().contains(center)) {
      map.jumpTo({ center });
    }
  }, [position]);

  return (
    <MapView>
      <MapPositionMarkers positions={positions} onMarkerClick={open} showStatus smooth />
    </MapView>
  );
};

export default VehicleMap;
