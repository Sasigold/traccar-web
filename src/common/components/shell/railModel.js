import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import LeaderboardRoundedIcon from '@mui/icons-material/LeaderboardRounded';
import {
  useFleetSections,
  useSettingsSections,
} from '../../../settings/components/settingsSections';
import { buildReportLink, useReportsSections } from '../../../reports/components/reportsSections';
import { adminSections } from '../../../admin/components/adminSections';
import useNavItems, { isFleetPath } from './navItems';

// Vehicles and drivers are where most work starts, so they stand first, above the groups.
const PROMOTED = ['devices', 'drivers'];

// The names under the rail's icons, where the full title is too long for it.
const SHORT_TITLES = { geofences: 'shellRailGeofences', admin: 'shellRailAdmin' };
const RAIL_ORDER = ['driver', 'map', 'dashboard', 'fleet', 'reports', 'geofences'];
const RAIL_FOOTER = ['settings', 'admin'];

// The desktop navigation has two levels: a narrow rail with the main areas, and a wide panel
// beside it with the pages of the open area. Everything comes from the same section lists as the
// hubs and the search window, so permissions and missing features are decided in one place.
export const useRail = () => {
  const navItems = useNavItems();
  return useMemo(() => {
    const byKey = Object.fromEntries(navItems.map((item) => [item.key, item]));
    const pick = (keys) =>
      keys
        .filter((key) => byKey[key])
        .map((key) => ({ ...byKey[key], shortTitleKey: SHORT_TITLES[key] || byKey[key].titleKey }));
    return { main: pick(RAIL_ORDER), footer: pick(RAIL_FOOTER) };
  }, [navItems]);
};

const matchesAny = (sections, pathname) =>
  sections.some((section) => section.items.some((item) => item.match?.(pathname)));

// The open area's panel: { titleKey, path, sections: [{ key, titleKey, entries }] }, or null on
// pages that stand alone (the map, the dashboard, the replay).
export const useAreaNav = () => {
  const { pathname, search } = useLocation();
  const navItems = useNavItems();
  const fleet = useFleetSections();
  const reports = useReportsSections();
  const settings = useSettingsSections();

  return useMemo(() => {
    const nav = Object.fromEntries(navItems.map((item) => [item.key, item]));
    const entry = (item) => ({
      key: item.key || item.id,
      titleKey: item.titleKey,
      icon: item.icon,
      path: item.carry ? buildReportLink(item.path, search) : item.path,
      href: item.href,
      selected: Boolean(item.match?.(pathname)),
    });
    const group = (section, items = section.items, titleKey = section.titleKey) => ({
      key: section.id,
      titleKey,
      entries: items.map(entry),
    });
    const filled = (sections) => sections.filter((section) => section.entries.length > 0);

    if (nav.admin?.match(pathname)) {
      return {
        key: 'admin',
        titleKey: 'adminTitle',
        path: '/admin',
        sections: filled(adminSections.map((section) => group(section))),
      };
    }

    // Fleet pages that are configuration (users, integrations, privacy) belong to the settings.
    const settingsSections = settings.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.id !== 'geofences'),
    }));
    if (
      nav.settings &&
      (nav.settings.match(pathname) || matchesAny(settingsSections, pathname)) &&
      !pathname.startsWith('/settings/geofence')
    ) {
      return {
        key: 'settings',
        titleKey: 'settingsTitle',
        path: '/settings',
        sections: filled(settingsSections.map((section) => group(section))),
      };
    }

    // A page of the fleet shows where it sits, also to someone whose rail has no fleet entry.
    if (!nav.driver && isFleetPath(pathname)) {
      const items = fleet.flatMap((section) => section.items);
      return {
        key: 'fleet',
        titleKey: 'fleetTitle',
        path: '/fleet',
        sections: filled([
          {
            key: 'start',
            entries: [
              nav.fleet && {
                ...entry(nav.fleet),
                titleKey: 'shellFleetOverview',
                icon: LeaderboardRoundedIcon,
                selected: pathname === '/fleet',
              },
              ...PROMOTED.map((id) => items.find((item) => item.id === id))
                .filter(Boolean)
                .map(entry),
            ].filter(Boolean),
          },
          ...fleet.map((section) =>
            group(
              section,
              section.items.filter((item) => !PROMOTED.includes(item.id)),
              section.id === 'fleetAssets' ? 'shellGroupEquipment' : undefined,
            ),
          ),
        ]),
      };
    }

    if (nav.reports && pathname.startsWith('/reports')) {
      return {
        key: 'reports',
        titleKey: 'reportTitle',
        path: '/reports',
        sections: filled([
          {
            key: 'start',
            entries: [
              {
                ...entry(nav.reports),
                titleKey: 'shellAllReports',
                selected: pathname === '/reports',
              },
            ],
          },
          ...reports.map((section) => group(section)),
        ]),
      };
    }

    return null;
  }, [navItems, fleet, reports, settings, pathname, search]);
};
