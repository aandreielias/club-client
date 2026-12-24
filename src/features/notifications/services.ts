import { settings } from '../../settings';
import { api, bus, session } from '../../lib/container';
import { guestOnly } from '../../lib/types';
import { NotificationCenter } from './NotificationCenter.svelte';
import { NotificationsApi } from './NotificationsApi';

/** Notification services, created once; the center lives for the whole signed-in session. */
export const notificationsApi = new NotificationsApi(api);
/** The tabs of Nachrichten; guests have no mailbox. */
export const messageTabs = () => [
  { value: '/notifications', label: 'Benachrichtigungen' },
  ...(guestOnly(session.member.roles) ? [] : [{ value: '/mail', label: 'E-Mail' }]),
];
export const notificationCenter = new NotificationCenter(notificationsApi, bus, settings.notifications.toastOnArrival);
