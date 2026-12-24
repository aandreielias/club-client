<script lang="ts">
  import { openTab } from '../lib/window/openTab';
  import { settings } from '../settings';
  import { backStack, bus, permissions, session } from '../lib/container';
  import RecordLink from './RecordLink.svelte';
  import { TOAST } from '../channels';
  import { FILES_CHANGED } from '../features/files/events';
  import { ITEM_CHANGED } from '../features/inventory/events';
  import { useBus } from '../lib/bus/useBus.svelte';
  import { LIVE_RESYNC } from '../lib/live/LiveUpdates.svelte';
  import { LinksModel } from '../lib/links/LinksModel.svelte';
  import { placeName, type FileRef } from '../lib/links/model';
  import Button from './Button.svelte';
  import ErrorNote from './ErrorNote.svelte';
  import SectionHeading from './SectionHeading.svelte';
  import SearchSelect from './SearchSelect.svelte';
  import Tag from './Tag.svelte';
  import { recordDrop } from './recordDrop';

  /**
   * "Benötigt" (inventory items with quantity) and "Dateien" of an appointment or task, shared by
   * both detail views. Deleted items and files stay listed in red under their last name.
   */
  let { model, editable }: { model: LinksModel; editable: boolean } = $props();

  // Renamed or deleted items and files show up without a reload; changes to other items and files fetch nothing.
  const reload = () => !model.save.busy && void model.load();
  useBus(bus, ITEM_CHANGED, ({ data }) => model.links.value?.needs.some((n) => n.itemId === data.itemId) && reload());
  useBus(bus, FILES_CHANGED, ({ data }) => {
    const files = model.links.value?.files ?? [];
    if (files.some((f) => (data.fileId ? f.id === data.fileId : f.folderId === data.folderId))) reload();
  });
  useBus(bus, LIVE_RESYNC, () => reload());

  async function download(file: FileRef) {
    try {
      await openTab(model.downloadUrl(file));
    } catch {
      bus.publish(TOAST, { text: 'Die Datei lässt sich gerade nicht öffnen.' });
    }
  }

  // Each add, remove and quantity is saved at once; the open picker closes with Escape.
  let adding = $state<'items' | 'files' | null>(null);
  backStack.while(
    () => adding !== null,
    () => (adding = null),
  );
  function add(list: 'items' | 'files') {
    adding = list;
    if (list === 'items') void model.items.load();
  }
  function setQuantity(itemId: string, quantity: number) {
    if (LinksModel.quantityError(quantity)) bus.publish(TOAST, { text: `Menge: ${LinksModel.quantityError(quantity)}.` });
    else void model.change(() => model.needs.forEach((n) => n.itemId === itemId && (n.quantity = quantity)));
  }

  // Items and files dragged in from a list, the other pane or a name (record windows: `item`, `folderId:fileId`).
  function dropItem(itemId: string, name: string) {
    void model.items.load().then(() =>
      model.change(() => {
        model.addItem(itemId);
        if (!model.needs.some((n) => n.itemId === itemId)) bus.publish(TOAST, { text: `„${name}“ ist nicht im Inventar.` });
      }),
    );
  }
  function dropFile(id: string, name: string) {
    void model.change(async () => {
      if (!(await model.dropFile(id.slice(id.indexOf(':') + 1), name))) bus.publish(TOAST, { text: `„${name}“ lässt sich hier nicht anhängen.` });
    });
  }
</script>

{#snippet heading(title: string, list: 'items' | 'files')}
  <SectionHeading {title}>
    {#snippet actions()}
      {#if editable && adding !== list}<Button size="sm" variant="ghost" icon="add" onclick={() => add(list)}>Hinzufügen</Button>{/if}
    {/snippet}
  </SectionHeading>
  {#if adding === list}
    <div class="add">
      {#if list === 'items'}
        <SearchSelect
          search={(q) => model.findItems(q).map((o) => ({ value: o.id, label: o.label }))}
          onpick={(id) => void model.change(() => model.addItem(id))}
          placeholder={model.items.loading ? 'Inventar wird geladen' : 'Gegenstand suchen und hinzufügen'}
          emptyText={model.items.value?.length === 0 ? 'Das Inventar ist leer.' : 'Kein passender Gegenstand.'}
          aria-label="Gegenstand hinzufügen"
        />
      {:else}
        <SearchSelect
          search={async (q) => (await model.findFiles(q)).map((o) => ({ value: o.id, label: o.label }))}
          onpick={(id) => void model.change(() => model.addFile(id))}
          debounceMs={settings.links.searchDebounceMs}
          placeholder="Datei suchen und hinzufügen"
          emptyText="Keine passende Datei."
          aria-label="Datei hinzufügen"
        />
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet remove(name: string, drop: () => void)}
  <Button size="sm" variant="ghost" icon="close" tooltip="{name} entfernen" disabled={model.save.busy} onclick={() => void model.change(drop)} />
{/snippet}

{#if model.links.value === undefined && !model.links.error}
  <span class="skeleton slot" aria-busy="true" aria-label="Laden"></span>
{:else if model.links.value}
  {@const links = model.links.value}
  {#if links.needs.length || editable}
    <div class="stack drop" {@attach editable && recordDrop(['item'], (ref) => dropItem(ref.id, ref.title))}>
      {@render heading('Benötigt', 'items')}
      {#if links.needs.length}
        <ul class="entries">
          {#each links.needs as need (need.itemId)}
            <li class="need" class:deleted={need.deleted}>
              <span class="name">
                <!-- Members see what is needed; only admin, board and coaches open the inventory. -->
                <RecordLink kind="item" id={need.itemId} allowed={!need.deleted && permissions.isPrivileged} hint="Gegenstand öffnen"
                  >{need.name}</RecordLink
                >
              </span>
              {#if need.deleted}<Tag tone="danger">Gelöscht</Tag>{:else}<span></span>{/if}
              <!-- Amount, then where the items are, right-aligned below it. -->
              <span class="amount">
                <span>
                  {#if editable}
                    <input
                      class="quantity"
                      type="number"
                      min="1"
                      max={settings.links.maxQuantity}
                      aria-label="Menge {need.name}"
                      value={need.quantity}
                      onchange={(e) => setQuantity(need.itemId, e.currentTarget.valueAsNumber)}
                    />
                  {:else}<span class="quantity-text">{need.quantity}</span>{/if}
                  {#if need.stock !== null}<span class="stock" class:short={LinksModel.short(need)}>von {need.stock} im Inventar</span>{/if}
                </span>
                {#if need.places?.length}
                  <span class="places muted">
                    {#each need.places as place, i (i)}
                      <span class="place">
                        {#if place.kind === 'LOCATION' && place.id && place.name}<RecordLink kind="location" id={place.id}>{place.name}</RecordLink>
                        {:else if place.kind === 'PERSON' && place.id === session.member.id}<strong>bei dir</strong>
                        {:else if place.kind === 'PERSON' && place.id && place.name}<RecordLink
                            kind="member"
                            id={place.id}
                            allowed={permissions.canSeeMember(place.id)}
                            hint="Profil öffnen">{place.name}</RecordLink
                          >
                        {:else}{placeName(place)}{/if}
                        {place.quantity}
                      </span>
                    {/each}
                  </span>
                {/if}
              </span>
              {#if editable}{@render remove(need.name, () => model.removeItem(need.itemId))}{/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">Nichts eingetragen.</p>
      {/if}
    </div>
  {/if}
  {#if links.files.length || editable}
    <div class="stack drop" {@attach editable && recordDrop(['file'], (ref) => dropFile(ref.id, ref.title))}>
      {@render heading('Dateien', 'files')}
      {#if links.files.length}
        <ul class="entries">
          {#each links.files as file (file.id)}
            <li class="file" class:deleted={file.deleted}>
              {#if file.deleted}
                <span class="name">{file.name}</span>
                <Tag tone="danger">Gelöscht</Tag>
              {:else}
                <span class="name"><RecordLink kind="file" id="{file.folderId}:{file.id}" hint="Vorschau öffnen">{file.name}</RecordLink></span>
                <Button size="sm" variant="ghost" icon="download" onclick={() => download(file)} tooltip="{file.name} herunterladen" />
              {/if}
              {#if editable}{@render remove(file.name, () => model.removeFile(file.id))}{/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">Keine Dateien.</p>
      {/if}
    </div>
  {/if}
  <ErrorNote error={model.save.error ?? model.items.error} />
{:else}
  <ErrorNote error={model.links.error} />
{/if}

<style>
  .entries {
    display: grid;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 5rem minmax(0, 10rem) auto;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--control-height);
    padding: 2px 0;
    border-bottom: 1px solid var(--color-border);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .deleted .name {
    color: var(--color-danger);
  }
  .quantity,
  .quantity-text {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .stock {
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }
  .stock.short {
    color: var(--color-danger);
  }
  li.file {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
  li.need {
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    align-items: start;
    padding: var(--space-xs) 0;
  }
  li.need .name {
    align-self: center;
  }
  .amount {
    display: grid;
    justify-items: end;
    gap: 2px;
    text-align: right;
  }
  .places {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0 var(--space-sm);
    font-size: var(--font-size-small);
  }
  .place + .place::before {
    content: '·';
    margin-right: var(--space-sm);
  }
  .add {
    max-width: var(--layout-field-width);
  }
  .drop {
    border-radius: var(--radius-sm);
  }
</style>
