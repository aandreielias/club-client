<script lang="ts">
  import { keyboard } from '../lib/container';
  import { KeySpec } from '../lib/keyboard/KeySpec';

  /** Keycaps of a key spec, e.g. [Strg][K] or [G] dann [K]. Renders nothing for an empty spec. */
  let { keys }: { keys: string } = $props();

  const alternatives = $derived(KeySpec.alternatives(keys).map((alternative) => KeySpec.labels(alternative, keyboard.isMac)));
</script>

{#if alternatives.length}
  <span class="keys" aria-label={KeySpec.text(keys, keyboard.isMac)}>
    {#each alternatives as steps, a (a)}
      {#if a > 0}<span class="then" aria-hidden="true">oder</span>{/if}
      {#each steps as step, i (i)}
        {#if i > 0}<span class="then" aria-hidden="true">dann</span>{/if}
        {#each step as part, j (j)}<kbd aria-hidden="true">{part}</kbd>{/each}
      {/each}
    {/each}
  </span>
{/if}

<style>
  .keys {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
    white-space: nowrap;
  }
  kbd {
    display: inline-grid;
    place-items: center;
    min-width: 20px;
    height: 20px;
    padding: 0 var(--space-xs);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    background: var(--color-elevated);
    box-shadow: 0 1px 0 var(--color-border);
    color: var(--color-text-muted);
    font-family: var(--font-family);
    font-size: var(--font-size-tiny);
    font-weight: var(--font-weight-medium);
    line-height: 1;
  }
  .then {
    color: var(--color-text-faint);
    font-size: var(--font-size-tiny);
  }
</style>
