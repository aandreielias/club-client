<script lang="ts">
  import SectionHeading from '../../ui/SectionHeading.svelte';
  import { HONORARY } from './MembersApi';
  import { backStack, bus, commands, session } from '../../lib/container';
  import { DetailController } from '../../lib/detail/DetailController.svelte';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { LIVE_RESYNC } from '../../lib/live/LiveUpdates.svelte';
  import { MEMBER_CHANGED } from './events';
  import { useCommands } from '../../lib/keyboard/useCommands.svelte';
  import { useRecordActions } from '../../lib/actions/useRecordActions.svelte';
  import RecordActionButtons from '../../ui/RecordActionButtons.svelte';
  import { memberActions } from './actions';
  import { displayName, ROLE_LABELS } from '../../lib/types';
  import AsyncView from '../../ui/AsyncView.svelte';
  import Detail from '../../ui/Detail.svelte';
  import Tag from '../../ui/Tag.svelte';
  import type { WindowHandle } from '../../lib/window/WindowService.svelte';
  import FamilySection from './FamilySection.svelte';
  import GuardianLinker from './GuardianLinker.svelte';
  import HeldItemsSection from './HeldItemsSection.svelte';
  import MyFeesSection from '../finance/MyFeesSection.svelte';
  import MemberAbsencesSection from '../calendar/MemberAbsencesSection.svelte';
  import { MemberDetailModel } from './MemberDetailModel.svelte';
  import MemberEditor from './MemberEditor.svelte';
  import { memberPolicy as policy, membersApi, membershipKinds } from './services';

  /** One member: profile, roles, guardians, access. Window and page. */
  let { id, handle }: { id: string; handle?: WindowHandle } = $props();

  // svelte-ignore state_referenced_locally
  const model = new MemberDetailModel(membersApi, id);
  void model.load();
  if (policy.canInvite()) void model.invitationPending.load();
  const invited = $derived(!!model.invitationPending.value);

  // svelte-ignore state_referenced_locally
  const view = new DetailController(bus, handle);
  view.title(() => model.member.value && displayName(model.member.value));

  let editing = $state(false);
  backStack.while(
    () => editing,
    () => (editing = false),
  );
  useBus(bus, MEMBER_CHANGED, ({ data }) => data.memberId === id && !editing && void model.load());
  useBus(bus, LIVE_RESYNC, () => !editing && void model.load());
  useCommands(commands, {
    'record.edit': { run: () => (editing = true), when: () => !editing && !!model.member.value && policy.canEditProfile(model.member.value) },
  });
  const mayInviteLogin = $derived(!!model.member.value && !model.member.value.login && model.member.value.active && policy.canInvite());

  const act = useRecordActions(
    commands,
    memberActions,
    () => (!editing && model.member.value ? { member: model.member.value, invited } : null),
    () => view.leave(),
    () => Promise.all([model.load(), policy.canInvite() && model.invitationPending.load()]),
  );
</script>

<AsyncView resource={model.member}>
  {#snippet children(member)}
    <Detail title={editing ? 'Mitglied bearbeiten' : [member.firstName, member.middleName, member.lastName].filter(Boolean).join(' ')}>
      {#snippet actions()}
        <RecordActionButtons actions={act} />
      {/snippet}
      {#snippet meta()}
        {#if !member.active}<Tag>Inaktiv</Tag>{:else if !member.login}<Tag>Ohne Login</Tag>{:else if invited}<Tag>Eingeladen</Tag>{/if}
        {#if member.membershipTypes.includes(HONORARY)}<Tag tone="yellow">{membershipKinds.label(HONORARY)}</Tag>{/if}
        {#each member.roles as role (role)}<Tag>{ROLE_LABELS[role]}</Tag>{/each}
      {/snippet}

      {#if editing}
        <MemberEditor {member} {model} ondone={() => (editing = false)} />
      {:else}
        <dl class="props">
          <dt>Private E-Mail</dt>
          <dd>
            {#if member.email}<a href="mailto:{member.email}">{member.email}</a>{:else}–{/if}
          </dd>
          <dt>Telefon</dt>
          <dd>
            {#if member.phone}<a href="tel:{member.phone}">{member.phone}</a>{:else}–{/if}
          </dd>
          <dt>Geburtsdatum</dt>
          <dd>{member.birthDate ? session.format.date(member.birthDate) : '–'}</dd>
          <dt>Foto-Einwilligung</dt>
          <dd>{member.photoConsent ? 'Ja' : 'Nein'}</dd>
          <dt>Mitgliedschaft</dt>
          <dd>{membershipKinds.text(member)}</dd>
          {#if member.memberSince}
            <dt>Mitglied seit</dt>
            <dd>{session.format.date(member.memberSince)}</dd>
          {/if}
        </dl>
        {#key member.id}<FamilySection
            memberId={member.id}
            firstName={member.firstName}
            self={policy.isSelf(member)}
            parent={member.roles.includes('PARENT')}
          />{/key}
        <HeldItemsSection memberId={member.id} />
        {#key member.id}<MemberAbsencesSection memberId={member.id} />{/key}
        {#key member.id}<MyFeesSection memberId={member.id} history />{/key}
      {/if}

      {#if policy.canLinkGuardian(member)}
        <SectionHeading title="Erziehungsberechtigte" />
        <GuardianLinker {member} {model} />
      {/if}

      {#if mayInviteLogin || (invited && member.active)}
        <SectionHeading title="Zugang" />
        {#if mayInviteLogin}
          <p class="muted small">
            Ohne eigenen Login: Erziehungsberechtigte bekommen die Nachrichten.{member.email
              ? ''
              : ' Für einen Login zuerst unter „Bearbeiten“ eine E-Mail eintragen.'}
          </p>
        {:else if invited && member.active}
          <p class="muted small">Noch nicht angemeldet. Der Link in der Einladung gilt nur eine Zeit lang.</p>
        {/if}
      {/if}
    </Detail>
  {/snippet}
</AsyncView>
