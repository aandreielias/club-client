<script lang="ts">
  import Icon from '../../ui/Icon.svelte';
  import { settings } from '../../settings';
  import { session } from '../../lib/container';
  import type { CalendarModel } from './CalendarModel.svelte';
  import type { CalendarDrag } from './CalendarDrag';
  import type { CalendarResize } from './CalendarResize';
  import { menu } from '../../ui/contextMenu';
  import { tooltip } from '../../ui/tooltip';
  import EntryChip from './EntryChip.svelte';
  import { createAppointment, newAppointmentEntries } from './newAppointment';
  import SpanBars from './SpanBars.svelte';
  import { appointmentPolicy as policy } from './services';

  /**
   * Six-week month grid starting Monday; empty space in a day creates an appointment there (managers, coaches). On phones the
   * entries are dots and the tapped day's entries are listed below the grid.
   */
  let hoverDay = $state<string | null>(null);
  let {
    model,
    drag,
    resizer,
  }: {
    model: CalendarModel;
    /** Moving entries by drag and drop (where allowed). */
    drag?: CalendarDrag;
    /** Changing their length by pulling an edge. */
    resizer?: CalendarResize;
  } = $props();

  const max = settings.calendar.maxChipsPerDay;
  let picked = $state<string | null>(null);
  const shownDay = $derived(picked && model.inAnchorMonth(picked) ? picked : model.inAnchorMonth(model.today) ? model.today : model.anchor);
  const weekdays = $derived(model.days.slice(0, 7));
  const weeks = $derived(Array.from({ length: model.days.length / 7 }, (_, i) => model.days.slice(i * 7, i * 7 + 7)));

  /** Right-click on a day: new appointment there, or the week around it. */
  function dayMenu(date: string) {
    return [
      ...newAppointmentEntries(model, date),
      { label: 'Woche anzeigen', run: () => void model.goTo(date, 'week'), command: 'calendar.week' as const },
    ];
  }
</script>

<div class="month" aria-label={session.format.month(model.anchor)} role="group">
  <div class="head" aria-hidden="true">
    {#each weekdays as day (day)}<div class="weekday">{session.format.weekday(day)}</div>{/each}
  </div>
  {#each weeks as week (week[0])}
    {@const bars = model.spans(week)}
    <div class="cells" style:--lanes={bars.lanes}>
      <!-- Entries across several days: one bar per week row, above the day's own entries. -->
      <SpanBars spans={bars.spans} top="calc(var(--space-xs) + 26px)" gap="var(--space-xs)" {drag} {resizer} />
      {#each week as day (day)}
        {@const entries = model.singleOn(day)}
        {@const room = Math.max(max - bars.lanes, 1)}
        <!-- Tapping a day lists it on phones; keyboard users reach each entry directly. -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_element_interactions -->
        <div
          class="cell"
          data-day={day}
          class:outside={!model.inAnchorMonth(day)}
          class:today={day === model.today}
          class:picked={day === shownDay}
          class:cursor={day === model.cursor}
          class:creatable={policy.canCreate()}
          role="group"
          aria-label={session.format.dayHeading(day)}
          onclick={() => (picked = day)}
          ondblclick={() => createAppointment(model, day)}
          {@attach menu(() => dayMenu(day))}
          class:drop-target={hoverDay === day}
          ondragover={(e) => drag?.over(e) && (hoverDay = day)}
          ondragleave={() => hoverDay === day && (hoverDay = null)}
          ondrop={(e) => (
            (hoverDay = null),
            drag?.drop(
              e,
              model.entries.value ?? [],
              (entry) => drag.toDay(entry, day),
              () => void model.load(),
            )
          )}
        >
          <div class="day-head">
            <span class="number">{Number(day.slice(8))}</span>
            {#if policy.canCreate()}
              <button
                class="add"
                onclick={() => createAppointment(model, day)}
                aria-label="Termin am {session.format.dayHeading(day)} anlegen"
                {@attach tooltip(`Termin am ${session.format.date(day)} anlegen`)}><Icon name="add" small /></button
              >
            {/if}
          </div>
          <div class="entries">
            {#each entries.slice(0, room) as entry (entry.key)}
              <EntryChip {entry} showTime={!entry.allDay} {drag} resize="days" {resizer} />
            {/each}
            {#if entries.length > room}
              <button class="more" onclick={() => model.goTo(day, 'week')} {@attach tooltip('Alle Einträge dieser Woche anzeigen')}
                >+{entries.length - room} weitere</button
              >
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/each}
</div>
<section class="day-list" aria-label={session.format.dayHeading(shownDay)}>
  <h3>{session.format.dayHeading(shownDay)}</h3>
  {#each model.entriesOn(shownDay) as entry (entry.key)}
    <EntryChip {entry} showTime={!entry.allDay} />
  {:else}
    <p class="muted small">Keine Einträge.</p>
  {/each}
</section>

<style>
  .cell.cursor {
    box-shadow: inset 0 0 0 2px var(--color-accent);
  }
  .cell.drop-target {
    background: var(--color-accent-soft);
    box-shadow: inset 0 0 0 1px var(--color-accent);
  }
  .month {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    overflow: hidden;
  }
  .head,
  .cells {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }
  .cells {
    --bar-height: 22px;
    position: relative;
    border-bottom: 1px solid var(--color-border);
  }
  .cells:last-child {
    border-bottom: 0;
  }
  .weekday {
    padding: var(--space-xs) var(--space-sm);
    border-bottom: 1px solid var(--color-border);
    color: var(--color-text-muted);
    font-size: var(--font-size-small);
    text-align: right;
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    min-height: 7.5rem;
    padding: var(--space-xs);
    border-right: 1px solid var(--color-border);
  }
  .cell:last-child {
    border-right: 0;
  }
  .outside {
    background: var(--color-surface);
  }
  .outside .number {
    color: var(--color-text-faint);
  }
  .day-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 24px;
  }
  .number {
    display: inline-grid;
    place-items: center;
    min-width: 24px;
    height: 24px;
    margin-left: auto;
    order: 2;
    border-radius: 50%;
    font-size: var(--font-size-small);
    font-variant-numeric: tabular-nums;
  }
  .today .number {
    background: var(--color-accent);
    color: var(--color-on-accent);
    font-weight: var(--font-weight-bold);
  }
  .add {
    order: 1;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--color-text-muted);
    cursor: pointer;
    opacity: 0;
    transform: scale(0.8);
    transition:
      opacity var(--motion-fast),
      transform var(--motion-base) var(--motion-easing),
      background var(--motion-fast),
      color var(--motion-fast);
  }
  .cell:hover .add,
  .add:focus-visible {
    opacity: 1;
    transform: none;
  }
  .add:hover {
    background: var(--color-accent-soft);
    color: var(--color-accent);
  }
  .entries {
    display: grid;
    gap: 2px;
    min-width: 0;
    padding-top: calc(var(--lanes) * var(--bar-height));
  }
  .more {
    padding: 0 var(--space-xs);
    border: 0;
    background: none;
    color: var(--color-text-muted);
    font-size: var(--font-size-small);
    text-align: left;
    cursor: pointer;
  }
  .more:hover {
    color: var(--color-text);
  }
  .day-list {
    display: none;
  }
  /* Phones: a dot per entry (bars for several days hidden), the tapped day listed below. */
  :global([data-layout='compact']) .cell {
    min-height: 3.5rem;
    padding: 2px;
    cursor: pointer;
  }
  :global([data-layout='compact']) .picked {
    box-shadow: inset 0 0 0 2px var(--color-accent);
  }
  :global([data-layout='compact']) .cells > :global(.bars),
  :global([data-layout='compact']) .add,
  :global([data-layout='compact']) .more {
    display: none;
  }
  :global([data-layout='compact']) .entries {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-xs);
    padding-top: 0;
  }
  :global([data-layout='compact']) .entries :global(.chip) {
    width: 7px;
    height: 7px;
    padding: 0;
    overflow: hidden;
    border-radius: 50%;
    background: var(--chip-text);
    font-size: 0;
    pointer-events: none;
  }
  :global([data-layout='compact']) .day-list {
    display: grid;
    gap: var(--space-xs);
    margin-top: var(--space-md);
  }
  .day-list h3 {
    margin: 0;
  }
</style>
