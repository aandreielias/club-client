<script lang="ts">
  import { settings } from '../../settings';
  import { bus, session } from '../../lib/container';
  import { TOAST } from '../../channels';
  import type { Member, MembershipType, Role } from '../../lib/types';
  import EditorForm from '../../ui/EditorForm.svelte';
  import Field from '../../ui/Field.svelte';
  import DateInput from '../../ui/DateInput.svelte';
  import type { MemberDetailModel } from './MemberDetailModel.svelte';
  import { ProfileForm } from './MemberForms.svelte';
  import MembershipEditor from './MembershipEditor.svelte';
  import RoleChecklist from './RoleChecklist.svelte';
  import SectionHeading from '../../ui/SectionHeading.svelte';
  import { memberPolicy as policy } from './services';

  /** The one "Bearbeiten" of a member: profile, and for admin/board membership and roles; one save sends only what changed. */
  let { member, model, ondone }: { member: Member; model: MemberDetailModel; ondone: () => void } = $props();

  const today = session.clock.today();
  // svelte-ignore state_referenced_locally
  const form = new ProfileForm(member, today);
  const max = settings.members.nameMaxLength;
  // Guardians change phone, photo consent and a missing birth date; names only admin/board (server: member.change-needs-request).
  const names = policy.canEditNames();
  // svelte-ignore state_referenced_locally
  let types = $state<MembershipType[]>([...member.membershipTypes]);
  // svelte-ignore state_referenced_locally
  let since = $state(member.memberSince ?? '');
  // svelte-ignore state_referenced_locally
  let roles = $state<Role[]>([...member.roles]);
  const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

  async function submit() {
    const membershipChanged = !same(types, member.membershipTypes) || (types.length > 0 && since !== (member.memberSince ?? ''));
    const rolesChanged = !same(roles, member.roles);
    const change = {
      patch: form.toPatch(),
      email: form.changedEmail(),
      membership: membershipChanged ? { membershipTypes: types, memberSince: types.length ? since || null : null } : undefined,
      roles: rolesChanged ? roles : undefined,
    };
    const nothing = !Object.keys(change.patch).length && !change.email && !change.membership && !change.roles;
    if (nothing || (await model.save(change))) {
      if (rolesChanged && policy.isSelf(member)) await session.loadMe();
      bus.publish(TOAST, { text: 'Gespeichert.' });
      ondone();
    }
  }
</script>

<EditorForm action={model.saveAction} submitLabel="Speichern" validate={form} onsubmit={submit} oncancel={ondone}>
  <div class="grid-2">
    {#if policy.canChangeEmail(member)}
      <Field label="Private E-Mail" hint="Ändert auch die Anmeldung." error={form.error('email')}>
        <input type="email" bind:value={form.email} autocomplete="off" required />
      </Field>
    {/if}
    {#if names}
      <Field label="Vorname" error={form.error('firstName')}>
        <input bind:value={form.firstName} maxlength={max} required />
      </Field>
      <Field label="Zweiter Vorname" error={form.error('middleName')}>
        <input bind:value={form.middleName} maxlength={max} />
      </Field>
      <Field label="Nachname" error={form.error('lastName')}>
        <input bind:value={form.lastName} maxlength={max} required />
      </Field>
    {/if}
    {#if names || !member.birthDate}
      <Field
        label="Geburtsdatum"
        note={member.birthDate ? undefined : names ? 'Noch nicht eingetragen.' : 'Noch nicht eingetragen; danach nur über den Verein änderbar.'}
        error={form.error('birthDate')}
      >
        <DateInput bind:value={form.birthDate} max={today} min={settings.members.earliestBirthDate} />
      </Field>
    {/if}
    <Field label="Telefon" error={form.error('phone')}>
      <input type="tel" bind:value={form.phone} maxlength={settings.profile.phoneMaxLength} />
    </Field>
  </div>
  <label class="check">
    <input type="checkbox" bind:checked={form.photoConsent} />
    Foto-Einwilligung liegt vor
  </label>
  {#if !names}<p class="muted small">Namen und Geburtsdatum ändert {member.firstName} über „Mein Konto“ → „Änderung anfragen“.</p>{/if}
  {#if policy.canSetMembership(member)}
    <SectionHeading title="Mitgliedschaft" />
    <MembershipEditor {member} bind:types bind:since />
  {/if}
  {#if policy.canSetRoles(member)}
    <SectionHeading title="Rollen" />
    <RoleChecklist bind:value={roles} allowed={policy.grantableRoles()} legend="Rollen im Verein" />
    {#if policy.isSelf(member)}<p class="muted small">Die eigene Admin-Rolle lässt sich nicht entfernen.</p>{/if}
  {/if}
</EditorForm>
