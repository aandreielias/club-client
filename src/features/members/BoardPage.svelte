<script lang="ts">
  import SectionHeading from '../../ui/SectionHeading.svelte';
  /** Board size warnings (too few people, an even number): shown in red. */
  const SIZE_WARNINGS = ['board.too-small', 'board.even'];
  import { bus, permissions, session } from '../../lib/container';
  import RecordLink from '../../ui/RecordLink.svelte';
  import { CONFIRM, TOAST, WINDOW_OPEN } from '../../channels';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { OFFICES_CHANGED } from './events';
  import AsyncView from '../../ui/AsyncView.svelte';
  import Button from '../../ui/Button.svelte';
  import ErrorNote from '../../ui/ErrorNote.svelte';
  import Icon from '../../ui/Icon.svelte';
  import Page from '../../ui/Page.svelte';
  import Tag from '../../ui/Tag.svelte';
  import { BoardModel } from './BoardModel.svelte';
  import { boardWarning } from './messages';
  import type { Office } from './MembersApi';
  import { boardSettings, memberPolicy as policy, membersApi, memberTabs } from './services';
  import PageTabs from '../../ui/PageTabs.svelte';

  /** Vorstand and Rechnungsprüfer: who holds which function, until when. */
  const model = new BoardModel(membersApi);
  void model.load();

  const today = session.clock.today();
  useBus(bus, OFFICES_CHANGED, () => void model.load());

  async function end(o: Office) {
    const ok = await bus.request(CONFIRM, {
      title: 'Funktion beenden?',
      message: `${o.name} ist ab heute nicht mehr ${boardSettings.label(o.office)}.${boardSettings.isBoard(o.office) ? ' Die Vorstandsrolle endet mit der letzten Funktion im Vorstand.' : ''}`,
      confirmLabel: 'Beenden',
      danger: true,
    });
    if (!ok || !(await model.end(o.id))) return;
    bus.publish(TOAST, { text: 'Funktion beendet.' });
    if (o.memberId === session.member.id) await session.loadMe();
  }
</script>

{#snippet list(offices: Office[], empty: string)}
  <ul class="rows offices">
    {#each offices as o (o.id)}
      <li>
        <span class="function">{boardSettings.label(o.office)}</span>
        <span class="holder"
          ><RecordLink kind="member" id={o.memberId} allowed={permissions.canSeeMember(o.memberId)}>{o.name}</RecordLink>{#if o.coopted}
            <Tag tone="orange">Kooptiert</Tag>{/if}</span
        >
        <span class="term muted small"
          >{session.format.date(o.startsOn)} bis {session.format.date(o.termEndsOn)}{#if o.startsOn > today}
            <Tag>Beginnt später</Tag>{/if}</span
        >
        {#if policy.canManageOffices()}
          <span class="end"><Button size="sm" busy={model.endAction.busy} onclick={() => end(o)}>Beenden</Button></span>
        {/if}
      </li>
    {:else}
      <li class="muted">{empty}</li>
    {/each}
  </ul>
{/snippet}

<Page title="Vorstand">
  {#snippet actions()}
    <PageTabs name="members-tabs" tabs={memberTabs()} current="/board" />
    {#if policy.canManageOffices()}
      <Button variant="primary" icon="add" onclick={() => bus.publish(WINDOW_OPEN, { kind: 'office-assign', id: '-' })}>Funktion vergeben</Button>
    {/if}
  {/snippet}
  <AsyncView resource={model.board}>
    {#snippet children(board)}
      {#if board.warnings.length}
        <ul class="warnings">
          {#each board.warnings as code (code)}<li class:danger={SIZE_WARNINGS.includes(code)}>
              <Icon name="alert" small />
              {boardWarning(code, boardSettings.value)}
            </li>{/each}
        </ul>
      {/if}
      <SectionHeading title="Vorstandsfunktionen" />
      {@render list(
        board.offices.filter((o) => boardSettings.isBoard(o.office)),
        'Noch keine Funktionen eingetragen.',
      )}
      <SectionHeading title="Weitere Funktionen" />
      {@render list(
        board.offices.filter((o) => !boardSettings.isBoard(o.office)),
        'Noch keine Rechnungsprüfer:innen oder weiteren Funktionen eingetragen.',
      )}
      <ErrorNote error={model.endAction.error} />
    {/snippet}
  </AsyncView>
</Page>

<style>
  .offices {
    margin: 0 0 var(--space-md);
  }
  .offices li {
    display: grid;
    grid-template-columns: 10rem minmax(0, 1fr) auto auto;
    gap: var(--space-md);
  }
  .function {
    font-weight: var(--font-weight-medium);
  }
  .warnings {
    display: grid;
    gap: var(--space-xs);
    margin: 0 0 var(--space-md);
    padding: 0;
    list-style: none;
    color: var(--color-warning);
  }
  .warnings .danger {
    color: var(--color-danger);
  }
  /* Phones: function, holder and term stacked, the button on the right. */
  :global([data-layout='compact']) .offices li {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'function end' 'holder end' 'term end';
    gap: 0 var(--space-md);
    padding: var(--space-xs) 0;
  }
  :global([data-layout='compact']) .function {
    grid-area: function;
  }
  :global([data-layout='compact']) .holder {
    grid-area: holder;
  }
  :global([data-layout='compact']) .term {
    grid-area: term;
  }
  :global([data-layout='compact']) .end {
    grid-area: end;
    align-self: center;
  }
</style>
