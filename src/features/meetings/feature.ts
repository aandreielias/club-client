import { lazy } from '../../ui/lazy';
import { meetingActions, meetingTypeActions, resolutionActions } from './actions';
import { ADMIN_BOARD } from '../../lib/types';
import { detailRoute, type Feature } from '../Feature';
import { meetingTypes, resolutionRules, seesMeetings } from './services';
import { MEETING_MESSAGES } from './messages';

const BeamerPage = lazy(() => import('./BeamerPage.svelte'));
const MeetingCreateView = lazy(() => import('./MeetingCreateView.svelte'));
const MeetingsPage = lazy(() => import('./MeetingsPage.svelte'));
const MeetingsHome = lazy(() => import('./MeetingsHome.svelte'));
const MeetingTypeCreateView = lazy(() => import('./MeetingTypeCreateView.svelte'));
const MeetingTypeView = lazy(() => import('./MeetingTypeView.svelte'));
const MeetingView = lazy(() => import('./MeetingView.svelte'));
const CircularCreateView = lazy(() => import('./CircularCreateView.svelte'));
const ResolutionView = lazy(() => import('./ResolutionView.svelte'));
const ResolutionsPage = lazy(() => import('./ResolutionsPage.svelte'));

/** Ordinary members only ever get empty lists: the areas show for voters and the board (links to a meeting still open its window). */

export const meetingsFeature: Feature = {
  id: 'meetings',
  routes: [
    // Voters (extraordinary and honorary members) see general meetings, the board its own meetings too (server: MeetingAccess.maySee).
    // Guests of a chosen meeting too (their own only, server: @GuestAllowed + MeetingAccess.maySee).
    { path: '/meetings', component: MeetingsPage, nav: 'Gremien', icon: 'meetings', guest: 'MEETINGS', visible: seesMeetings },
    // The room's screen, without the app's frame ("Präsentieren").
    { path: '/meetings/:id/beamer', component: BeamerPage, bare: true, guest: 'MEETINGS' },
    detailRoute('/meetings/:id', MeetingView, { href: '/meetings', label: 'Sitzungen' }, { guest: 'MEETINGS' }),
    { path: '/resolutions', component: ResolutionsPage, navParent: '/meetings', visible: seesMeetings },
    detailRoute('/resolutions/:id', ResolutionView, { href: '/resolutions', label: 'Beschlüsse' }),
    detailRoute('/meeting-types/:key', MeetingTypeView, { href: '/settings/meeting-types', label: 'Sitzungsarten' }, { roles: ADMIN_BOARD }),
  ],
  actions: { meeting: meetingActions, resolution: resolutionActions, 'meeting-type': meetingTypeActions },
  windows: {
    meeting: { label: 'Sitzung', component: MeetingView, page: (id) => `/meetings/${encodeURIComponent(id)}` },
    'meeting-new': { label: 'Neue Sitzung', component: MeetingCreateView, roles: ADMIN_BOARD },
    resolution: { label: 'Beschluss', component: ResolutionView, page: (id) => `/resolutions/${encodeURIComponent(id)}` },
    'resolution-new': { label: 'Neuer Umlaufbeschluss', component: CircularCreateView, roles: ADMIN_BOARD },
    'meeting-type': {
      label: 'Sitzungsart',
      component: MeetingTypeView,
      page: (key) => `/meeting-types/${encodeURIComponent(key)}`,
      roles: ADMIN_BOARD,
    },
    'meeting-type-new': { label: 'Neue Sitzungsart', component: MeetingTypeCreateView, roles: ADMIN_BOARD },
  },
  calendar: {
    MEETING: (item) => {
      const type = meetingTypes.get(item.detail ?? '');
      if (!type) return {}; // types not loaded yet: the category's own label, never a wrong one
      return { hue: type.hue, label: type.label };
    },
  },
  start: (guest) => {
    // Guests read meeting types (their meeting's), not the board's circular-vote rules.
    const stops = guest ? [meetingTypes.start()] : [meetingTypes.start(), resolutionRules.start()];
    return () => stops.forEach((stop) => stop());
  },
  home: [{ id: 'meetings', label: 'Sitzungen', component: MeetingsHome }],
  messages: MEETING_MESSAGES,
  links: [
    { server: '/meetings/:id', to: ({ id }) => ({ window: { kind: 'meeting', id } }) },
    { server: '/resolutions/:id', to: ({ id }) => ({ window: { kind: 'resolution', id } }) },
  ],
};
