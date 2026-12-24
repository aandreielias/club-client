import { describe, expect, it } from 'vitest';
import { beamerScene, neighbourItem } from './beamer';
import type { Beamer, BeamerVote } from './model';

const vote = (status: BeamerVote['status']): BeamerVote => ({
  ...{ title: 'Antrag', text: null, majority: 'SIMPLE', status, voteMode: 'APP', ballots: 0, presentVoters: 3 },
  ...{ yes: null, no: null, abstain: null, result: null },
});
const beamer = (over: Partial<Beamer>): Beamer => ({
  ...{ id: 'm', title: 'MV', startsAt: '', endsAt: '', location: null, online: false, status: 'OPEN', quorate: true },
  ...{ present: 3, electorate: 5, canManage: false, currentItemId: null },
  items: [
    { id: 'a', title: 'Begrüßung', note: null, vote: null },
    { id: 'b', title: 'Antrag', note: null, vote: vote('DRAFT') },
  ],
  ...over,
});

describe('beamerScene', () => {
  it('shows the agenda before the start and while no item is current, the end after closing', () => {
    expect(beamerScene(beamer({ status: 'INVITED', currentItemId: 'a' })).kind).toBe('agenda');
    expect(beamerScene(beamer({})).kind).toBe('agenda');
    expect(beamerScene(beamer({ currentItemId: 'gone' })).kind).toBe('agenda');
    expect(beamerScene(beamer({ status: 'CLOSED', currentItemId: 'a' })).kind).toBe('ended');
  });

  it('follows the current item and its vote', () => {
    expect(beamerScene(beamer({ currentItemId: 'a' }))).toMatchObject({ kind: 'item', number: 1 });
    expect(beamerScene(beamer({ currentItemId: 'b' }))).toMatchObject({ kind: 'item', number: 2 });
    const items = (status: BeamerVote['status']) => [beamer({}).items[0], { ...beamer({}).items[1], vote: vote(status) }];
    expect(beamerScene(beamer({ currentItemId: 'b', items: items('OPEN') })).kind).toBe('vote');
    expect(beamerScene(beamer({ currentItemId: 'b', items: items('CLOSED') })).kind).toBe('result');
  });

  it('steps through the agenda', () => {
    expect(neighbourItem(beamer({}), 1)).toBe('a');
    expect(neighbourItem(beamer({ currentItemId: 'a' }), 1)).toBe('b');
    expect(neighbourItem(beamer({ currentItemId: 'b' }), 1)).toBeNull();
    expect(neighbourItem(beamer({ currentItemId: 'a' }), -1)).toBeNull();
  });
});
