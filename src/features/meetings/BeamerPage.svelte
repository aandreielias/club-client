<script lang="ts">
  import { renderSVG } from 'uqr';
  import { bus, session, store } from '../../lib/container';
  import { APP_ERROR } from '../../channels';
  import { useBus } from '../../lib/bus/useBus.svelte';
  import { Resource } from '../../lib/state/Resource.svelte';
  import { settings } from '../../settings';
  import type { PageProps } from '../Feature';
  import { beamerScene, neighbourItem } from './beamer';
  import { MEETING_CHANGED, RESOLUTION_CHANGED } from './events';
  import { CHOICE_LABELS, MAJORITY_LABELS, RESULT_LABELS, STATUS_LABELS } from './model';
  import { meetingsApi } from './services';

  /** The room's screen (beamer), outside the app's frame: big type, no names, follows the meeting live. */
  let { params }: PageProps = $props();
  const id = $derived(params.id);
  const DARK_KEY = 'beamer.dark';

  const beamer = new Resource(() => meetingsApi.beamer(id));
  void beamer.load();
  useBus(bus, [MEETING_CHANGED, RESOLUTION_CHANGED], () => void beamer.load());

  const b = $derived(beamer.value);
  const scene = $derived(b ? beamerScene(b) : null);
  const format = session.format;
  // The meeting in the app, for members to open on their phones.
  const qr = $derived(renderSVG(`${location.origin}${location.pathname}#/meetings/${id}`, { border: 2, whiteColor: '#fff', blackColor: '#000' }));

  let dark = $state(store.get<boolean>(DARK_KEY) ?? false);
  let idle = $state(false);
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  function wake() {
    idle = false;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => (idle = true), settings.meetings.beamerCursorMs);
  }

  async function step(direction: 1 | -1) {
    const next = b && neighbourItem(b, direction);
    if (!b?.canManage || b.status !== 'OPEN' || !next) return;
    try {
      await meetingsApi.setCurrentItem(b.id, next);
      await beamer.load();
    } catch (error) {
      bus.publish(APP_ERROR, error);
    }
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'f' || event.key === 'F') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else if (event.key === 'd' || event.key === 'D') {
      dark = !dark;
      store.set(DARK_KEY, dark);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === ' ') void step(1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') void step(-1);
    else return;
    event.preventDefault();
  }

  // Keep the screen on while it shows; the browser drops the lock when the tab is hidden, so ask again on return.
  $effect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = () => {
      if (document.visibilityState === 'visible')
        void navigator.wakeLock
          ?.request('screen')
          .then((l) => (lock = l))
          .catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    wake();
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
      clearTimeout(idleTimer);
    };
  });
</script>

<svelte:window {onkeydown} onpointermove={wake} />
<svelte:head><title>{b?.title ?? 'Sitzung'}</title></svelte:head>

<div class="beamer" class:dark class:idle>
  {#if !b || !scene}
    <p class="muted">{beamer.error ? 'Diese Sitzung gibt es nicht oder du siehst sie nicht.' : 'Laden …'}</p>
  {:else}
    <header>
      <span>{b.title}</span>
      {#if b.status === 'OPEN'}
        <span>Anwesend {b.present} von {b.electorate} · {b.quorate ? 'beschlussfähig' : 'nicht beschlussfähig'}</span>
      {/if}
    </header>

    {#if scene.kind === 'agenda'}
      <main class="agenda">
        <div>
          <h1>{b.title}</h1>
          <p class="muted">
            {format.detailRange(b.startsAt, b.endsAt, session.clock.localDate(b.startsAt) === session.clock.localDate(b.endsAt))}
            {#if b.online}· Videokonferenz in der App{:else if b.location}· {b.location}{/if}
          </p>
          <ol>
            {#each b.items as item (item.id)}<li>{item.title}</li>{/each}
          </ol>
        </div>
        <!-- Generated locally by uqr from the app's own link: only rects, no user markup. -->
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        <div class="qr" role="img" aria-label="QR-Code zur Sitzung in der App">{@html qr}</div>
      </main>
    {:else if scene.kind === 'ended'}
      <main class="center">
        <h1>{b.title}</h1>
        <p class="muted">{STATUS_LABELS[b.status]}</p>
      </main>
    {:else}
      {@const vote = scene.item.vote}
      <main>
        <p class="muted">TOP {scene.number}</p>
        <h1>{scene.item.title}</h1>
        {#if vote && scene.kind !== 'item'}
          <p class="muted">{MAJORITY_LABELS[vote.majority]}{vote.voteMode === 'HAND' ? ' · per Handzeichen' : ''}</p>
          {#if scene.kind === 'vote'}
            <p class="big">
              {vote.voteMode === 'APP' ? `${vote.ballots} von ${vote.presentVoters} haben abgestimmt` : 'Abstimmung läuft'}
            </p>
          {:else}
            <p class="big">{vote.result ? RESULT_LABELS[vote.result] : ''}</p>
            <p class="counts">
              {CHOICE_LABELS.YES}
              {vote.yes ?? 0} · {CHOICE_LABELS.NO}
              {vote.no ?? 0} · {CHOICE_LABELS.ABSTAIN}
              {vote.abstain ?? 0}
            </p>
          {/if}
        {:else if vote?.text}
          <p class="text">{vote.text}</p>
        {:else if scene.item.note}
          <p class="text">{scene.item.note}</p>
        {/if}
      </main>
    {/if}
  {/if}
</div>

<style>
  .beamer {
    min-height: 100vh;
    display: grid;
    grid-template-rows: auto 1fr;
    padding: var(--space-xxl);
    background: var(--color-background);
    color: var(--color-text);
    font-size: clamp(1.25rem, 2.2vw, 2.25rem);
    line-height: 1.3;
  }
  /* Light text on dark for dim rooms (D). */
  .dark {
    background: var(--color-text);
    color: var(--color-background);
  }
  .idle {
    cursor: none;
  }
  header {
    display: flex;
    justify-content: space-between;
    gap: var(--space-lg);
    opacity: 0.7;
  }
  main {
    align-self: center;
  }
  h1 {
    margin: 0 0 var(--space-md);
    font-family: var(--font-display);
    font-weight: var(--font-display-weight);
    text-transform: var(--font-display-transform);
    letter-spacing: var(--font-display-tracking);
    font-size: clamp(2.5rem, 5.5vw, 5.5rem);
    line-height: 1.1;
  }
  .muted {
    opacity: 0.7;
    margin: 0 0 var(--space-md);
  }
  .big {
    font-size: clamp(2rem, 4.5vw, 4.5rem);
    font-weight: var(--font-weight-bold);
    margin: var(--space-lg) 0 var(--space-md);
  }
  .counts {
    font-variant-numeric: tabular-nums;
    margin: 0;
  }
  .text {
    white-space: pre-line;
    max-width: 60ch;
  }
  .agenda {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--space-xxl);
    align-items: center;
  }
  ol {
    margin: var(--space-lg) 0 0;
    display: grid;
    gap: var(--space-sm);
  }
  .qr {
    width: clamp(10rem, 18vw, 18rem);
  }
  .qr :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }
  .center {
    text-align: center;
  }
</style>
