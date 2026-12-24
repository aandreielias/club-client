import type { IconName } from '../../icons';
import type { Hue } from '../types';

/** Filter and colour groups of calendar items (server: platform.CalendarItems.Category). */
export type CalendarCategory = 'APPOINTMENT' | 'TASK' | 'FOLLOW_UP' | 'MEETING' | 'TOURNAMENT' | 'ABSENCE' | 'BIRTHDAY' | 'HOLIDAY';

export interface CategoryInfo {
  id: CalendarCategory;
  /** Filter chip and default entry label. */
  label: string;
  hue: Hue;
  icon: IconName;
}

/** In the order of the filter chips. */
export const CATEGORIES: readonly CategoryInfo[] = [
  { id: 'APPOINTMENT', label: 'Termine', hue: 'blue', icon: 'calendar' },
  { id: 'TASK', label: 'Aufgaben', hue: 'yellow', icon: 'tasks' },
  { id: 'MEETING', label: 'Sitzungen', hue: 'purple', icon: 'meetings' },
  { id: 'TOURNAMENT', label: 'Turniere', hue: 'orange', icon: 'trophy' },
  { id: 'ABSENCE', label: 'Abwesenheiten', hue: 'gray', icon: 'account' },
  { id: 'BIRTHDAY', label: 'Geburtstage', hue: 'pink', icon: 'members' },
  { id: 'HOLIDAY', label: 'Ferien', hue: 'gray', icon: 'calendar' },
];

/** Tasks of meetings and resolutions (FOLLOW_UP) are tasks like any other; their origin shows on the task. */
export const categoryGroup = (id: CalendarCategory): CalendarCategory => (id === 'FOLLOW_UP' ? 'TASK' : id);

export const categoryInfo = (id: CalendarCategory): CategoryInfo => CATEGORIES.find((c) => c.id === categoryGroup(id)) ?? CATEGORIES[0];
