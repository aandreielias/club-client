<script lang="ts">
  import { ROLE_LABELS, type Role } from '../../lib/types';
  import Field from '../../ui/Field.svelte';
  import OptionList from '../../ui/OptionList.svelte';

  /** Checkbox group of the club roles the actor may grant; held roles outside `allowed` are kept and named below. */
  let { value = $bindable(), allowed, legend }: { value: Role[]; allowed: readonly Role[]; legend: string } = $props();

  // Why a held role cannot be changed here (server: offices give BOARD, tournaments create guests).
  const LOCKED: Partial<Record<Role, string>> = { BOARD: 'kommt über eine Funktion', GUEST: 'nur über Turniere' };

  const options = $derived(allowed.map((role) => ({ value: role, label: ROLE_LABELS[role] })));
  const held = $derived(value.filter((role) => !allowed.includes(role)));
</script>

<Field group label={legend}>
  <OptionList label={legend} {options} bind:value={() => value.filter((r) => allowed.includes(r)), (picked) => (value = [...held, ...picked])} />
  {#if held.length}
    <p class="muted">Außerdem: {held.map((r) => `${ROLE_LABELS[r]} (${LOCKED[r] ?? 'vergeben nur Admins'})`).join(', ')}</p>
  {/if}
</Field>
