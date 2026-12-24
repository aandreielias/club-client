import { accountFeature } from './account/feature';
import { activityFeature } from './activity/feature';
import { calendarFeature } from './calendar/feature';
import { FeatureRegistry } from './FeatureRegistry';
import { NavLayout } from '../lib/navigation/NavLayout';
import { filesFeature } from './files/feature';
import { financeFeature } from './finance/feature';
import { homeFeature } from './home/feature';
import { inventoryFeature } from './inventory/feature';
import { locationsFeature } from './locations/feature';
import { mailFeature } from './mail/feature';
import { meetingsFeature } from './meetings/feature';
import { membersFeature } from './members/feature';
import { notificationsFeature } from './notifications/feature';
import { searchFeature } from './search/feature';
import { settingsFeature } from './settings/feature';
import { tasksFeature } from './tasks/feature';
import { teamsFeature } from './teams/feature';
import { tournamentsFeature } from './tournaments/feature';

/** The sidebar tree, by what members do; its top-level order is the default (members reorder top-level rows only). */
const navLayout = new NavLayout(
  [
    '/',
    '/calendar',
    '/tournaments',
    '/tasks',
    '/members',
    '/meetings',
    '/notifications',
    { id: 'verwaltung', label: 'Verwaltung', icon: 'offices', children: ['/files', '/finance', '/inventory', '/locations', '/activity'] },
  ],
  // Orders saved with earlier layouts: the old groups take the place of their new row.
  {
    'group:events': '/calendar',
    'group:planung': '/calendar',
    'group:kommunikation': '/notifications',
    'group:verein': '/members',
    'group:ablage': 'group:verwaltung',
  },
);

/**
 * Enabled features (feature order: home sections, calendar sources). A new feature = a folder with feature.ts (routes, messages),
 * its services/models/pages, optionally mock.ts (picked up automatically) + one entry here.
 */
export const features = new FeatureRegistry(
  [
    homeFeature,
    calendarFeature,
    tasksFeature,
    filesFeature,
    inventoryFeature,
    financeFeature,
    locationsFeature,
    tournamentsFeature,
    meetingsFeature,
    teamsFeature,
    notificationsFeature,
    mailFeature,
    membersFeature,
    activityFeature,
    accountFeature,
    settingsFeature,
    searchFeature,
  ],
  navLayout,
);
