<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { AppController } from './AppController.svelte';
  import ForgotPasswordPage from './features/auth/ForgotPasswordPage.svelte';
  import LoginPage from './features/auth/LoginPage.svelte';
  import SetPasswordPage from './features/auth/SetPasswordPage.svelte';
  import { features } from './features';
  import OnboardingPage from './features/onboarding/OnboardingPage.svelte';
  import SetupPage from './features/onboarding/SetupPage.svelte';
  import {
    auth,
    backStack,
    bus,
    commands,
    documentTitle,
    forgetUser,
    pendingDeletes,
    scrollMemory,
    directory,
    errors,
    keyboard,
    live,
    mainPane,
    pageNavigator,
    preferences,
    preferencesRemote,
    router,
    session,
    split,
    splitPane,
    theme,
    windows,
  } from './lib/container';
  import PaneHost from './ui/PaneHost.svelte';
  import { displayName, guestOnly } from './lib/types';
  import SplitDivider from './ui/SplitDivider.svelte';
  import Button from './ui/Button.svelte';
  import Centered from './ui/Centered.svelte';
  import ConfirmDialog from './ui/ConfirmDialog.svelte';
  import WindowHost from './ui/WindowHost.svelte';
  import CallWindow from './features/meetings/CallWindow.svelte';
  import { calls } from './features/meetings/services';
  import CommandPalette from './ui/CommandPalette.svelte';
  import SequenceHint from './ui/SequenceHint.svelte';
  import Empty from './ui/Empty.svelte';
  import Sidebar from './ui/Sidebar.svelte';
  import ContextMenuHost from './ui/ContextMenuHost.svelte';
  import Toasts from './ui/Toasts.svelte';
  import TooltipHost from './ui/TooltipHost.svelte';

  const app = new AppController({
    auth,
    session,
    directory,
    router,
    features,
    live,
    errors,
    bus,
    commands,
    keyboard,
    windows,
    preferences,
    preferencesRemote,
    backStack,
    split,
    splitPane,
    pageNavigator,
    pendingDeletes,
    forgetUser,
  });
  const logout = () => app.logout();

  onMount(() => {
    app.start();
  });

  $effect(() => app.syncMember());

  // Each page keeps its scroll position; coming back (Back, sidebar) returns there.
  let shownPath = '';
  $effect(() => {
    const path = router.path;
    if (path === shownPath) return;
    shownPath = path;
    scrollMemory.restore(path);
  });
  const rememberScroll = () => scrollMemory.remember(router.path, window.scrollY);

  // Einstellungen replace the app navigation; "Zurück" returns to the last page outside them.
  const inSettings = $derived(router.path === '/settings' || router.path.startsWith('/settings/'));
  let appPath = $state('/');
  $effect(() => {
    if (!inSettings) appPath = router.path;
  });

  /** Typed but unsaved input: the browser asks before the tab closes or reloads. */
  function beforeUnload(event: BeforeUnloadEvent) {
    if (backStack.hasUnsaved()) event.preventDefault();
  }
  $effect(() => {
    document.title = documentTitle.text;
  });
  // The club's look for everyone: colours, fonts, favicon (also live when the Vorstand changes it).
  $effect(() => {
    const club = session.club;
    if (club) untrack(() => theme.setBrand(club.brand, club.assets));
  });

  // Guests have no start page: they land on the area they were invited to first (their tournament or meeting list).
  $effect(() => {
    if (app.screen === 'shell' && !app.page && guestOnly(session.member.roles))
      untrack(() => router.replace(session.me?.guestAreas[0] === 'MEETINGS' ? '/meetings' : '/tournaments'));
  });

  // Only the screen decides; whatever startSession reads must not restart it.
  $effect(() => {
    if (app.screen === 'shell') return untrack(() => app.startSession());
  });
</script>

<svelte:window onscroll={rememberScroll} onbeforeunload={beforeUnload} onpagehide={() => void pendingDeletes.flush()} />

{#if app.screen === 'failed'}
  <Centered title="Nicht erreichbar">
    <p>{app.failure}</p>
    <Button onclick={() => location.reload()}>Neu laden</Button>
  </Centered>
{:else if app.screen === 'loading'}
  <Centered title="Laden …" />
{:else if app.screen === 'set-password'}
  <SetPasswordPage />
{:else if app.screen === 'forgot-password'}
  <ForgotPasswordPage />
{:else if app.screen === 'login'}
  <LoginPage />
{:else if app.screen === 'onboarding'}
  <OnboardingPage onlogout={logout} />
{:else if app.screen === 'setup'}
  <SetupPage onlogout={logout} />
{:else if session.me && session.club && app.page?.bare}
  {@render mainPage()}
{:else if session.me && session.club}
  <div class="shell">
    <Sidebar
      title={session.club.name}
      logo={session.club.assets.logo}
      user={displayName(session.member)}
      items={app.navigation}
      current={app.page?.navPath ?? router.path}
      connection={live.status}
      onlogout={logout}
      settingsBack={inSettings ? appPath : null}
      forceCollapsed={calls.takesLeft}
    />
    <main style:view-transition-name="page">
      {#if split.isOpen}
        <div class="panes" style:--split-ratio={split.ratio}>
          <div class="main-pane">
            <PaneHost pane={mainPane}>{@render mainPage()}</PaneHost>
          </div>
          <SplitDivider />
          <div class="split-pane">
            <PaneHost pane={splitPane} label={app.splitPage?.label}>
              {#if app.splitPage}
                {#key splitPane.path}
                  <app.splitPage.component params={app.splitPage.params} {...app.splitPage.props} />
                {/key}
              {:else}
                <Empty text="Seite nicht gefunden." />
              {/if}
            </PaneHost>
          </div>
        </div>
      {:else}
        <PaneHost pane={mainPane}>{@render mainPage()}</PaneHost>
      {/if}
    </main>
  </div>
{/if}

{#snippet mainPage()}
  {#if app.page}
    {#key router.path}
      <app.page.component params={app.page.params} {...app.page.props} />
    {/key}
  {:else}
    <Empty text="Seite nicht gefunden." />
  {/if}
{/snippet}

{#if app.screen === 'shell' && !app.page?.bare}
  <WindowHost />
  <CallWindow />
  <CommandPalette />
  <SequenceHint />
{/if}
<ConfirmDialog />
<Toasts />
<TooltipHost />
<ContextMenuHost />

<style>
  .shell {
    display: flex;
    min-height: 100dvh;
  }
  main {
    flex: 1;
    min-width: 0;
    transition: margin var(--motion-window) var(--motion-easing);
  }
  /* A docked window leaves the page usable next to it. */
  :global(:root[data-window-side]:not([data-layout='compact'])) main {
    margin-right: var(--window-side-width);
  }
  :global(:root[data-window-bottom]:not([data-layout='compact'])) main {
    margin-bottom: var(--window-bottom-height);
  }
  /* The same for the docked video call (CallWindow) and its bar. */
  :global(:root[data-call='side']:not([data-layout='compact'])) main {
    margin-right: var(--call-side-width);
  }
  :global(:root[data-call='left']:not([data-layout='compact'])) main {
    margin-left: var(--call-side-width);
  }
  :global(:root[data-call='bottom']:not([data-layout='compact'])) main {
    margin-bottom: var(--call-bottom-height);
  }
  /* The footer: the minimized call's bar and the tabs of minimized windows (WindowTabs) share one strip. */
  :global(:root:is([data-call='bar'], [data-window-tabs])) main {
    margin-bottom: var(--call-bar-height);
  }
  :global(:root:is([data-call='bar'], [data-window-tabs])[data-window-bottom]:not([data-layout='compact'])) main {
    margin-bottom: calc(var(--window-bottom-height) + var(--call-bar-height));
  }
  :global(:root[data-call='bottom'][data-window-tabs]:not([data-layout='compact'])) main {
    margin-bottom: calc(var(--call-bottom-height) + var(--call-bar-height));
  }
  /* Split view: two scrolling panes side by side; on phones only the main page shows. */
  .panes {
    display: flex;
    height: 100dvh;
  }
  .main-pane {
    flex: 0 0 calc(var(--split-ratio) * 100%);
    min-width: 0;
  }
  .split-pane {
    flex: 1;
    min-width: 0;
  }
  :global(:root[data-layout='compact']) .panes :global(.divider),
  :global(:root[data-layout='compact']) .split-pane {
    display: none;
  }
  :global(:root[data-layout='compact']) .main-pane {
    flex-basis: 100%;
  }
</style>
