<script lang="ts">
  import { session } from '../../lib/container';
  import type { Member, MembershipType } from '../../lib/types';
  import Button from '../../ui/Button.svelte';
  import OptionList from '../../ui/OptionList.svelte';
  import ChoiceGroup from '../../ui/ChoiceGroup.svelte';
  import Field from '../../ui/Field.svelte';
  import DateInput from '../../ui/DateInput.svelte';
  import { HONORARY } from './MembersApi';
  import type { MembershipChoice } from './MembershipKindsStore.svelte';
  import { boardSettings, membershipKinds } from './services';

  /** Membership fields of the member editor: the kinds (one, or several when the club allows it) and the start date. Admin/board. */
  let { member, types = $bindable(), since = $bindable() }: { member: Member; types: MembershipType[]; since: string } = $props();

  const multiple = $derived(boardSettings.value?.multipleKinds ?? false);
  const today = session.clock.today();
  /** With one kind per member: an honorary member's former kind, offered back on revoke. */
  const previous = $derived(!multiple && types.includes(HONORARY) ? member.previousType : null);
</script>

{#if multiple}
  <OptionList label="Arten der Mitgliedschaft" options={membershipKinds.options(member.membershipTypes)} bind:value={types} />
{:else}
  <ChoiceGroup
    name="membership-{member.id}"
    label="Art der Mitgliedschaft"
    options={membershipKinds.choices(member.membershipTypes)}
    bind:value={() => (types[0] ?? 'NONE') as MembershipChoice, (v) => (types = !v || v === 'NONE' ? [] : [v])}
  />
{/if}
{#if previous}
  <div>
    <Button onclick={() => (types = [previous])} tooltip="Ehrenmitgliedschaft aberkennen und wieder {membershipKinds.label(previous)} eintragen"
      >Ehrenmitgliedschaft aberkennen</Button
    >
  </div>
{/if}
{#if types.length}
  <Field label="Mitglied seit" hint="Stimmrecht und Wählbarkeit folgen der Mitgliedsart (Einstellungen › Mitgliedschaft).">
    <DateInput bind:value={since} max={today} />
  </Field>
{/if}
