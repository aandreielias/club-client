import type { ApiClient } from '../http/ApiClient';
import type { Hue } from '../types';
import type { WindowTarget } from '../window/WindowService.svelte';
import { CATEGORIES, categoryGroup, categoryInfo, type CalendarCategory, type CategoryInfo } from './categories';

/** One calendar item as the server sends it (server: platform.CalendarItems.CalendarItem). */
export interface CalendarItem {
  kind: string;
  id: string;
  title: string;
  start: string;
  end: string | null;
  allDay: boolean;
  category: CalendarCategory;
  teamId: string | null;
  inactive: boolean;
  /** Appointment type, task status, meeting kind, deadline kind, age, absence reason (for who may see it). */
  detail: string | null;
  movable: boolean;
  resizable: boolean;
}

/** One item in the calendar views. */
export interface CalendarEntry {
  /** Unique, e.g. 'APPOINTMENT:a-1'. */
  key: string;
  /** Category, used by the filter. */
  source: CalendarCategory;
  title: string;
  /** UTC instants. */
  start: string;
  /** null = a point in time (e.g. a due date); all-day entries end at the start of the day after their last day. */
  end: string | null;
  allDay: boolean;
  hue: Hue;
  teamId: string | null;
  /** Cancelled appointments are struck through; done tasks and closed meetings only muted. */
  inactive: 'cancelled' | 'done' | null;
  /** Short extra text, e.g. the type or "Fällig". */
  label: string;
  /** What opens on click: a window, or a page when the record has none (absences, offices). */
  window: WindowTarget | null;
  path: string | null;
  /** What the server moves. */
  item: { kind: string; id: string };
  movable: boolean;
  resizable: boolean;
  /** The member's own answer (or a minor's) to an appointment; null: not answered or no appointment. */
  answer?: 'YES' | 'NO' | 'MAYBE' | null;
}

/** A feature's look of its items: hue and label from the item's detail (e.g. appointment type). */
export type CalendarStyle = (item: CalendarItem) => Partial<Pick<CalendarEntry, 'hue' | 'label' | 'title'>>;

/** Kinds without a window: offices go to their page, absences open nothing (they say all there is). */
const PAGES: Readonly<Record<string, string | null>> = { absence: null, office: '/board', holiday: null };

type Answer = { appointmentId: string; memberId: string; status: 'YES' | 'NO' | 'MAYBE' };

/**
 * The calendar's one source: everything with a date the member sees, collected by the server from every module
 * (GET /api/v1/calendar/items). Features only style their categories.
 */
export class CalendarSources {
  readonly #styles = new Map<CalendarCategory, CalendarStyle>();

  constructor(private readonly api: ApiClient) {}

  style(category: CalendarCategory, style: CalendarStyle): this {
    this.#styles.set(category, style);
    return this;
  }

  /** Filter groups. */
  get all(): readonly CategoryInfo[] {
    return CATEGORIES;
  }

  /** Saves the new time (moved or resized); the server checks rights and rules. */
  async move(entry: CalendarEntry, start: string, end: string | null): Promise<void> {
    if (!entry.movable && !entry.resizable) throw new Error('Dieser Eintrag lässt sich nicht verschieben.');
    await this.api.put(`/api/v1/calendar/items/${encodeURIComponent(entry.item.kind)}/${encodeURIComponent(entry.item.id)}`, { start, end });
  }

  /** Entries overlapping [from, to) of the enabled categories (all when `enabled` is omitted), sorted by start. */
  async load(from: string, to: string, enabled?: ReadonlySet<string>): Promise<CalendarEntry[]> {
    const [items, answers] = await this.fetch(from, to);
    const answerOf = new Map<string, 'YES' | 'NO' | 'MAYBE'>();
    for (const a of answers) if (!answerOf.has(a.appointmentId) || a.status === 'YES') answerOf.set(a.appointmentId, a.status);
    return items
      .filter((i) => !enabled || enabled.has(categoryGroup(i.category)))
      .map((i) => ({ ...this.entry(i), answer: i.kind === 'appointment' ? (answerOf.get(i.id) ?? null) : null }))
      .sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  }

  readonly #loading = new Map<string, Promise<[CalendarItem[], Answer[]]>>();

  /** Sections asking for the same days at the same time (start page) share one pair of requests. */
  private fetch(from: string, to: string): Promise<[CalendarItem[], Answer[]]> {
    const key = `${from}|${to}`;
    let load = this.#loading.get(key);
    if (!load) {
      load = Promise.all([
        this.api.get<{ items: CalendarItem[] }>('/api/v1/calendar/items', { from, to }).then((r) => r.items),
        // Own and the minors' answers mark the appointments (own first); an older server just shows no marks.
        this.api
          .get<{ items: Answer[] }>('/api/v1/me/answers', { from, to })
          .then((r) => r.items)
          .catch(() => []),
      ]).finally(() => this.#loading.delete(key));
      this.#loading.set(key, load);
    }
    return load;
  }

  entry(item: CalendarItem): CalendarEntry {
    const info = categoryInfo(item.category);
    const page = item.kind in PAGES ? PAGES[item.kind] : undefined;
    return {
      key: `${item.category}:${item.kind}:${item.id}:${item.start}`,
      source: categoryGroup(item.category),
      title: item.title,
      start: item.start,
      end: item.end,
      allDay: item.allDay,
      hue: info.hue,
      teamId: item.teamId,
      inactive: item.inactive ? (item.category === 'APPOINTMENT' ? 'cancelled' : 'done') : null,
      label: info.label,
      window: page === undefined ? { kind: item.kind, id: item.id } : null,
      path: page ?? null,
      item: { kind: item.kind, id: item.id },
      movable: item.movable,
      resizable: item.resizable,
      ...this.#styles.get(categoryGroup(item.category))?.(item),
    };
  }
}
