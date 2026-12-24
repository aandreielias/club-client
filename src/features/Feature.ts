import type { Component } from 'svelte';
import DetailRoutePage, { type DetailRoute } from '../ui/DetailRoutePage.svelte';
import type { MessageCatalog } from '../lib/errors/ErrorMessages';
import type { CalendarStyle } from '../lib/calendar/CalendarSources';
import type { CalendarCategory } from '../lib/calendar/categories';
import type { LinkRule } from '../lib/router/LinkResolver';
import type { WindowContent } from '../lib/window/WindowService.svelte';
import type { RouteParams } from '../lib/router/Router.svelte';
import type { GuestArea, Role } from '../lib/types';
import type { IconName } from '../icons';
import type { HomeSection } from '../lib/home/HomeSections';
import type { RecordActionProvider } from '../lib/actions/RecordActions';

/** Props every routed page receives. */
export interface PageProps {
  params: RouteParams;
}

type PageComponent = Component<PageProps> | Component<Record<string, never>>;

export interface FeatureRoute {
  /** Hash path pattern, e.g. '/calendar/:id'. Specific paths before parameter paths. */
  path: string;
  component: PageComponent;
  /** Sidebar label; routes without one are reachable by link only. */
  nav?: string;
  /** Sidebar icon (src/icons.ts). */
  icon?: IconName;
  /** Only members with one of these roles see and open the route. */
  roles?: readonly Role[];
  /** A further check beyond roles (e.g. an office's Buchhaltung level); read reactively. */
  visible?: () => boolean;
  /** Shown at the bottom of the sidebar (above "Abmelden") instead of in the reorderable main list. */
  navFooter?: boolean;
  /** Also for guests, who otherwise see no route (server: ActorArgumentResolver.allowsGuest): all of them, or those invited to the area. */
  guest?: true | GuestArea;
  /** Count shown next to the sidebar label (e.g. unread items); read reactively. */
  badge?: () => number;
  /** A tab of another page without its own sidebar entry: the sidebar marks this path's entry (e.g. Teams → Mitglieder). */
  navParent?: string;
  /** Shown alone, without sidebar, windows or palette (the beamer). */
  bare?: true;
  /** Set by {@link detailRoute}: the record view the page shows. */
  detail?: DetailRoute;
}

/** Route of a window's full page ("Als Seite öffnen", shared links). */
export function detailRoute(path: string, view: DetailRoute['view'], back: DetailRoute['back'], extra: Partial<FeatureRoute> = {}): FeatureRoute {
  return { path, component: DetailRoutePage as unknown as PageComponent, detail: { view, back }, ...extra };
}

/** A self-contained slice of the website: its routes and error texts. */
export interface Feature {
  readonly id: string;
  readonly routes: readonly FeatureRoute[];
  readonly messages?: MessageCatalog;
  /** Server links (in notifications) this feature can open. */
  readonly links?: readonly LinkRule[];
  /** Detail windows this feature provides, by kind (opened with `bus.publish(WINDOW_OPEN, { kind, id })`). */
  readonly windows?: Readonly<Record<string, WindowContent>>;
  /** What can be done with the records of these window kinds: context menus, window buttons, commands (lib/actions). */
  readonly actions?: Readonly<Record<string, RecordActionProvider<unknown>>>;
  /** How this feature's calendar items look (the server collects them; see CalendarSources). */
  readonly calendar?: Partial<Record<CalendarCategory, CalendarStyle>>;
  /** Sections this feature offers for the start page. */
  readonly home?: HomeSection | readonly HomeSection[];
  /** Runs while a member is signed in with a complete profile; returns its cleanup. `guest`: a guest-only session, start only what guests may load. */
  readonly start?: (guest: boolean) => (() => void) | void;
}
