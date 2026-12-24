import type { Beamer, BeamerItem } from './model';

/** What the room's screen shows: the agenda before the start, then the current item, its running vote or its result. */
export type BeamerScene = { kind: 'agenda' } | { kind: 'item' | 'vote' | 'result'; item: BeamerItem; number: number } | { kind: 'ended' };

export function beamerScene(b: Beamer): BeamerScene {
  if (b.status === 'CLOSED' || b.status === 'CANCELLED') return { kind: 'ended' };
  const index = b.status === 'OPEN' ? b.items.findIndex((i) => i.id === b.currentItemId) : -1;
  if (index < 0) return { kind: 'agenda' };
  const item = b.items[index];
  const kind = item.vote?.status === 'OPEN' ? 'vote' : item.vote?.status === 'CLOSED' ? 'result' : 'item';
  return { kind, item, number: index + 1 };
}

/** The agenda item next to the current one (arrow keys); the first one when none is current. */
export function neighbourItem(b: Beamer, step: 1 | -1): string | null {
  const index = b.items.findIndex((i) => i.id === b.currentItemId);
  const next = index < 0 ? 0 : index + step;
  return b.items[next]?.id ?? null;
}
