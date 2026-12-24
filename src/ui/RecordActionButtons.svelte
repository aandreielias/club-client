<script lang="ts">
  import { actionLabel } from '../lib/actions/RecordActions';
  import type { RecordActionsHandle } from '../lib/actions/useRecordActions.svelte';
  import type { MenuEntry } from '../lib/overlay/ContextMenuService.svelte';
  import { SHORTCUTS, type CommandId } from '../shortcuts';
  import Button from './Button.svelte';
  import { openMenuAt } from './contextMenu';

  /**
   * A record's actions (its feature's provider) under its title: the first two as buttons (the first one primary), the rest
   * in ⋯. Destructive ones are never buttons, only red rows in ⋯. `except` leaves out what the view shows elsewhere.
   */
  let { actions, except = [] }: { actions: RecordActionsHandle; except?: readonly CommandId[] } = $props();

  const shown = $derived(actions.list.filter((a) => !except.includes(a.command)));
  const buttons = $derived(shown.filter((a) => !a.danger).slice(0, 2));
  const more = $derived(shown.filter((a) => !buttons.includes(a)));

  let running = $state<CommandId | null>(null);
  let moreButton: HTMLElement | undefined = $state();
  async function run(command: CommandId) {
    running = command;
    try {
      await actions.run(command);
    } finally {
      running = null;
    }
  }
  const entries = (): MenuEntry[] =>
    more.flatMap((a, i): MenuEntry[] => [
      ...(i > 0 && a.group !== more[i - 1].group ? [{ separator: true } as const] : []),
      {
        label: actionLabel(a),
        command: a.command,
        run: () => void run(a.command),
        ...(a.icon ? { icon: a.icon } : {}),
        ...(a.danger ? { danger: true } : {}),
      },
    ]);
</script>

{#each buttons as action, i (action.command)}
  <Button
    variant={i === 0 ? 'primary' : 'default'}
    icon={action.icon}
    command={action.command}
    tooltip={SHORTCUTS[action.command].label}
    busy={running === action.command}
    onclick={() => run(action.command)}>{actionLabel(action)}</Button
  >
{/each}
{#if more.length}
  <span bind:this={moreButton}>
    <Button
      icon="more"
      busy={!!running && more.some((a) => a.command === running)}
      onclick={() => moreButton && openMenuAt(moreButton, entries())}
      tooltip="Weitere Aktionen"
    />
  </span>
{/if}
