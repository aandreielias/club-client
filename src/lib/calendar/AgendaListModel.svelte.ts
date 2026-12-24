import type { CalendarEntry, CalendarSources } from './CalendarSources';
import type { TeamDirectory } from '../directory/TeamDirectory.svelte';
import { ListModel, timeFilter } from '../list/ListModel.svelte';
import type { LocalStore } from '../storage/LocalStore';
import type { Formatter } from '../time/Formatter';
import { ZonedClock, type LocalDate } from '../time/ZonedClock';

export interface AgendaOptions {
  /** Key of the remembered filter and sort state. */
  id: string;
  days: number;
  /** Preselected calendar source (e.g. 'appointments'); none = all. */
  source?: string;
}

/** The next days (or as many past ones) from the calendar sources as a list: start page sections and the calendar's Liste. */
export class AgendaListModel extends ListModel<CalendarEntry> {
  constructor(
    sources: CalendarSources,
    clock: ZonedClock,
    options: AgendaOptions,
    format: () => Formatter,
    directory: TeamDirectory,
    store: LocalStore | null,
  ) {
    const days = options.days;
    super(
      {
        id: options.id,
        load: (server) => {
          const { from, to } = AgendaListModel.range(clock.today(), days, server.when === 'past');
          const enabled = server.source ? new Set([server.source]) : undefined;
          return sources.load(clock.startOfDay(from), clock.startOfDay(to), enabled);
        },
        searchText: (e) => e.title,
        defaultSort: { key: 'start', dir: 'asc' },
        columns: [
          { key: 'title', label: 'Titel', value: (e) => e.title },
          {
            key: 'start',
            label: 'Wann',
            value: (e) => e.start,
            format: (e) => (e.allDay ? format().date(clock.localDate(e.start)) : format().dateTime(e.start)),
            width: '12rem',
          },
          { key: 'label', label: 'Art', value: (e) => e.label, width: '9rem' },
          {
            key: 'team',
            label: 'Für',
            value: (e) => AgendaListModel.audience(e, directory),
            width: '9rem',
            hideOnCompact: true,
          },
        ],
        filters: [
          {
            key: 'source',
            label: 'Art',
            kind: 'select',
            allLabel: 'Alles',
            options: () => sources.all.map((s) => ({ value: s.id, label: s.label })),
            initial: options.source,
          },
          {
            key: 'team',
            label: 'Team',
            kind: 'select',
            allLabel: 'Alle Teams',
            options: (items) =>
              [...new Map(items.filter((e) => e.teamId).map((e) => [e.teamId!, AgendaListModel.audience(e, directory)])).entries()].map(
                ([value, label]) => ({ value, label }),
              ),
            test: (e, team) => e.teamId === team,
          },
          timeFilter(),
        ],
      },
      store,
    );
  }

  static audience(e: CalendarEntry, directory: TeamDirectory): string {
    return e.teamId ? (directory.teamName(e.teamId) ?? 'Team') : 'Verein';
  }

  /** Club-local days to load: [today, +days) upcoming, [-days, today) past. */
  static range(today: LocalDate, days: number, past: boolean): { from: LocalDate; to: LocalDate } {
    return past ? { from: ZonedClock.addDays(today, -days), to: today } : { from: today, to: ZonedClock.addDays(today, days) };
  }
}
