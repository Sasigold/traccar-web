// @ts-nocheck -- ARC-11: not type-clean yet; remove this line when fixing the file.
import { useEffect } from 'react';
import { useTheme } from '@mui/material/styles';
import useMapLayer from '../core/useMapLayer';
import { toMapCoordinates } from '../core/mapUtil';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useStableArray } from '../../common/util/stableArray';
import { map } from '../core/MapView';
import { onPlaybackFrame, playedPosition } from '../core/livePlayback';
import { accuracyRadiusExpression, accuracyRadiusAtZoomZero } from './accuracyRadius';

// PRF-05: one point per position, drawn as a circle whose radius follows the zoom, instead of
// a 64-vertex polygon per position rebuilt on every update.
const accuracyData = (positions, now) => ({
  type: 'FeatureCollection',
  features: positions.map((position) => {
    // Around the vehicle as it is shown now.
    const { longitude, latitude } = playedPosition(position.deviceId, now) ?? position;
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: toMapCoordinates(longitude, latitude) },
      properties: { r0: accuracyRadiusAtZoomZero(position.accuracy, position.latitude) },
    };
  }),
});

const MapAccuracy = ({ positions }) => {
  const theme = useTheme();
  const t = useTranslation();

  const accurate = useStableArray(positions.filter((position) => position.accuracy > 0));
  const id = useMapLayer({
    layers: [
      {
        type: 'circle',
        metadata: { 'traccar:title': t('positionAccuracy') },
        paint: {
          'circle-radius': accuracyRadiusExpression,
          'circle-color': theme.palette.geometry.main,
          'circle-opacity': 0.25,
          'circle-stroke-color': theme.palette.geometry.main,
          'circle-stroke-width': 1,
          'circle-stroke-opacity': 0.6,
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'map',
        },
      },
    ],
    layersDeps: [t, theme.palette.geometry.main],
  });

  useEffect(() => {
    const update = (now) => map.getSource(id)?.setData(accuracyData(accurate, now));
    update(performance.now());
    return accurate.length ? onPlaybackFrame(update) : undefined;
  }, [id, accurate, t, theme.palette.geometry.main]);

  return null;
};

export default MapAccuracy;
