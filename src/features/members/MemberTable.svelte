<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { recordMenu } from '../../ui/contextMenu';
  import { bus, windows } from '../../lib/container';
  import { WINDOW_OPEN } from '../../channels';
  import { ROLE_LABELS } from '../../lib/types';
  import DataTable from '../../ui/DataTable.svelte';
  import type { EmptyAction } from '../../ui/Empty.svelte';
  import Tag from '../../ui/Tag.svelte';
  import type { MemberListModel, MemberRow } from './MemberListModel.svelte';

  /** Members as rows (members page, start page): roles as tags, a status other than active after the name, opens in the window (name-only rows stay plain). */
  let {
    list,
    toolbar = true,
    limit,
    emptyAction,
    bulk,
  }: {
    list: MemberListModel;
    toolbar?: boolean;
    limit?: number;
    emptyAction?: EmptyAction | null;
    /** Acting on several members at once (members page). */
    bulk?: ComponentProps<typeof DataTable<MemberRow>>['bulk'];
  } = $props();
</script>

<DataTable
  model={list}
  {toolbar}
  {limit}
  {emptyAction}
  rowKey={(m) => m.id}
  record={(m) => (m.nameOnly ? null : { kind: 'member', id: m.id, title: `${m.firstName} ${m.lastName}` })}
  {bulk}
  onopen={(m) => !m.nameOnly && bus.publish(WINDOW_OPEN, { kind: 'member', id: m.id })}
  menu={(m) => (m.nameOnly ? [] : recordMenu('member', m.id))}
  selected={windows.current?.kind === 'member' ? windows.current.id : null}
  emptyText="Noch keine Mitglieder."
>
  {#snippet cell(member, column)}
    {#if column.key === 'roles'}
      <span class="tags"
        >{#each member.roles as role (role)}<Tag>{ROLE_LABELS[role]}</Tag>{/each}</span
      >
    {:else if column.key === 'name'}
      {list.display(member, column)}
      {#if list.status(member)}<Tag>{list.status(member)}</Tag>{/if}
    {:else if column.key === 'email'}
      <span class="muted">{member.nameOnly ? '' : (member.email ?? 'ohne Login')}</span>
    {:else}
      {list.display(member, column)}
    {/if}
  {/snippet}
</DataTable>

<style>
  .tags {
    display: inline-flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
  }
</style>
