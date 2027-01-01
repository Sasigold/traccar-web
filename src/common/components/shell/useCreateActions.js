import DirectionsCarRoundedIcon from '@mui/icons-material/DirectionsCarRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import BuildRoundedIcon from '@mui/icons-material/BuildRounded';
import CarCrashRoundedIcon from '@mui/icons-material/CarCrashRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import { useDeviceReadonly, useRestriction } from '../../util/permissions';
import useFeatures from '../../util/useFeatures';
import { useFleetPermission, useFleetReady } from '../../fleet/useFleet';

// The same rules as the "add" buttons of each list.
export default () => {
  const deviceReadonly = useDeviceReadonly();
  const readonly = useRestriction('readonly');
  const features = useFeatures();
  const ready = useFleetReady();
  const maintenance = useFleetPermission('maintenance.write');
  const incidents = useFleetPermission('incidents.write');
  const inspections = useFleetPermission('inspections.write');

  return [
    !deviceReadonly && {
      key: 'vehicle',
      titleKey: 'shellCreateVehicle',
      path: '/fleet/vehicle/new',
      icon: DirectionsCarRoundedIcon,
    },
    !readonly &&
      !features.disableDrivers && {
        key: 'driver',
        titleKey: 'sharedDriver',
        path: '/settings/driver',
        icon: BadgeRoundedIcon,
      },
    ready &&
      maintenance && {
        key: 'workOrder',
        titleKey: 'shellCreateWorkOrder',
        path: '/fleet/work-order',
        icon: BuildRoundedIcon,
      },
    ready &&
      incidents && {
        key: 'incident',
        titleKey: 'fleetIncidentAdd',
        path: '/fleet/incident',
        icon: CarCrashRoundedIcon,
      },
    ready &&
      inspections && {
        key: 'inspection',
        titleKey: 'shellCreateInspection',
        path: '/fleet/inspection',
        icon: FactCheckRoundedIcon,
      },
  ].filter(Boolean);
};
