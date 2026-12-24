<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';
  import type { ListFilter, ListModel } from '../lib/list/ListModel.svelte';
  import type { MenuEntry } from '../lib/overlay/ContextMenuService.svelte';
  import Button from './Button.svelte';
  import ChoiceGroup from './ChoiceGroup.svelte';
  import { openMenuAt } from './contextMenu';
  import Icon from './Icon.svelte';
  import Select from './Select.svelte';
  import Toolbar from './Toolbar.svelte';

  /**
   * Toolbar of a ListModel: `leading` (page-specific filters), search, the time segment, one "Filter" menu with
   * every other filter and the active ones as removable chips on the left; `actions` (and sorting where asked) on the right.
   */
  let {
    model,
    leading,
    actions,
    sort = false,
  }: {
    model: ListModel<T>;
    leading?: Snippet;
    actions?: Snippet;
    /** Sort select for views without column headers (gallery, board); tables sort by their headers and show it only on phones (no headers there). */
    sort?: boolean;
  } = $props();

  const uid = $props.id();
  const sortOptions = $derived(model.columns.filter((c) => c.sortable !== false).map((c) => ({ value: c.key, label: c.label })));
  const segments = $derived(model.filterDefinitions.filter((f) => f.kind === 'segment'));
  const others = $derived(model.filterDefinitions.filter((f) => f.kind !== 'segment'));
  const options = (filter: ListFilter<T>) => filter.options?.(model.data.value ?? []) ?? [];
  const chosen = (filter: ListFilter<T>) => (model.filters[filter.key] ?? '').split(',').filter(Boolean);

  /** All filters in one menu: a disabled heading per filter, its choices below, the chosen ones ticked. */
  function filterEntries(): MenuEntry[] {
    return others.flatMap((filter): MenuEntry[] => {
      const value = model.filters[filter.key] ?? '';
      if (filter.kind === 'toggle')
        return [
          { separator: true },
          { label: filter.label, icon: value ? 'check' : undefined, run: () => model.setFilter(filter.key, value ? '' : '1') },
        ];
      const choices = options(filter);
      if (!choices.length) return [];
      const picked = chosen(filter);
      const pick = (v: string) =>
        filter.kind === 'multi'
          ? model.setFilter(filter.key, (picked.includes(v) ? picked.filter((p) => p !== v) : [...picked, v]).join(','))
          : model.setFilter(filter.key, value === v ? '' : v);
      return [
        { separator: true },
        { label: filter.label, disabled: true, run: () => undefined },
        ...choices.map((o) => ({ label: o.label, icon: picked.includes(o.value) ? ('check' as const) : undefined, run: () => pick(o.value) })),
      ];
    });
  }

  /** The filters in effect as removable chips (also one on by default, like "Nur meine"). */
  function chips(): { key: string; label: string; remove: () => void }[] {
    return others.flatMap((filter) => {
      if (filter.kind === 'toggle')
        return model.filters[filter.key] ? [{ key: filter.key, label: filter.label, remove: () => model.setFilter(filter.key, '') }] : [];
      const picked = chosen(filter);
      return picked.map((v) => ({
        key: `${filter.key}:${v}`,
        label: options(filter).find((o) => o.value === v)?.label ?? v,
        remove: () => model.setFilter(filter.key, filter.kind === 'multi' ? picked.filter((p) => p !== v).join(',') : ''),
      }));
    });
  }
</script>

<Toolbar>
  {#snippet start()}
    {@render leading?.()}
    {#if model.searchable}
      <label class="search">
        <Icon name="search" small />
        <input
          type="search"
          bind:value={model.search}
          placeholder="Suchen"
          aria-label="Suchen"
          onkeydown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
      </label>
    {/if}
    {#each segments as filter (filter.key)}
      <ChoiceGroup
        name="{filter.key}-{uid}"
        label={filter.label}
        size="sm"
        options={filter.options?.([]) ?? []}
        bind:value={() => model.filters[filter.key] ?? '', (value) => value && model.setFilter(filter.key, value)}
      />
    {/each}
    {#if filterEntries().length}
      <Button icon="filter" onclick={(e) => openMenuAt(e.currentTarget, filterEntries())} tooltip="Filter wählen">Filter</Button>
    {/if}
    {#each chips() as chip (chip.key)}
      <Button pressed icon="close" onclick={chip.remove} tooltip="Filter entfernen">{chip.label}</Button>
    {/each}
    {#if model.activeFilters > 0}
      <Button variant="ghost" onclick={() => model.reset()}>Zurücksetzen</Button>
    {/if}
  {/snippet}
  {#snippet end()}
    {#if sortOptions.length}
      <span class="sort" class:always={sort}>
        <Select
          inline
          aria-label="Sortieren nach"
          value={model.sort.key}
          options={sortOptions}
          onchange={(key) => model.setSort({ key, dir: model.sort.dir })}
        />
        <Button
          variant="ghost"
          icon="sort"
          onclick={() => model.setSort({ key: model.sort.key, dir: model.sort.dir === 'asc' ? 'desc' : 'asc' })}
          tooltip={model.sort.dir === 'asc' ? 'Aufsteigend, umkehren' : 'Absteigend, umkehren'}
        />
      </span>
    {/if}
    {@render actions?.()}
  {/snippet}
</Toolbar>

<style>
  .search {
    position: relative;
    display: block;
    width: 14rem;
  }
  .search :global(.icon) {
    position: absolute;
    top: 50%;
    left: var(--space-sm);
    translate: 0 -50%;
    color: var(--color-text-faint);
    pointer-events: none;
  }
  .search input {
    padding-left: calc(var(--space-xl) + var(--space-xs));
  }
  .sort {
    display: none;
    gap: var(--space-xs);
  }
  .sort.always,
  :global([data-layout='compact']) .sort {
    display: flex;
  }
  :global([data-layout='compact']) .search {
    width: 100%;
  }
</style>
