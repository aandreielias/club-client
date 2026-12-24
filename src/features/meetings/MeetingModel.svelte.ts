import { Action } from '../../lib/state/Action.svelte';
import { Resource } from '../../lib/state/Resource.svelte';
import type { MeetingsApi } from './MeetingsApi';
import type { RefKind } from '../../lib/records/refs';
import type { AgendaItemInput, InviteesInput, Meeting, MeetingPatch } from './model';

/** One meeting and the writes of whoever runs it; every write answers with the whole meeting. */
export class MeetingModel {
  readonly meeting: Resource<Meeting>;
  readonly action = new Action();
  /** The protocol's autosave, apart from the other writes so typing never blocks them. */
  readonly saving = new Action();

  constructor(
    private readonly api: MeetingsApi,
    readonly id: string,
  ) {
    this.meeting = new Resource(() => this.api.get(this.id));
  }

  load(): Promise<void> {
    return this.meeting.load();
  }

  open(chairId: string | null, secretaryId: string | null): Promise<boolean> {
    return this.write(() => this.api.open(this.id, chairId, secretaryId));
  }

  setCurrentItem(agendaItemId: string | null): Promise<boolean> {
    return this.write(() => this.api.setCurrentItem(this.id, agendaItemId));
  }

  close(protocol: string): Promise<boolean> {
    return this.write(() => this.api.close(this.id, protocol));
  }

  /** Place and video link, until the meeting closes. */
  /** A draft's title, urgency and times. */
  save(patch: MeetingPatch): Promise<boolean> {
    return this.write(() => this.api.update(this.id, patch));
  }

  /** The whole Tagesordnung with its Beschlüsse. */
  setAgenda(items: readonly AgendaItemInput[]): Promise<boolean> {
    return this.write(() => this.api.setAgenda(this.id, items));
  }

  setPresenceMany(memberIds: readonly string[], present: boolean): Promise<boolean> {
    return this.write(() => this.api.setPresenceMany(this.id, memberIds, present));
  }

  checkIn(): Promise<boolean> {
    return this.write(() => this.api.checkIn(this.id));
  }

  setRoles(chairId: string | null, secretaryId: string | null): Promise<boolean> {
    return this.write(() => this.api.setRoles(this.id, chairId, secretaryId));
  }

  setInvitees(invitees: InviteesInput): Promise<boolean> {
    return this.write(() => this.api.setInvitees(this.id, invitees));
  }

  approveProtocol(): Promise<boolean> {
    return this.write(() => this.api.approveProtocol(this.id));
  }

  generateProtocol(): Promise<boolean> {
    return this.write(() => this.api.generateProtocol(this.id));
  }

  savePlace(patch: { location: string }): Promise<boolean> {
    return this.write(() => this.api.update(this.id, patch));
  }

  finalizeProtocol(): Promise<boolean> {
    return this.write(() => this.api.finalizeProtocol(this.id));
  }

  /** The protocol per agenda item (`minutes`) and the further notes. */
  saveProtocol(protocol: string, minutes: { agendaItemId: string; text: string }[], action = this.action): Promise<boolean> {
    return this.write(() => this.api.update(this.id, { protocol, minutes }), action);
  }

  setPresence(memberId: string, present: boolean): Promise<boolean> {
    return this.write(() => this.api.setPresenceMany(this.id, [memberId], present));
  }

  generateInvitation(): Promise<boolean> {
    return this.write(() => this.api.generateInvitation(this.id));
  }

  setLinks(refs: readonly { kind: RefKind; id: string }[]): Promise<boolean> {
    return this.write(() => this.api.setLinks(this.id, refs));
  }

  private async write(request: () => Promise<Meeting>, action = this.action): Promise<boolean> {
    const updated = await action.attempt(request);
    if (updated) this.meeting.set(updated);
    return !!updated;
  }
}
