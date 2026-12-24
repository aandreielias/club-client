<script lang="ts">
  import { bus, commands, directory, store } from '../../lib/container';
  import { APP_ERROR, CONFIRM, TOAST, WINDOW_OPEN } from '../../channels';
  import { useCommands } from '../../lib/keyboard/useCommands.svelte';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { usePane } from '../../lib/split/usePane';
  import Button from '../../ui/Button.svelte';
  import ChoiceGroup from '../../ui/ChoiceGroup.svelte';
  import Dialog from '../../ui/Dialog.svelte';
  import Field from '../../ui/Field.svelte';
  import Select from '../../ui/Select.svelte';
  import TaskBoard from './TaskBoard.svelte';
  import TaskTable from './TaskTable.svelte';
  import Page from '../../ui/Page.svelte';
  import { TASK_CHANGED } from './events';
  import type { Task } from './model';
  import { TaskListModel } from './TaskListModel.svelte';
  import { taskPolicy, tasksApi } from './services';

  const VIEWS = [
    { value: 'list', label: 'Liste' },
    { value: 'board', label: 'Tafel' },
  ] as const;
  const pane = usePane();
  const view = $derived(pane.query.get('view') === 'board' ? 'board' : 'list');

  const list = new TaskListModel(tasksApi, taskPolicy, directory, store);
  void list.load();
  directory.loadRosters();
  useBus(bus, TASK_CHANGED, () => void list.load());
  // Several tasks at once: done, reopened or deleted; each only where the member may (the server checks every one).
  let bulkBusy = $state(false);

  async function bulk(
    rows: readonly Task[],
    clear: () => void,
    label: string,
    run: (task: Task) => Promise<unknown>,
    allowed: (task: Task) => boolean,
  ) {
    const targets = rows.filter(allowed);
    bulkBusy = true;
    let done = 0;
    for (const task of targets) {
      try {
        await run(task);
        done++;
      } catch (error) {
        bus.publish(APP_ERROR, error);
        break;
      }
    }
    bulkBusy = false;
    bus.publish(TOAST, {
      text: `${done} ${done === 1 ? 'Aufgabe' : 'Aufgaben'} ${label}.${targets.length < rows.length ? ' Andere durftest du nicht ändern.' : ''}`,
    });
    clear();
    void list.load();
  }

  // Reassigning: to one person who may get every picked task (the team's roster when they share a team, else everyone).
  let assignee = $state('');
  let people = $state<readonly { memberId: string; name: string }[]>([]);
  let assigning = $state<{ rows: readonly Task[]; clear: () => void } | null>(null);
  async function openAssign(rows: readonly Task[], clear: () => void) {
    const teams = new Set(rows.map((t) => t.teamId));
    const team = teams.size === 1 ? [...teams][0] : null;
    try {
      await directory.loadRosters();
      people = await directory.candidates(team);
    } catch (error) {
      return bus.publish(APP_ERROR, error);
    }
    assignee = '';
    assigning = { rows, clear };
  }

  async function bulkAssign() {
    const to = assignee;
    const target = assigning;
    assigning = null;
    if (!target) return;
    await bulk(
      target.rows,
      target.clear,
      `${directory.nameOf(to)} zugewiesen`,
      (t) => tasksApi.update(t.id, { assignees: [to] }),
      (t) => taskPolicy.canManage(t),
    );
  }

  async function bulkDelete(rows: readonly Task[], clear: () => void) {
    const ok = await bus.request(CONFIRM, {
      title: `${rows.length} Aufgaben löschen?`,
      message: 'Die ausgewählten Aufgaben werden endgültig gelöscht.',
      confirmLabel: 'Löschen',
      danger: true,
    });
    if (ok)
      await bulk(
        rows,
        clear,
        'gelöscht',
        (t) => tasksApi.delete(t.id),
        (t) => taskPolicy.canManage(t),
      );
  }

  useCommands(commands, {
    'page.new': { run: () => bus.publish(WINDOW_OPEN, { kind: 'task-new', id: list.filters.team || '-' }), when: () => taskPolicy.canCreate() },
  });
</script>

{#snippet bulkActions(rows: readonly Task[], clear: () => void)}
  <Button
    busy={bulkBusy}
    onclick={() =>
      bulk(
        rows,
        clear,
        'erledigt',
        (t) => tasksApi.setStatus(t.id, 'DONE'),
        (t) => taskPolicy.canWork(t) && t.status !== 'DONE',
      )}>Erledigt</Button
  >
  <Button
    busy={bulkBusy}
    onclick={() =>
      bulk(
        rows,
        clear,
        'wieder geöffnet',
        (t) => tasksApi.setStatus(t.id, 'OPEN'),
        (t) => taskPolicy.canWork(t) && t.status === 'DONE',
      )}>Wieder öffnen</Button
  >
  <Button busy={bulkBusy} onclick={() => openAssign(rows, clear)}>Zuweisen</Button>
  <Button variant="danger" icon="delete" busy={bulkBusy} onclick={() => bulkDelete(rows, clear)}>Löschen</Button>
{/snippet}

<Page title="Aufgaben">
  {#snippet actions()}
    <ChoiceGroup
      name="tasks-view"
      label="Ansicht"
      options={VIEWS}
      bind:value={() => view, (v) => pane.updateQuery({ view: v === 'board' ? 'board' : null }, true)}
    />
    {#if taskPolicy.canCreate()}
      <Button variant="primary" icon="add" onclick={() => bus.publish(WINDOW_OPEN, { kind: 'task-new', id: list.filters.team || '-' })}
        >Neue Aufgabe</Button
      >
    {/if}
  {/snippet}

  {#if view === 'board'}
    <TaskBoard />
  {:else}
    <TaskTable
      {list}
      bulk={{ label: (t) => `${t.title} auswählen`, actions: bulkActions }}
      emptyText={list.filters.mine ? 'Dir ist keine offene Aufgabe zugewiesen.' : 'Keine Aufgaben.'}
      emptyAction={taskPolicy.canCreate()
        ? { label: 'Neue Aufgabe', icon: 'add', run: () => bus.publish(WINDOW_OPEN, { kind: 'task-new', id: list.filters.team || '-' }) }
        : null}
    />
    {#if list.cut.truncated}<p class="muted small">Es gibt mehr Aufgaben, als die Liste zeigt. Bitte Filter eingrenzen.</p>{/if}
  {/if}
</Page>

<Dialog open={!!assigning} title="Aufgaben zuweisen" onclose={() => (assigning = null)}>
  <div class="stack">
    <p>Die {assigning?.rows.length} ausgewählten Aufgaben bekommt künftig nur noch diese Person.</p>
    <Field label="An">
      <Select bind:value={assignee} placeholder="Bitte wählen" options={people.map((p) => ({ value: p.memberId, label: p.name }))} />
    </Field>
    <div class="row">
      <Button variant="primary" disabled={!assignee} onclick={bulkAssign}>Zuweisen</Button>
      <Button variant="ghost" onclick={() => (assigning = null)}>Abbrechen</Button>
    </div>
  </div>
</Dialog>
