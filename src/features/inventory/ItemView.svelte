<script lang="ts">
  import { backStack, bus, commands, permissions, session } from '../../lib/container';
  import { useCommands } from '../../lib/keyboard/useCommands.svelte';
  import { useRecordActions } from '../../lib/actions/useRecordActions.svelte';
  import RecordActionButtons from '../../ui/RecordActionButtons.svelte';
  import { itemActions } from './actions';
  import { DetailController, EditSession } from '../../lib/detail/DetailController.svelte';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { Resource } from '../../lib/state/Resource.svelte';
  import type { WindowHandle } from '../../lib/window/WindowService.svelte';
  import AsyncView from '../../ui/AsyncView.svelte';
  import SectionHeading from '../../ui/SectionHeading.svelte';
  import Button from '../../ui/Button.svelte';
  import Detail from '../../ui/Detail.svelte';
  import Tag from '../../ui/Tag.svelte';
  import { tooltip } from '../../ui/tooltip';
  import { APPOINTMENTS_CHANGED } from '../calendar/events';
  import { TASK_CHANGED } from '../tasks/events';
  import { ITEM_CHANGED } from './events';
  import { ItemForm } from './ItemForm.svelte';
  import ItemEditor from './ItemEditor.svelte';
  import Icon from '../../ui/Icon.svelte';
  import RecordLink from '../../ui/RecordLink.svelte';
  import { placeName } from './model';
  import StockEditor from './StockEditor.svelte';
  import { StockForm } from './StockForm.svelte';
  import { inventoryApi } from './services';

  /** One inventory item; edit and delete for admin, board and coaches. Window and page. */
  let { id, handle, onclosed }: { id: string; handle?: WindowHandle; onclosed?: () => void } = $props();

  // svelte-ignore state_referenced_locally
  const view = new DetailController(bus, handle, onclosed);
  const edit = new EditSession<ItemForm>(bus, backStack);
  const stockEdit = new EditSession<StockForm>(bus, backStack);
  // svelte-ignore state_referenced_locally
  const item = new Resource(() => inventoryApi.get(id));
  // svelte-ignore state_referenced_locally
  const uses = new Resource(() => inventoryApi.uses(id));
  void item.load();
  void uses.load();

  view.title(() => item.value?.name);
  // Lists elsewhere change what needs this item.
  useBus(bus, [APPOINTMENTS_CHANGED, TASK_CHANGED], () => void uses.load());
  view.watch(ITEM_CHANGED, (data) => data.itemId === id, {
    deleted: 'Dieser Gegenstand wurde gelöscht.',
    busy: () => edit.save.busy || stockEdit.save.busy,
    changed: () => !edit.editing && !stockEdit.editing && void item.load(),
  });

  async function submit() {
    // The answer is the saved item, so no reload is needed.
    await edit.submit(async (form) => item.set(await inventoryApi.update(id, form.toPatch())), 'Gegenstand gespeichert.');
  }

  async function submitStock() {
    await stockEdit.submit(async (form) => item.set(await inventoryApi.setStock(id, form.toInput())), 'Bestand gespeichert.');
  }

  const act = useRecordActions(
    commands,
    itemActions,
    () => (edit.form || stockEdit.form ? null : item.value),
    () => view.leave(),
  );
  useCommands(commands, {
    'record.edit': { run: () => item.value && edit.edit(ItemForm.edit(item.value)), when: () => act.has('record.edit') },
    'item.stock': { run: () => item.value && stockEdit.edit(new StockForm(item.value.stock)), when: () => act.has('item.stock') },
  });
</script>

<AsyncView resource={item}>
  {#snippet children(value)}
    <Detail title={edit.form ? 'Gegenstand bearbeiten' : value.name}>
      {#snippet actions()}
        <RecordActionButtons actions={act} except={['item.stock']} />
      {/snippet}
      {#snippet meta()}
        {#if !edit.form && value.category}<Tag tone="gray">{value.category}</Tag>{/if}
      {/snippet}

      {#if edit.form}
        <div class="editing" {@attach edit.track}>
          <ItemEditor form={edit.form} action={edit.save} submitLabel="Speichern" oncancel={() => edit.cancel()} onsubmit={submit} />
        </div>
      {:else}
        <dl class="props">
          <dt>Bestand</dt>
          <dd>{value.quantity}</dd>
          <dt>Geändert</dt>
          <dd>{session.format.dateTime(value.updatedAt)}</dd>
        </dl>
        {#if value.description}<p class="prose">{value.description}</p>{/if}

        <SectionHeading title="Wo ist es?">
          {#snippet actions()}
            {#if !stockEdit.form && permissions.isPrivileged}
              <Button size="sm" variant="ghost" onclick={() => stockEdit.edit(new StockForm(value.stock))} tooltip="Auf Orte und Personen verteilen"
                >Bearbeiten</Button
              >
            {/if}
          {/snippet}
        </SectionHeading>
        {#if stockEdit.form}
          <div class="editing" {@attach stockEdit.track}>
            <StockEditor form={stockEdit.form} action={stockEdit.save} oncancel={() => stockEdit.cancel()} onsubmit={submitStock} />
          </div>
        {:else if value.stock.length}
          <ul class="rows stock">
            {#each value.stock as place, i (i)}
              <li>
                <Icon name={place.kind === 'PERSON' ? 'account' : 'location'} small />
                {#if place.kind === 'LOCATION' && place.id && place.name}
                  <RecordLink kind="location" id={place.id}>{place.name}</RecordLink>
                {:else if place.kind === 'PERSON' && place.id && place.name}
                  <RecordLink kind="member" id={place.id} allowed={permissions.canSeeMember(place.id)}>{place.name}</RecordLink>
                {:else}
                  <span class:muted={place.kind === 'NONE'} class:inactive={place.kind !== 'NONE'}>{placeName(place)}</span>
                {/if}
                <span class="count">{place.quantity}</span>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="empty">Kein Bestand.</p>
        {/if}

        <SectionHeading title="Benötigt für" />
        <AsyncView resource={uses}>
          {#snippet children(list)}
            {#if list.length}
              <ul class="rows">
                {#each list as use (use.kind + use.id)}
                  <li>
                    <button
                      type="button"
                      class="link-button"
                      onclick={() => view.open(use.kind === 'APPOINTMENT' ? 'appointment' : 'task', use.id)}
                      {@attach tooltip(use.kind === 'APPOINTMENT' ? 'Termin öffnen' : 'Aufgabe öffnen')}
                    >
                      <span class="ellipsis">{use.title}</span>
                      <span class="muted"
                        >{use.kind === 'APPOINTMENT' ? 'Termin' : 'Aufgabe'}{use.at ? `, ${session.format.dateTime(use.at)}` : ''}</span
                      >
                      <span class="quantity" class:short={use.quantity > value.quantity}>{use.quantity}</span>
                    </button>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="empty">Kein kommender Termin und keine offene Aufgabe braucht diesen Gegenstand.</p>
            {/if}
          {/snippet}
        </AsyncView>
      {/if}
    </Detail>
  {/snippet}
</AsyncView>

<style>
  .editing {
    display: contents;
  }
  .quantity {
    min-width: 4rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .short {
    color: var(--color-danger);
  }
  .stock li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 4rem;
    gap: var(--space-sm);
    padding: 2px var(--space-xs);
  }
  .count {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .inactive {
    color: var(--color-danger);
  }
</style>
