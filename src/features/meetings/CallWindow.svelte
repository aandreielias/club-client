<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import { innerHeight, innerWidth } from 'svelte/reactivity/window';
  import { commands, motion, preferences, windows } from '../../lib/container';
  import { useCommands } from '../../lib/keyboard/useCommands.svelte';
  import { WindowService } from '../../lib/window/WindowService.svelte';
  import { dragWindow, type Box } from '../../lib/window/windowDrag';
  import { settings } from '../../settings';
  import Button from '../../ui/Button.svelte';
  import ChoiceGroup, { type Choice } from '../../ui/ChoiceGroup.svelte';
  import ErrorNote from '../../ui/ErrorNote.svelte';
  import { tooltip, withKeys } from '../../ui/tooltip';
  import { SELF } from './CallSession.svelte';
  import type { CallLayout, CallPlacement } from './CallService.svelte';
  import { calls } from './services';

  /**
   * The video call as a floating window over the app (never modal): middle, side or bottom like the detail window, at the left
   * edge when the detail window holds the same one, resizable, full screen, minimized to a bar. Phones show it full screen.
   * Minimized, the tiles stay mounted (hidden) so the others are still heard.
   */
  interface Tile {
    id: string;
    name: string;
    stream: MediaStream;
    video: boolean;
    muted: boolean;
  }

  const LAYOUTS: readonly Choice<CallLayout>[] = [
    { value: 'gallery', label: 'Galerie', icon: 'gallery', hint: 'Alle gleich groß' },
    { value: 'speaker', label: 'Sprecher', icon: 'speaker', hint: 'Wer spricht, groß' },
  ];
  const limits = { ...settings.window.resize, minSidePx: settings.meetings.callMinSidePx, minBottomPx: settings.meetings.callMinBottomPx };

  const call = $derived(calls.session);
  const dock = $derived(calls.dock);
  const placements = $derived<Choice<CallPlacement>[]>([
    { value: 'center', label: 'Mitte', icon: 'dockCenter', hint: 'Videokonferenz in die Mitte (beim Ziehen mit Alt: nicht andocken)' },
    { value: 'side', label: 'Seite', icon: 'dockSide', hint: 'Videokonferenz an die Seite' },
    {
      value: 'bottom',
      label: 'Unten',
      icon: 'dockBottom',
      hint: calls.bottomTaken ? 'Unten ist schon das Fenster angedockt' : 'Videokonferenz nach unten',
      disabled: calls.bottomTaken,
    },
  ]);
  const tiles = $derived.by<Tile[]>(() => {
    if (!call) return [];
    const own = call.local
      ? [{ id: SELF, name: 'Du', stream: call.local, video: call.cameraOn && call.local.getVideoTracks().length > 0, muted: !call.micOn }]
      : [];
    const others = call.peers.map((p) => ({
      id: p.memberId,
      name: p.name,
      stream: p.stream,
      video: p.stream.getVideoTracks().length > 0,
      muted: false,
    }));
    return [...own, ...others];
  });
  const featured = $derived(
    calls.layout === 'speaker' ? (tiles.find((t) => t.id === call?.featured) ?? tiles.find((t) => t.id !== SELF) ?? tiles[0]) : undefined,
  );
  const speaker = $derived(tiles.find((t) => t.id === call?.speaking)?.name);
  const viewport = $derived({ width: innerWidth.current ?? 0, height: innerHeight.current ?? 0 });

  let element: HTMLElement | undefined = $state();
  let fullscreen = $state(false);
  const fade = motion.fade;
  /** Measures the middle size (theme value or the browser's) before undocking into it. */
  let probe: HTMLElement | undefined = $state();
  /** The window's box when the dock preview appeared: the preview grows from there. */
  let snapFrom: DOMRect | null = null;

  // A call joined comes up above the open windows (it shares their stacking order).
  $effect(() => {
    if (call) untrack(() => windows.raise(WindowService.CALL));
  });

  // The page makes room for the docked call and the bar (App.svelte, DetailWindow.svelte).
  $effect(() => {
    const root = document.documentElement;
    if (!call) return;
    root.dataset.call = calls.minimized ? 'bar' : dock;
    return () => delete root.dataset.call;
  });

  // A dragged size overrides the theme's; the page margins follow.
  $effect(() => {
    const style = document.documentElement.style;
    for (const [edge, property] of [
      ['side', '--call-side-width'],
      ['bottom', '--call-bottom-height'],
    ] as const) {
      const px = calls.size[edge];
      if (px === null) style.removeProperty(property);
      else style.setProperty(property, `${WindowService.clampSize(edge, px, viewport, limits)}px`);
    }
  });

  // The middle placement is dragged and resized by hand; its position and size must not stick to the docked ones.
  $effect(() => {
    void dock;
    void calls.minimized;
    void fullscreen;
    if (element) element.style.width = element.style.height = element.style.top = element.style.left = '';
  });

  /** The header and the empty space around the tiles drag the window (lib/window/windowDrag), docked ones undock first. */
  function startMove(event: PointerEvent) {
    if (!element || fullscreen || calls.minimized || event.button !== 0) return;
    if ((event.target as Element).closest('button, input, label, figure, .resize') || document.documentElement.dataset.layout === 'compact') return;
    const box = element.getBoundingClientRect();
    // The browser's own resize handle in the bottom right corner of the middle placement.
    if (dock === 'center' && box.right - event.clientX < 18 && box.bottom - event.clientY < 18) return;
    const node = element;
    dragWindow(event, {
      element: node,
      docked: dock !== 'center',
      middle: () => (probe ? { width: probe.offsetWidth, height: probe.offsetHeight } : { width: box.width, height: box.height }),
      undock: async () => {
        calls.place('center');
        await tick();
      },
      snapAt,
      preview: (next) => {
        snapFrom = node.getBoundingClientRect();
        calls.snap = next;
      },
      drop: (placement) => calls.place(placement),
    });
  }

  /**
   * Near the bottom, or near the side, which is the left edge while the detail window holds the right one, counted from the
   * sidebar as the member keeps it (expanded or collapsed): the preview's own collapse of it must not move the edge.
   */
  function snapAt(box: Box): CallPlacement | null {
    const near = settings.window.drag.snapPx;
    const sidebar = getComputedStyle(document.documentElement)
      .getPropertyValue(preferences.values.sidebarCollapsed ? '--layout-sidebar-collapsed-width' : '--layout-sidebar-width')
      .trim();
    if (calls.sideTaken ? box.left <= (parseFloat(sidebar) || 0) + near : box.left + box.width >= window.innerWidth - near) return 'side';
    if (!calls.bottomTaken && box.top + box.height >= window.innerHeight - near) return 'bottom';
    return null;
  }

  function media(video: HTMLVideoElement, stream: MediaStream) {
    video.srcObject = stream;
    return { update: (next: MediaStream) => (video.srcObject = next) };
  }

  function initials(name: string): string {
    return name
      .split(/\s+/)
      .map((part) => part[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  const edge = () => (dock === 'bottom' ? 'bottom' : 'side');

  /** Dragging the inner edge (left at the side, right at the left edge, top at the bottom). */
  function startResize(event: PointerEvent) {
    if (!element) return;
    const grip = event.currentTarget as HTMLElement;
    const box = element.getBoundingClientRect();
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    const root = document.documentElement;
    root.dataset.windowResizing = '';
    const move = (e: PointerEvent) => {
      const px = dock === 'bottom' ? window.innerHeight - e.clientY : dock === 'left' ? e.clientX - box.left : window.innerWidth - e.clientX;
      calls.setSize(edge(), WindowService.clampSize(edge(), px, viewport, limits));
    };
    const end = () => {
      delete root.dataset.windowResizing;
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  function resizeKey(event: KeyboardEvent) {
    if (!element) return;
    const keys: Record<string, Record<string, number>> = {
      side: { ArrowLeft: 1, ArrowRight: -1 },
      left: { ArrowRight: 1, ArrowLeft: -1 },
      bottom: { ArrowUp: 1, ArrowDown: -1 },
    };
    const grow = keys[dock]?.[event.key];
    if (!grow) return;
    event.preventDefault();
    const box = element.getBoundingClientRect();
    const px = (dock === 'bottom' ? box.height : box.width) + grow * limits.stepPx;
    calls.setSize(edge(), WindowService.clampSize(edge(), px, viewport, limits));
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void element?.requestFullscreen();
  }

  function minimize() {
    if (document.fullscreenElement) void document.exitFullscreen();
    calls.minimized = true;
  }

  onDestroy(() => void calls.leave());

  const inCall = () => !!call && !!calls.meeting;
  useCommands(commands, {
    'call.mic': { run: () => call?.toggleMic(), when: () => !!call?.local?.getAudioTracks().length },
    'call.camera': { run: () => call?.toggleCamera(), when: () => !!call?.local?.getVideoTracks().length },
    'call.minimize': { run: () => (calls.minimized ? (calls.minimized = false) : minimize()), when: inCall },
    'call.fullscreen': { run: toggleFullscreen, when: () => inCall() && !calls.minimized },
    'call.leave': { run: () => void calls.leave(), when: inCall },
  });
</script>

<svelte:window onpagehide={() => void calls.leave(false)} />
<svelte:document onfullscreenchange={() => (fullscreen = !!element && document.fullscreenElement === element)} />

{#if call && calls.meeting}
  {#key calls.snap}
    {#if calls.snap}
      {@const at = calls.dockFor(calls.snap)}
      <div class="preview {at}" aria-hidden="true" {@attach (node) => void (snapFrom && motion.morph(node, snapFrom))} out:fade|global></div>
    {/if}
  {/key}
  <!-- The bar opens the call again on a click anywhere but its buttons; keyboard users have the restore button. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <section
    bind:this={element}
    class="call {dock}"
    data-area="window"
    class:bar={calls.minimized}
    aria-label="Videokonferenz: {calls.meeting.title}"
    style:z-index={windows.zIndex(WindowService.CALL)}
    onclick={(e) => calls.minimized && !(e.target as Element).closest('button') && (calls.minimized = false)}
    onpointerdown={startMove}
    onpointerdowncapture={() => windows.raise(WindowService.CALL)}
    onfocusin={() => windows.raise(WindowService.CALL)}
  >
    {#if calls.minimized}
      <span class="live" aria-hidden="true"></span>
      <div class="summary">
        <strong>{calls.meeting.title}</strong>
        <span>{tiles.length} in der Videokonferenz{speaker ? ` · spricht: ${speaker}` : ''}</span>
      </div>
      {@render toggles()}
      <Button
        size="sm"
        variant="ghost"
        icon="restore"
        tooltip={withKeys('Videokonferenz wieder öffnen', 'call.minimize')}
        onclick={() => (calls.minimized = false)}
      />
      <Button size="sm" variant="danger" icon="hangUp" tooltip="Videokonferenz verlassen" command="call.leave" onclick={() => void calls.leave()}
        >Verlassen</Button
      >
    {:else}
      {#if dock !== 'center' && !fullscreen}
        <!-- ARIA window splitter, as in WindowHost. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class="resize"
          role="separator"
          tabindex="0"
          aria-orientation={dock === 'bottom' ? 'horizontal' : 'vertical'}
          aria-label={dock === 'bottom' ? 'Höhe der Videokonferenz ändern' : 'Breite der Videokonferenz ändern'}
          onpointerdown={startResize}
          onkeydown={resizeKey}
          ondblclick={() => calls.setSize(edge(), null)}
          {@attach tooltip('Ziehen zum Ändern der Größe, Doppelklick: Standardgröße')}
        ></div>
      {/if}
      <header>
        <h2>{calls.meeting.title}</h2>
        <div class="controls">
          <div class="toggles">{@render toggles()}</div>
          <ChoiceGroup
            name="call-layout"
            label="Ansicht"
            size="sm"
            iconOnly
            options={LAYOUTS}
            bind:value={() => calls.layout, (layout) => layout && calls.setLayout(layout)}
          />
          {#if !fullscreen}
            <div class="docks">
              <ChoiceGroup
                name="call-dock"
                label="Position der Videokonferenz"
                size="sm"
                iconOnly
                options={placements}
                bind:value={() => calls.placement, (placement) => placement && calls.place(placement)}
              />
            </div>
          {/if}
          <Button size="sm" variant="danger" icon="hangUp" tooltip="Videokonferenz verlassen" command="call.leave" onclick={() => void calls.leave()}
            >Verlassen</Button
          >
          <span class="wide">
            <Button
              size="sm"
              variant="ghost"
              icon={fullscreen ? 'fullscreenExit' : 'fullscreen'}
              tooltip={withKeys(fullscreen ? 'Vollbild beenden' : 'Vollbild', 'call.fullscreen')}
              onclick={toggleFullscreen}
            />
          </span>
          <Button
            size="sm"
            variant="ghost"
            icon="minimize"
            tooltip={withKeys('Minimieren: die App bleibt frei, die Videokonferenz läuft weiter', 'call.minimize')}
            onclick={minimize}
          />
        </div>
      </header>
    {/if}

    <div class="stage" class:speaker={!!featured} hidden={calls.minimized}>
      {#if !call.joined}
        <p class="connecting">Verbinden …</p>
      {:else}
        {#if featured}
          <div class="featured">{@render tile(featured)}</div>
        {/if}
        <div class="tiles">
          {#each tiles as t (t.id)}
            {#if t !== featured}{@render tile(t)}{/if}
          {/each}
        </div>
      {/if}
    </div>

    {#if !calls.minimized}
      <ErrorNote error={calls.error} />
    {/if}
  </section>
  <div class="probe" bind:this={probe} aria-hidden="true"></div>
{/if}

{#snippet tile(t: Tile)}
  <figure class:speaking={call?.speaking === t.id} class:self={t.id === SELF}>
    <!-- Always mounted: it also plays the participant's sound. -->
    <video use:media={t.stream} autoplay playsinline muted={t.id === SELF} class:off={!t.video}></video>
    {#if !t.video}<span class="avatar" aria-hidden="true">{initials(t.name)}</span>{/if}
    <figcaption>{t.name}{t.muted ? ' (stumm)' : ''}</figcaption>
  </figure>
{/snippet}

{#snippet toggles()}
  {#if call?.local?.getAudioTracks().length}
    <Button
      size="sm"
      icon={call.micOn ? 'mic' : 'micOff'}
      pressed={!call.micOn}
      tooltip={withKeys(call.micOn ? 'Mikrofon aus' : 'Mikrofon an', 'call.mic')}
      onclick={() => call?.toggleMic()}
    />
  {/if}
  {#if call?.local?.getVideoTracks().length}
    <Button
      size="sm"
      icon={call.cameraOn ? 'camera' : 'cameraOff'}
      pressed={!call.cameraOn}
      tooltip={withKeys(call.cameraOn ? 'Kamera aus' : 'Kamera an', 'call.camera')}
      onclick={() => call?.toggleCamera()}
    />
  {/if}
{/snippet}

<style>
  .call {
    /* Brand-tinted dark stage in light and dark mode; the shared controls read their colours from these. */
    --call-bg: color-mix(in oklab, var(--color-accent) var(--call-tint), black);
    --color-text: white;
    --color-text-muted: color-mix(in oklab, white 72%, transparent);
    --color-hover: color-mix(in oklab, white 12%, transparent);
    --color-elevated: color-mix(in oklab, white 22%, var(--call-bg));
    --color-border: color-mix(in oklab, white 16%, transparent);
    position: fixed;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--call-bg);
    color: var(--color-text);
    box-shadow: var(--color-shadow-popover);
    transition:
      top var(--motion-window) var(--motion-easing),
      left var(--motion-window) var(--motion-easing),
      width var(--motion-window) var(--motion-easing),
      height var(--motion-window) var(--motion-easing),
      border-radius var(--motion-window) var(--motion-easing);
  }
  .preview {
    position: fixed;
    z-index: 39;
    background: color-mix(in oklab, var(--color-accent) 22%, transparent);
    backdrop-filter: blur(2px);
    pointer-events: none;
  }
  .probe {
    position: fixed;
    width: var(--call-center-width);
    height: var(--call-center-height);
    min-width: 320px;
    min-height: 240px;
    visibility: hidden;
    pointer-events: none;
  }
  .center {
    top: calc((100dvh - var(--call-center-height)) / 2);
    left: calc((100vw - var(--call-center-width)) / 2);
    width: var(--call-center-width);
    height: var(--call-center-height);
    min-width: 320px;
    min-height: 240px;
    max-width: 100vw;
    max-height: 100dvh;
    border-radius: var(--radius-lg);
    resize: both;
  }
  .side {
    top: 0;
    left: calc(100vw - var(--call-side-width));
    width: var(--call-side-width);
    height: 100dvh;
  }
  .left {
    top: 0;
    left: var(--layout-sidebar-collapsed-width);
    width: var(--call-side-width);
    height: 100dvh;
  }
  .bottom {
    top: calc(100dvh - var(--call-bottom-height));
    left: var(--layout-sidebar-width);
    width: calc(100vw - var(--layout-sidebar-width));
    height: var(--call-bottom-height);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  }
  /* Next to the docked detail window: the side call ends above a bottom window, the bottom call left of a side window. */
  :global(:root[data-window-bottom]) .side:not(.bar) {
    height: calc(100dvh - var(--window-bottom-height));
  }
  :global(:root[data-window-side]) .bottom:not(.bar) {
    width: calc(100vw - var(--layout-sidebar-width) - var(--window-side-width));
  }
  /* The tabs of minimized windows (WindowTabs) keep the footer below the docked call. */
  :global(:root[data-window-tabs]:not([data-layout='compact'])) :is(.side, .left):not(.bar) {
    height: calc(100dvh - var(--call-bar-height));
  }
  :global(:root[data-window-tabs]:not([data-layout='compact'])) .bottom:not(.bar) {
    top: calc(100dvh - var(--call-bottom-height) - var(--call-bar-height));
  }
  /* The bar shares the footer with the window tabs and ends where they begin. */
  .call.bar {
    cursor: pointer;
    top: calc(100dvh - var(--call-bar-height));
    left: var(--layout-sidebar-width);
    width: calc(100vw - var(--layout-sidebar-width) - var(--window-tabs-width, 0px));
    height: var(--call-bar-height);
    min-width: 0;
    min-height: 0;
    flex-direction: row;
    align-items: center;
    gap: var(--space-sm);
    padding: 0 var(--space-lg);
    border-radius: 0;
    resize: none;
  }
  .call:fullscreen {
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    border-radius: 0;
    resize: none;
  }
  :global([data-layout='compact']) .call:not(.bar) {
    top: 0;
    left: 0;
    width: 100vw;
    height: 100dvh;
    border-radius: 0;
    resize: none;
  }
  :global([data-layout='compact']) .call.bar {
    left: 0;
    width: calc(100vw - var(--window-tabs-width, 0px));
  }
  :global([data-layout='compact']) .docks,
  :global([data-layout='compact']) .wide,
  :global([data-layout='compact']) .resize {
    display: none;
  }
  :global(:root[data-window-resizing]) .call {
    transition: none;
  }

  .resize {
    position: absolute;
    z-index: 1;
    touch-action: none;
  }
  .side .resize {
    inset: 0 auto 0 0;
    width: 6px;
    cursor: col-resize;
  }
  .left .resize {
    inset: 0 0 0 auto;
    width: 6px;
    cursor: col-resize;
  }
  .bottom .resize {
    inset: 0 0 auto;
    height: 6px;
    cursor: row-resize;
  }
  .resize:hover,
  .resize:focus-visible {
    background: var(--color-hover);
    outline: none;
  }

  .call:not(.bar) {
    cursor: move;
  }
  .call:fullscreen,
  .call figure,
  :global([data-layout='compact']) .call {
    cursor: auto;
  }
  header,
  .stage {
    touch-action: none;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-md);
    min-height: 46px;
    padding: var(--space-xs) var(--space-sm) var(--space-xs) var(--space-xl);
  }
  h2 {
    margin: 0;
    overflow: hidden;
    font-size: var(--font-size-base);
    font-weight: var(--font-weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Narrow docks: the controls wrap below the title instead of running out of the window. */
  .controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
    gap: var(--space-xs);
  }
  .toggles {
    display: flex;
    gap: var(--space-xs);
    padding-right: var(--space-xs);
    border-right: 1px solid var(--color-border);
  }
  .docks {
    padding: 0 var(--space-xs);
    border-left: 1px solid var(--color-border);
    border-right: 1px solid var(--color-border);
  }
  .wide {
    display: contents;
  }

  .stage {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-sm);
    min-height: 0;
    padding: 0 var(--space-md);
  }
  .stage[hidden] {
    display: none;
  }
  .connecting {
    margin: auto;
    color: var(--color-text-muted);
  }
  .tiles {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    align-content: center;
    gap: var(--space-sm);
    min-height: 0;
    overflow-y: auto;
  }
  .featured {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .featured figure {
    flex: 1;
    aspect-ratio: auto;
  }
  .speaker .tiles {
    display: flex;
    flex: none;
    gap: var(--space-sm);
    overflow-x: auto;
  }
  .speaker .tiles figure {
    flex: 0 0 9rem;
  }
  figure {
    position: relative;
    display: grid;
    place-items: center;
    margin: 0;
    overflow: hidden;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-sm);
    background: var(--color-hover);
    outline: 3px solid transparent;
    outline-offset: -3px;
    transition: outline-color var(--motion-fast) var(--motion-easing);
  }
  figure.speaking {
    outline-color: color-mix(in oklab, var(--color-accent) 45%, var(--color-on-accent));
  }
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .self video {
    transform: scaleX(-1);
  }
  video.off {
    visibility: hidden;
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 50%;
    background: color-mix(in oklab, var(--color-accent) 70%, var(--call-bg));
    font-weight: var(--font-weight-medium);
  }
  figcaption {
    position: absolute;
    left: var(--space-sm);
    bottom: var(--space-sm);
    padding: 0 var(--space-xs);
    border-radius: var(--radius-sm);
    background: color-mix(in oklab, var(--call-bg) 70%, transparent);
    font-size: var(--font-size-small);
  }

  .live {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--color-success);
  }
  .summary {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }
  .summary > * {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .summary span {
    color: var(--color-text-muted);
    font-size: var(--font-size-small);
  }
</style>
