import { lazy } from '../../ui/lazy';
import { PRIVILEGED } from '../../lib/types';
import { detailRoute, type Feature } from '../Feature';
import { TOURNAMENT_MESSAGES } from './messages';
import { tournamentActions } from './actions';

const TournamentCreateView = lazy(() => import('./TournamentCreateView.svelte'));
const TournamentsPage = lazy(() => import('./TournamentsPage.svelte'));
const TournamentsHome = lazy(() => import('./TournamentsHome.svelte'));
const TournamentView = lazy(() => import('./TournamentView.svelte'));

export const tournamentsFeature: Feature = {
  id: 'tournaments',
  home: { id: 'tournaments', label: 'Turniere', component: TournamentsHome },
  routes: [
    // Every member reads tournaments; tournament guests too (their own only, server: TournamentHandlers.visible).
    // Guests' own entry (`visible` counts only for members, who find tournaments in the calendar list).
    { path: '/tournaments', component: TournamentsPage, nav: 'Turniere', icon: 'trophy', guest: 'TOURNAMENTS', visible: () => false },
    { path: '/tournaments', component: TournamentsPage, navParent: '/calendar' },
    detailRoute('/tournaments/:id', TournamentView, { href: '/tournaments', label: 'Turniere' }, { guest: 'TOURNAMENTS' }),
  ],
  actions: { tournament: tournamentActions },
  windows: {
    tournament: { label: 'Turnier', component: TournamentView, page: (id) => `/tournaments/${encodeURIComponent(id)}` },
    'tournament-new': { label: 'Neues Turnier', component: TournamentCreateView, roles: PRIVILEGED },
  },
  messages: TOURNAMENT_MESSAGES,
};
