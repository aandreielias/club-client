<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { bus, windows } from '../../lib/container';
  import { WINDOW_OPEN } from '../../channels';
  import { recordMenu } from '../../ui/contextMenu';
  import DataTable from '../../ui/DataTable.svelte';
  import type { EmptyAction } from '../../ui/Empty.svelte';
  import Button from '../../ui/Button.svelte';
  import Tag from '../../ui/Tag.svelte';
  import { taskActions } from './actions';
  import type { Task } from './model';
  import { stageTag, taskPolicy } from './services';
  import TaskDue from './TaskDue.svelte';
  import type { TaskListModel } from './TaskListModel.svelte';

  /** Tasks as rows (task list page, start page): status tag, due date, opens in the window. */
  let {
    list,
    emptyText,
    emptyAction,
    toolbar = true,
    limit,
    bulk,
  }: {
    list: TaskListModel;
    emptyText: string;
    emptyAction?: EmptyAction | null;
    toolbar?: boolean;
    limit?: number;
    /** Acting on several tasks at once (task list page). */
    bulk?: ComponentProps<typeof DataTable<Task>>['bulk'];
  } = $props();
</script>

<DataTable
  model={list}
  {toolbar}
  {limit}
  rowKey={(t) => t.id}
  record={(t) => ({ kind: 'task', id: t.id, title: t.title })}
  onopen={(t) => bus.publish(WINDOW_OPEN, { kind: 'task', id: t.id })}
  menu={(t) => recordMenu('task', t.id)}
  {bulk}
  selected={windows.current?.kind === 'task' ? windows.current.id : null}
  {emptyText}
  {emptyAction}
>
  {#snippet cell(task, column)}
    {#if column.key === 'title'}
      {@const done = task.status === 'DONE'}
      <span class="title">
        {#if taskPolicy.canWork(task)}
          <Button
            size="sm"
            variant="ghost"
            icon={done ? 'circleCheck' : 'circle'}
            pressed={done}
            tooltip={done ? 'Wieder öffnen' : 'Als erledigt markieren'}
            onclick={(e) => {
              e.stopPropagation();
              void taskActions
                .actions(task)
                .find((a) => a.command === 'task.done')
                ?.run();
            }}
          />
        {/if}
        <span class:done>{task.title}</span>
      </span>
    {:else if column.key === 'status'}
      {@const tag = stageTag(task)}
      <Tag tone={tag.hue}>{tag.label}</Tag>
    {:else if column.key === 'due'}
      <TaskDue {task} />
    {:else}
      {list.display(task, column)}
    {/if}
  {/snippet}
</DataTable>

<style>
  .title {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
