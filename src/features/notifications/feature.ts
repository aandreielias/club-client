import { lazy } from '../../ui/lazy';
import type { Feature } from '../Feature';
import { NOTIFICATION_MESSAGES } from './messages';
import { notificationCenter } from './services';
import { mailCenter } from '../mail/services';

const NotificationsPage = lazy(() => import('./NotificationsPage.svelte'));
const NotificationsHome = lazy(() => import('./NotificationsHome.svelte'));

export const notificationsFeature: Feature = {
  id: 'notifications',
  routes: [
    {
      path: '/notifications',
      component: NotificationsPage,
      nav: 'Nachrichten',
      icon: 'notifications',
      badge: () => notificationCenter.unread + mailCenter.unread,
      guest: true,
    },
  ],
  messages: NOTIFICATION_MESSAGES,
  start: () => notificationCenter.start(),
  home: { id: 'notifications', label: 'Benachrichtigungen', component: NotificationsHome, defaultShown: true },
};
