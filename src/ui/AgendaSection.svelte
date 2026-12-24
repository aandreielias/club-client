<script lang="ts">
  import { recordMenu } from './contextMenu';
  import { bus, calendarSources, directory, session, store } from '../lib/container';
  import { NAVIGATE, WINDOW_OPEN } from '../channels';
  import { AgendaListModel } from '../lib/calendar/AgendaListModel.svelte';
  import DataTable from './DataTable.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import Tag from './Tag.svelte';

  /** The next days from the calendar (all sources, or one such as appointments): start page sections, and with `toolbar` the calendar's Liste. */
  let {
    id,
    title,
    days,
    source,
    href,
    limit,
    toolbar = false,
  }: { id: string; title?: string; days: number; source?: string; href?: string; limit?: number; toolbar?: boolean } = $props();

  // svelte-ignore state_referenced_locally
  const agenda = new AgendaListModel(calendarSources, session.clock, { id, days, source }, () => session.format, directory, toolbar ? store : null);
  void agenda.load();
  directory.loadRosters();
</script>

{#if title}<SectionHeading {title} {href} />{/if}
<DataTable
  model={agenda}
  {toolbar}
  {limit}
  rowKey={(e) => e.key}
  record={(e) => (e.window ? { ...e.window, title: e.title } : null)}
  onopen={(e) => (e.window ? bus.publish(WINDOW_OPEN, { kind: e.window.kind, id: e.window.id }) : e.path && bus.publish(NAVIGATE, { path: e.path }))}
  menu={(e) => (e.window ? recordMenu(e.window.kind, e.window.id) : [])}
  emptyText="In dieser Zeit steht nichts an."
>
  {#snippet cell(entry, column)}
    {#if column.key === 'label'}
      <Tag tone={entry.hue}>{entry.label}</Tag>
    {:else if column.key === 'title'}
      <span class={entry.inactive}>{entry.title}</span>
    {:else}
      {agenda.display(entry, column)}
    {/if}
  {/snippet}
</DataTable>
