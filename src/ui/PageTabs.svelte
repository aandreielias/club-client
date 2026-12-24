<script lang="ts">
  import { usePane } from '../lib/split/usePane';
  import ChoiceGroup from './ChoiceGroup.svelte';

  /** Pages sharing one sidebar entry (e.g. Mitglieder · Teams · Vorstand): the view switcher at the start of the page actions. */
  let { name, tabs, current }: { name: string; tabs: readonly { value: string; label: string }[]; current: string } = $props();
  const pane = usePane();
</script>

{#if tabs.length > 1}
  <ChoiceGroup {name} label="Ansicht" options={tabs} bind:value={() => current, (path) => path && path !== current && pane.navigate(path)} />
{/if}
