import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import LeaderboardRoundedIcon from '@mui/icons-material/LeaderboardRounded';
import HandymanRoundedIcon from '@mui/icons-material/HandymanRounded';
import EventAvailableRoundedIcon from '@mui/icons-material/EventAvailableRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import HealthAndSafetyRoundedIcon from '@mui/icons-material/HealthAndSafetyRounded';
import RvHookupRoundedIcon from '@mui/icons-material/RvHookupRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import RouteRoundedIcon from '@mui/icons-material/RouteRounded';
import DonutLargeRoundedIcon from '@mui/icons-material/DonutLargeRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import {
  useFleetSections,
  useSettingsSections,
} from '../../../settings/components/settingsSections';
import { buildReportLink, useReportsSections } from '../../../reports/components/reportsSections';
import { adminSections } from '../../../admin/components/adminSections';
import useNavItems, { isFleetPath } from './navItems';

const groupIcons = {
  fleetOperations: HandymanRoundedIcon,
  fleetAssets: RvHookupRoundedIcon,
  fleetValidity: EventAvailableRoundedIcon,
  fleetCosts: PaymentsRoundedIcon,
  fleetSafety: HealthAndSafetyRoundedIcon,
  activity: DonutLargeRoundedIcon,
  behavior: SpeedRoundedIcon,
  places: RouteRoundedIcon,
  costs: ReceiptLongRoundedIcon,
  tools: TuneRoundedIcon,
};

// Vehicles and drivers are where most work starts, so they are one click away, not in a group.
const PROMOTED = ['devices', 'drivers'];

const matchesAny = (items, pathname) => items.some((item) => item.match?.(pathname));

// The one side menu of the desktop. The work areas (fleet, reports) are open in it as groups;
// the configuration areas (settings, service management) replace it while they are open, with a
// way back. Everything comes from the same section lists as the hubs and the search window, so
// permissions and missing features are decided in one place.
export default () => {
  const { pathname, search } = useLocation();
  const navItems = useNavItems();
  const fleet = useFleetSections();
  const reports = useReportsSections();
  const settings = useSettingsSections();

  return useMemo(() => {
    const nav = Object.fromEntries(navItems.map((item) => [item.key, item]));
    const link = (item) => ({
      type: 'link',
      key: item.key || item.id,
      titleKey: item.titleKey,
      icon: item.icon,
      path: item.carry ? buildReportLink(item.path, search) : item.path,
      href: item.href,
      selected: Boolean(item.match?.(pathname)),
    });
    const group = (section, items, titleKey = section.titleKey) => ({
      type: 'group',
      key: section.id,
      titleKey,
      icon: groupIcons[section.id],
      items: items.map(link),
      selected: matchesAny(items, pathname),
    });

    const main = [
      {
        key: 'live',
        entries: ['driver', 'map', 'dashboard', 'geofences']
          .filter((key) => nav[key])
          .map((key) => link(nav[key])),
      },
    ];
    // A page of the fleet shows where it sits, also to someone whose menu has no fleet entry.
    if (nav.fleet || (!nav.driver && isFleetPath(pathname))) {
      const items = fleet.flatMap((section) => section.items);
      main.push({
        key: 'fleet',
        titleKey: 'fleetTitle',
        entries: [
          nav.fleet && {
            ...link(nav.fleet),
            titleKey: 'shellFleetOverview',
            icon: LeaderboardRoundedIcon,
            selected: pathname === '/fleet',
          },
          ...PROMOTED.map((id) => items.find((item) => item.id === id))
            .filter(Boolean)
            .map(link),
          ...fleet
            .map((section) =>
              group(
                section,
                section.items.filter((item) => !PROMOTED.includes(item.id)),
                section.id === 'fleetAssets' ? 'shellGroupEquipment' : undefined,
              ),
            )
            .filter((entry) => entry.items.length > 0),
        ].filter(Boolean),
      });
    }
    if (nav.reports) {
      main.push({
        key: 'reports',
        titleKey: 'reportTitle',
        entries: [
          { ...link(nav.reports), titleKey: 'shellAllReports', selected: pathname === '/reports' },
          ...reports
            // Fleet pages that also answer a report's question stay under the fleet here.
            .map((section) =>
              group(
                section,
                section.items.filter((item) => /^\/(reports|replay)/.test(item.path)),
              ),
            )
            .filter((entry) => entry.items.length > 0),
        ],
      });
    }

    const settingsItems = settings
      .flatMap((section) => section.items)
      .filter((item) => item.id !== 'geofences');
    let area = null;
    if (nav.admin?.match(pathname)) {
      area = { key: 'admin', titleKey: 'adminTitle', path: '/admin', sections: adminSections };
    } else if (
      nav.settings &&
      (nav.settings.match(pathname) || matchesAny(settingsItems, pathname))
    ) {
      area = {
        key: 'settings',
        titleKey: 'settingsTitle',
        path: '/settings',
        sections: settings
          .map((section) => ({
            ...section,
            items: section.items.filter((item) => item.id !== 'geofences'),
          }))
          .filter((section) => section.items.length > 0),
      };
    }

    return {
      main: main.filter((section) => section.entries.length > 0),
      footer: ['settings', 'admin'].filter((key) => nav[key]).map((key) => link(nav[key])),
      area: area && {
        ...area,
        sections: area.sections.map((section) => ({
          key: section.id,
          titleKey: section.titleKey,
          entries: section.items.map(link),
        })),
      },
    };
  }, [navItems, fleet, reports, settings, pathname, search]);
};
