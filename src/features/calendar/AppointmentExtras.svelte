<script lang="ts">
  import SectionHeading from '../../ui/SectionHeading.svelte';
  import { settings } from '../../settings';
  import { bus } from '../../lib/container';
  import { TOAST } from '../../channels';
  import { Action } from '../../lib/state/Action.svelte';
  import { Resource } from '../../lib/state/Resource.svelte';
  import Button from '../../ui/Button.svelte';
  import ChoiceGroup from '../../ui/ChoiceGroup.svelte';
  import EditorForm from '../../ui/EditorForm.svelte';
  import Field from '../../ui/Field.svelte';
  import Tag from '../../ui/Tag.svelte';
  import { SET_PATTERN, type Appointment } from './model';
  import { appointmentTypes, calendarApi } from './services';

  /** The type's plan block and/or opponent, home/away and sets (types with a result); everyone who sees it reads, who may edit it writes. */
  let { appointment, editable }: { appointment: Appointment; editable: boolean } = $props();

  // svelte-ignore state_referenced_locally
  const extras = new Resource(() => calendarApi.extras(appointment.id));
  void extras.load();
  const save = new Action();
  const type = $derived(appointmentTypes.get(appointment.type));
  const isMatch = $derived(!!type?.hasResult || !!extras.value?.opponent || !!extras.value?.sets.length);
  /** Types without a plan block still show text written before (the type changed). */
  const offered = $derived(isMatch || !!type?.planLabel || !!extras.value?.content);
  const planLabel = $derived(type?.planLabel ?? 'Inhalt');

  let editing = $state(false);
  let content = $state('');
  let opponent = $state('');
  let home = $state<'home' | 'away' | ''>('');
  let sets = $state<string[]>([]);
  const PLACES = [
    { value: 'home', label: 'Heim' },
    { value: 'away', label: 'Auswärts' },
  ] as const;

  function edit() {
    const x = extras.value;
    content = x?.content ?? '';
    opponent = x?.opponent ?? '';
    home = x?.home == null ? '' : x.home ? 'home' : 'away';
    sets = [...(x?.sets ?? [])];
    editing = true;
  }

  const invalidSet = $derived(sets.some((s) => s.trim() && !SET_PATTERN.test(s.trim())));

  async function submit() {
    if (invalidSet) return;
    const saved = await save.attempt(() =>
      calendarApi.setExtras(appointment.id, {
        content: content.trim() || null,
        opponent: opponent.trim() || null,
        home: home === '' ? null : home === 'home',
        sets: sets.map((s) => s.trim()).filter(Boolean),
      }),
    );
    if (saved) {
      extras.set(saved);
      editing = false;
      bus.publish(TOAST, { text: 'Gespeichert.' });
    }
  }
</script>

{#if extras.value === undefined && !extras.error}
  <span class="skeleton slot" aria-busy="true" aria-label="Laden"></span>
{:else if extras.value && offered && (editing || editable || extras.value.content || extras.value.opponent || extras.value.sets.length)}
  <SectionHeading title={isMatch ? 'Spiel' : planLabel} />
  {#if editing}
    <EditorForm action={save} submitLabel="Speichern" onsubmit={submit} oncancel={() => (editing = false)}>
      {#if isMatch}
        <div class="grid-2">
          <Field label="Gegner"><input bind:value={opponent} maxlength={settings.calendar.opponentMaxLength} /></Field>
          <Field label="Spielort" group><ChoiceGroup name="home" label="Spielort" options={PLACES} bind:value={home} /></Field>
        </div>
        <Field label="Sätze" hint="Unsere Punkte zuerst, etwa 25:20." error={invalidSet ? 'Sätze im Format 25:20 angeben.' : undefined}>
          <div class="sets">
            {#each sets as _, i (i)}
              <input bind:value={sets[i]} maxlength="5" class="set" aria-label="Satz {i + 1}" />
            {/each}
            {#if sets.length < 5}<Button size="sm" variant="ghost" icon="add" onclick={() => (sets = [...sets, ''])}>Satz</Button>{/if}
          </div>
        </Field>
      {/if}
      <Field label={isMatch ? 'Notizen' : 'Inhalt'} hint={isMatch ? undefined : 'Übungen, Schwerpunkte, was mitzubringen ist.'}>
        <textarea bind:value={content} rows="4" maxlength={settings.calendar.trainingPlanMaxLength}></textarea>
      </Field>
    </EditorForm>
  {:else}
    {@const x = extras.value}
    {#if isMatch && (x.opponent || x.sets.length)}
      <p>
        {#if x.opponent}{x.home === true ? 'Heim gegen' : x.home === false ? 'Auswärts bei' : 'Gegen'} {x.opponent}{/if}
        {#if x.sets.length}
          <span class="result">{x.setsWon}:{x.setsLost}</span>
          <Tag tone={x.won ? 'green' : 'red'}>{x.won ? 'Gewonnen' : 'Verloren'}</Tag>
          <span class="muted small">({x.sets.join(', ')})</span>
        {/if}
      </p>
    {/if}
    {#if x.content}<p class="prose text">{x.content}</p>{/if}
    {#if editable}<div><Button icon="edit" onclick={edit}>{isMatch ? 'Spiel bearbeiten' : 'Inhalt bearbeiten'}</Button></div>{/if}
  {/if}
{/if}

<style>
  p {
    margin: 0;
  }
  .text {
    white-space: pre-line;
  }
  .sets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    align-items: center;
  }
  .set {
    width: 5rem;
  }
  .result {
    font-weight: var(--font-weight-bold);
    font-variant-numeric: tabular-nums;
  }
</style>
