// @ts-nocheck -- ARC-11: not type-clean yet (the store and theme are untyped); remove this line when fixing the file.
import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import useMapLayer from '../core/useMapLayer';
import { useAttributePreference } from '../../common/util/preferences';
import { toMapCoordinates } from '../core/mapUtil';
import { casingLayer } from '../core/lineCasing';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useAsyncTask } from '../../reactHelper';
import { map } from '../core/MapView';
import { onPlaybackFrame, playedRoute } from '../core/livePlayback';
import { TRAIL_MINUTES, trailPoints } from './trail';

// LIV-12: where the selected vehicle was in the last ten minutes, as a short trail behind it,
// when live routes are off (the default). Loaded once on selection, then extended by its live
// positions.
const trailData = (points, deviceId, now) => {
  const route = playedRoute(points, deviceId, now);
  return {
    type: 'FeatureCollection',
    features:
      route.length > 1
        ? [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: route.map(([longitude, latitude]) =>
                  toMapCoordinates(longitude, latitude),
                ),
              },
              properties: {},
            },
          ]
        : [],
  };
};

const MapSelectedTrail = () => {
  const theme = useTheme();
  const liveRoutes = useAttributePreference('mapLiveRoutes', 'none');
  const selectedId = useSelector((state) => state.devices.selectedId);
  const live = useSelector((state) => (selectedId ? state.session.positions[selectedId] : null));
  const [history, setHistory] = useState([]);
  const [tick, setTick] = useState(0);
  const enabled = liveRoutes === 'none' && Boolean(selectedId);

  useAsyncTask(
    async ({ signal }) => {
      setHistory([]);
      if (!enabled) return;
      const to = new Date();
      const query = new URLSearchParams({
        deviceId: selectedId,
        from: new Date(to.getTime() - TRAIL_MINUTES * 60000).toISOString(),
        to: to.toISOString(),
      });
      const response = await fetchOrThrow(`api/positions?${query}`, { signal });
      setHistory(await response.json());
    },
    [enabled, selectedId],
  );

  // Live positions join the trail; old points fall off every minute.
  useEffect(() => {
    if (enabled && live) setHistory((current) => [...current, live]);
  }, [enabled, live]);
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), 60000);
    return () => clearInterval(timer);
  }, [enabled]);

  const points = useMemo(() => {
    void tick;
    return enabled ? trailPoints(history).map((it) => [it.longitude, it.latitude, it.fixTime]) : [];
  }, [enabled, history, tick]);

  const id = useMapLayer({
    layers: [
      casingLayer(theme),
      {
        type: 'line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': theme.palette.geometry.main,
          'line-width': 3,
          'line-opacity': 0.8,
        },
      },
    ],
    layersDeps: [theme.palette.mode],
  });

  // The trail ends at the vehicle as it is shown now, and grows with it.
  useEffect(() => {
    const update = (now) => map.getSource(id)?.setData(trailData(points, selectedId, now));
    update(performance.now());
    return points.length ? onPlaybackFrame(update) : undefined;
  }, [id, points, selectedId, theme.palette.mode]);

  return null;
};

export default MapSelectedTrail;
