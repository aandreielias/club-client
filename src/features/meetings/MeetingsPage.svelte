<script lang="ts">
  import { recordMenu } from '../../ui/contextMenu';
  import { bus, commands, session, store, windows } from '../../lib/container';
  import { WINDOW_OPEN } from '../../channels';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { useCommands } from '../../lib/keyboard/useCommands.svelte';
  import Button from '../../ui/Button.svelte';
  import DataTable from '../../ui/DataTable.svelte';
  import Page from '../../ui/Page.svelte';
  import Tag from '../../ui/Tag.svelte';
  import { MEETING_CHANGED } from './events';
  import { MeetingListModel } from './MeetingListModel.svelte';
  import { STATUS_LABELS, STATUS_TONES } from './model';
  import { committeeTabs, meetingPolicy as policy, meetingsApi, meetingTypes } from './services';
  import PageTabs from '../../ui/PageTabs.svelte';

  /** Mitgliederversammlungen and Vorstandssitzungen: the coming ones first; each opens in the window. */
  const list = new MeetingListModel(
    meetingsApi,
    meetingTypes,
    () => session.format,
    () => new Date().toISOString(),
    store,
  );
  void list.load();
  useBus(bus, MEETING_CHANGED, () => void list.load());
  const create = () => bus.publish(WINDOW_OPEN, { kind: 'meeting-new', id: '-' });
  useCommands(commands, { 'page.new': { run: create, when: () => policy.canCreate() } });
</script>

<Page title="Sitzungen">
  {#snippet actions()}
    <PageTabs name="committee-tabs" tabs={committeeTabs()} current="/meetings" />
    {#if policy.canCreate()}<Button variant="primary" icon="add" onclick={create}>Neue Sitzung</Button>{/if}
  {/snippet}

  <DataTable
    model={list}
    rowKey={(m) => m.id}
    record={(m) => ({ kind: 'meeting', id: m.id, title: m.title })}
    onopen={(m) => bus.publish(WINDOW_OPEN, { kind: 'meeting', id: m.id })}
    menu={(m) => recordMenu('meeting', m.id)}
    selected={windows.current?.kind === 'meeting' ? windows.current.id : null}
    emptyText="Keine Sitzungen. Mitgliederversammlungen sehen die stimmberechtigten Mitglieder, Vorstandssitzungen nur der Vorstand."
    emptyAction={policy.canCreate() ? { label: 'Neue Sitzung', icon: 'add', run: create } : null}
  >
    {#snippet cell(m, column)}
      {#if column.key === 'status'}
        <Tag tone={STATUS_TONES[m.status]}>{STATUS_LABELS[m.status]}</Tag>
      {:else}
        {list.display(m, column)}
      {/if}
    {/snippet}
  </DataTable>
</Page>
