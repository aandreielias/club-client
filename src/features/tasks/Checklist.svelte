<script lang="ts">
  import type { TaskDetailModel } from './TaskDetailModel.svelte';
  import type { Task } from './model';
  import Icon from '../../ui/Icon.svelte';

  let { task, detail, editable }: { task: Task; detail: TaskDetailModel; editable: boolean } = $props();
</script>

<ul class="checklist">
  {#each task.checklist as item (item.id)}
    <li>
      <label class:done={item.done}>
        {#if editable}
          <input type="checkbox" checked={item.done} disabled={detail.pendingItem !== null} onchange={() => detail.toggle(item)} />
        {:else}
          <span class="tick"
            >{#if item.done}<Icon name="check" small label="Erledigt" />{/if}</span
          >
        {/if}
        {item.text}
      </label>
    </li>
  {/each}
</ul>

<style>
  .checklist {
    display: grid;
    gap: var(--space-xs);
  }
  label {
    display: flex;
    align-items: baseline;
    gap: var(--space-sm);
  }
  .tick {
    flex: none;
    width: 1em;
  }
  .done {
    color: var(--color-text-muted);
    text-decoration: line-through;
  }
</style>
