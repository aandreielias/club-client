import { Action } from '../../lib/state/Action.svelte';
import { Resource } from '../../lib/state/Resource.svelte';
import type { Member, Role } from '../../lib/types';
import type { Membership, MembersApi, ProfilePatch } from './MembersApi';

/** One member and the administrative actions on their page. */
export class MemberDetailModel {
  readonly member: Resource<Member>;
  /** The one "Bearbeiten" save: profile, membership and roles. */
  readonly saveAction = new Action();
  readonly guardianAction = new Action();
  /** Invited and never signed in; loaded only for those who may invite. */
  readonly invitationPending: Resource<boolean>;

  constructor(
    private readonly api: MembersApi,
    readonly id: string,
  ) {
    this.member = new Resource(() => this.api.get(this.id));
    this.invitationPending = new Resource(async () => (await this.api.pendingInvitations()).includes(this.id));
  }

  load(): Promise<void> {
    return this.member.load();
  }

  /** One edit, only the changed parts: e-mail first (it may be taken), then profile, membership and roles. */
  save(change: { patch: ProfilePatch; email?: string | null; membership?: Membership; roles?: readonly Role[] }): Promise<boolean> {
    return this.write(this.saveAction, async () => {
      let member = this.member.value!;
      if (change.email) member = await this.api.changeEmail(this.id, change.email);
      if (Object.keys(change.patch).length) member = await this.api.update(this.id, change.patch);
      if (change.membership) member = await this.api.setMembership(this.id, change.membership);
      if (change.roles) member = await this.api.setRoles(this.id, change.roles);
      return member;
    });
  }

  linkGuardian(guardianId: string): Promise<boolean> {
    return this.write(this.guardianAction, () => this.api.linkGuardian(this.id, guardianId));
  }

  unlinkGuardian(guardianId: string): Promise<boolean> {
    return this.write(this.guardianAction, () => this.api.unlinkGuardian(this.id, guardianId));
  }

  private async write(action: Action, request: () => Promise<Member>): Promise<boolean> {
    const updated = await action.attempt(request);
    if (updated) this.member.set(updated);
    return !!updated;
  }
}
