import type { LinkedRef } from '../../lib/records/refs';
import type { Hue } from '../../lib/types';
import type { OfficeKind } from '../members/MembersApi';

// Mirrors of the club-server meetings DTOs. API times are UTC instants.

/** Key of a club-defined meeting type (server: meetings_type); seeded with ASSEMBLY, BOARD, … */
export type MeetingKind = string;
export type MeetingStatus = 'DRAFT' | 'INVITED' | 'OPEN' | 'CLOSED' | 'CANCELLED';
/** server: MeetingsApi.VoteMode — HAND: show of hands, who runs it enters the counts; APP: secretly in the app. */
export type VoteMode = 'HAND' | 'APP';

export const STATUS_LABELS: Readonly<Record<MeetingStatus, string>> = {
  DRAFT: 'Entwurf',
  INVITED: 'Eingeladen',
  OPEN: 'Läuft',
  CLOSED: 'Beendet',
  CANCELLED: 'Abgesagt',
};
export const STATUS_TONES: Readonly<Record<MeetingStatus, Hue>> = {
  DRAFT: 'gray',
  INVITED: 'blue',
  OPEN: 'green',
  CLOSED: 'brown',
  CANCELLED: 'gray',
};

/**
 * server: MeetingsApi.Quorum — of the electorate present at least (`moreThan`: more than) numerator/denominator, and at least `minimum`
 * people (null: no headcount). 0/1: anyone present; 1/1: all.
 */
export interface Quorum {
  numerator: number;
  denominator: number;
  moreThan: boolean;
  minimum: number | null;
}

const SHARE_WORDS: Readonly<Record<string, string>> = {
  '1/2': 'die Hälfte',
  '1/3': 'ein Drittel',
  '2/3': 'zwei Drittel',
  '1/4': 'ein Viertel',
  '3/4': 'drei Viertel',
};

export const quorum = (numerator: number, denominator: number, moreThan = false, minimum: number | null = null): Quorum => ({
  numerator,
  denominator,
  moreThan,
  minimum,
});

/** The quorum in words: "mehr als die Hälfte", "mindestens 2/5, mindestens 10 Personen". */
export function quorumLabel(q: Quorum): string {
  const share =
    q.numerator === 0
      ? 'beliebig viele'
      : q.numerator === q.denominator
        ? 'alle'
        : `${q.moreThan ? 'mehr als' : 'mindestens'} ${SHARE_WORDS[`${q.numerator}/${q.denominator}`] ?? `${q.numerator}/${q.denominator}`}`;
  return q.minimum ? `${share}, mindestens ${q.minimum} Personen` : share;
}

/** server: Quorum.valid — a share from 0/1 to 1/1 (denominator up to 100, never "more than all"), a headcount from 1 to 10000. */
export const quorumValid = (q: Quorum): boolean =>
  Number.isInteger(q.numerator) &&
  Number.isInteger(q.denominator) &&
  q.denominator >= 1 &&
  q.denominator <= 100 &&
  q.numerator >= 0 &&
  q.numerator <= q.denominator &&
  !(q.moreThan && q.numerator === q.denominator) &&
  (q.minimum === null || (Number.isInteger(q.minimum) && q.minimum >= 1 && q.minimum <= 10000));

/**
 * server: MeetingsApi.StepAnchor — before the last day to invite (drafts), before the start (once invited), after the end, after the
 * meeting was created (until closed or cancelled), after another step was done (its task finished, its notification sent).
 */
export type StepAnchor = 'BEFORE_INVITE' | 'BEFORE_START' | 'AFTER_END' | 'AFTER_CREATE' | 'AFTER_STEP';
export type StepAction = 'NOTIFICATION' | 'TASK';
/** BOARD: the board and who created the meeting; CONVENERS: holders of the convening offices; OFFICE: holders of the step's office. */
export type StepAudience = 'ELECTORATE' | 'BOARD' | 'CONVENERS' | 'SECRETARY' | 'OFFICE';
/** The server's own reminders: invitation due, meeting starts soon (texts by the server). */
export type SystemStep = 'INVITE_REMINDER' | 'START_REMINDER';

/** server: MeetingsApi.StepDto — a notification or task a set time around each meeting of the type. */
export interface MeetingStep {
  /** null until saved; new steps get one here, so another step can follow them before saving. */
  id: string | null;
  anchor: StepAnchor;
  offsetHours: number;
  action: StepAction;
  audience: StepAudience;
  /** With {titel} and {datum}; null for system steps. */
  title: string | null;
  body: string | null;
  system: SystemStep | null;
  /** Only for audience OFFICE. */
  office: string | null;
  /** AFTER_STEP: the id of the step this one follows. */
  after: string | null;
}

export const AUDIENCE_LABELS: Readonly<Record<StepAudience, string>> = {
  ELECTORATE: 'Alle Stimmberechtigten',
  BOARD: 'Vorstand und wer sie angelegt hat',
  CONVENERS: 'Wer einberuft',
  SECRETARY: 'Schriftführung',
  OFFICE: 'Ein Amt',
};
export const ACTION_KIND_LABELS: Readonly<Record<StepAction, string>> = { NOTIFICATION: 'Benachrichtigung', TASK: 'Aufgabe' };
export const SYSTEM_STEP_LABELS: Readonly<Record<SystemStep, string>> = {
  INVITE_REMINDER: 'Einladung fällig',
  START_REMINDER: 'Erinnerung an die Sitzung',
};
/** "3 Tage vor Beginn": where a step's offset counts from. */
const STEP_ANCHOR_TEXT: Readonly<Record<StepAnchor, string>> = {
  BEFORE_INVITE: 'vor der Einladungsfrist',
  BEFORE_START: 'vor Beginn',
  AFTER_END: 'nach dem Ende',
  AFTER_CREATE: 'nach dem Anlegen',
  AFTER_STEP: 'nach Abschluss von',
};

export const stepName = (step: MeetingStep): string => (step.system ? SYSTEM_STEP_LABELS[step.system] : step.title || 'Ohne Titel');

/** "nach dem Ende", or for a step after another "nach Abschluss von „Auffordern: {titel}“". */
export function stepAnchorText(step: MeetingStep, steps: readonly MeetingStep[]): string {
  const previous = step.anchor === 'AFTER_STEP' ? steps.find((s) => s.id === step.after) : undefined;
  return previous ? `${STEP_ANCHOR_TEXT.AFTER_STEP} „${stepName(previous)}“` : STEP_ANCHOR_TEXT[step.anchor];
}

/** server: MeetingsApi.MeetingTypeDto. */
export interface MeetingType {
  key: MeetingKind;
  label: string;
  /** After "Einladung zur": "ordentlichen Mitgliederversammlung". */
  invitationLabel: string;
  /** server: MeetingsApi.Invitees — who is invited. */
  invitees: Invitees;
  /** server: MeetingsApi.Voting — who of the invited votes and counts for the quorum. */
  voting: Voting;
  noticeHours: number;
  quorum: Quorum;
  /** Not quorate at the hour → this many minutes later whoever is there decides. */
  graceMinutes: number | null;
  majorities: Majority[];
  majorityBase: MajorityBase;
  /** server: MeetingsApi.ProtocolRules — who approves the final protocol, how many approvals it needs, who reads it once final. */
  protocol: ProtocolRules;
  /** Board members who do not convene the type see its drafts. */
  boardSeesDrafts: boolean;
  /** A meeting of the type lasts at most this many days (1–30). */
  maxDays: number;
  /** Its colour in the calendar. */
  hue: Hue;
  /** Offices that convene it; admins always may. */
  conveners: OfficeKind[];
  /** States the reason of its urgency in the invitation. */
  needsReason: boolean;
  /** Held yearly, planned by this day ("MM-DD"). */
  dueBy: string | null;
  sort: number;
  archived: boolean;
  /** Its meetings have a video call in the app. */
  online: boolean;
  /** Voters check themselves in while a meeting is open; off: who runs it enters presence. Missing on old data: on. */
  selfCheckIn?: boolean;
  /** CHOSEN only: how many people (members and guests) a meeting invites at least and at most; checked at the invitation. */
  minInvitees: number | null;
  maxInvitees: number | null;
  /** Meetings of this type exist: it can be archived, not deleted. */
  inUse: boolean;
  steps: MeetingStep[];
}

export type MeetingTypeInput = Omit<MeetingType, 'key' | 'inUse'>;

export type Invitees = 'BOARD' | 'VOTERS' | 'BOARD_AND_VOTERS' | 'CHOSEN';
export const INVITEES_LABELS: Readonly<Record<Invitees, string>> = {
  BOARD: 'Vorstand',
  VOTERS: 'Stimmberechtigte Mitglieder',
  BOARD_AND_VOTERS: 'Vorstand und Stimmberechtigte',
  CHOSEN: 'Bestimmte Personen',
};
export type Voting = 'ALL_INVITED' | 'VOTERS_ONLY';
export const VOTING_LABELS: Readonly<Record<Voting, string>> = {
  ALL_INVITED: 'Alle Eingeladenen',
  VOTERS_ONLY: 'Nur Stimmberechtigte',
};

/** server: MeetingType.invitesVoters — a general meeting: invites the members with a vote. */
export const invitesVoters = (type: MeetingType | undefined): boolean => !!type && type.invitees !== 'BOARD';

const HOUR = 3_600_000;

/** server: MeetingType.latestInvite — the last moment an invitation keeps the notice period. */
export const latestInvite = (type: MeetingType, startsAt: string): string =>
  new Date(new Date(startsAt).getTime() - type.noticeHours * HOUR).toISOString();

/** The quorum rule in words, next to the presence list. */
export const quorumText = (type: MeetingType): string =>
  quorumLabel(type.quorum) + (type.graceMinutes ? `; ${type.graceMinutes} Minuten nach Beginn unabhängig von der Anzahl` : '');

/** server: MeetingType.mayConvene — admins act for the conveners. */
export const mayConvene = (type: MeetingType, admin: boolean, offices: readonly OfficeKind[]): boolean =>
  admin || type.conveners.some((o) => offices.includes(o));

/** server: Quorum.reached — `count` of `total` reach the share and the headcount; nobody of nobody does not. */
export function quorumReached(q: Quorum, count: number, total: number): boolean {
  if (!count || !total || (q.minimum !== null && count < q.minimum)) return false;
  const have = count * q.denominator;
  const need = total * q.numerator;
  return q.moreThan ? have > need : have >= need;
}

/** server: MeetingType.isQuorate; `present` counts only the electorate. */
export function isQuorate(type: MeetingType, present: number, voters: number, startsAt: string, now: number): boolean {
  if (!voters || !present) return false;
  if (type.graceMinutes && now >= Date.parse(startsAt) + type.graceMinutes * 60_000) return true;
  return quorumReached(type.quorum, present, voters);
}

/** A day of the year ("MM-DD"; 29 February allowed), as the yearly meetings' day (server: MeetingType.parseDueBy). */
export function isDayOfYear(month: number, day: number): boolean {
  return Number.isInteger(month) && Number.isInteger(day) && new Date(2024, month - 1, day).getMonth() === month - 1 && day >= 1;
}

/** "14 Tage", "48 Stunden" (server: MeetingReminders.duration). */
export function noticeText(hours: number): string {
  if (hours % 24) return `${hours} ${hours === 1 ? 'Stunde' : 'Stunden'}`;
  const days = hours / 24;
  return `${days} ${days === 1 ? 'Tag' : 'Tage'}`;
}

export interface Person {
  memberId: string;
  name: string;
}

/** A guest from outside with a guest account (sees only their meetings); `email` only for who runs the meeting. */
interface Guest {
  id: string;
  name: string;
  email: string | null;
}

/** server: MeetingsApi.Chosen — who a CHOSEN meeting invites, and the parties in dispute who may not be among them. */
export interface Chosen {
  members: Person[];
  guests: Guest[];
  parties: Person[];
}

/** A guest to keep (`id`; names and e-mail stay) or a new guest account (`id` null). */
export interface GuestInput {
  id: string | null;
  firstName: string;
  lastName: string;
  email: string;
}

/** server: InviteesBody */
export interface InviteesInput {
  memberIds: string[];
  guests: GuestInput[];
  partyIds: string[];
}

export interface Meeting {
  id: string;
  kind: MeetingKind;
  title: string;
  agenda: string | null;
  /** Reason of the urgency, for types that need one (seeded: extraordinary board meeting). */
  urgency: string | null;
  startsAt: string;
  endsAt: string;
  location: string | null;
  /** Its type has online participation: the meeting has a video call in the app. */
  online: boolean;
  status: MeetingStatus;
  invitedAt: string | null;
  openedAt: string | null;
  closedAt: string | null;
  protocol: string | null;
  /** Set once the protocol is final; until then it is written from the opening on, also after closing. */
  protocolFinalAt: string | null;
  /** The agenda as ordered items (the `agenda` text follows them). */
  agendaItems: AgendaItem[];
  /** Chair and secretary who approved the final protocol. */
  approvals: Approval[];
  /** Vorsitz and Schriftführer:in of this meeting, picked among those present; null until picked. */
  chair: Person | null;
  secretary: Person | null;
  /** The agenda item dealt with now; only while the meeting is open. */
  currentItemId: string | null;
  latestInvite: string;
  /** Who votes and counts for the quorum. */
  electorate: Person[];
  /** Voters marked Anwesend. */
  present: Person[];
  quorate: boolean;
  /** The viewer may edit, invite, take presence, open and close. */
  canManage: boolean;
  /** Linked records (files, members, appointments, ...) with the title they had when linked. */
  links: LinkedRef[];
  /** Types inviting CHOSEN people: who is invited and the parties; null otherwise. Guests appear in `electorate`/`present` by their id. */
  chosen: Chosen | null;
}

export type MeetingSummary = Pick<Meeting, 'id' | 'kind' | 'title' | 'startsAt' | 'endsAt' | 'location' | 'status'>;

/**
 * server: MeetingsApi.MotionInput — what a Beschluss proposes: its text, the majority (null: the type's simple one), who carries it out
 * (empty: the board) and by when.
 */
interface Motion {
  text: string | null;
  majority: Majority | null;
  assigneeIds: string[];
  implementDue: string | null;
}

/**
 * server: MeetingsApi.AgendaItemInput — an agenda item; with `motion` a Beschluss titled like the item (created, or its draft updated);
 * `resolutionId` without a motion keeps the item's resolution as it is; a left-out draft goes.
 */
export interface AgendaItemInput {
  id: string | null;
  title: string;
  note: string | null;
  resolutionId: string | null;
  motion: Motion | null;
}

export interface NewMeeting {
  kind: MeetingKind;
  title: string;
  /** The Tagesordnung, Beschlüsse among the items. */
  items: AgendaItemInput[];
  urgency: string | null;
  startsAt: string;
  endsAt: string;
  location: string | null;
}

/** server: MeetingsApi.AgendaItemDto — `resolutionId`: the motion voted on under this item. */
/** The room's screen (GET /meetings/{id}/beamer): head counts, no names; vote counts only once closed. */
export interface Beamer {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  online: boolean;
  status: MeetingStatus;
  quorate: boolean;
  present: number;
  electorate: number;
  canManage: boolean;
  currentItemId: string | null;
  items: BeamerItem[];
}

export interface BeamerItem {
  id: string;
  title: string;
  note: string | null;
  vote: BeamerVote | null;
}

export interface BeamerVote {
  title: string;
  text: string | null;
  majority: Majority;
  status: ResolutionStatus;
  voteMode: VoteMode | null;
  ballots: number;
  presentVoters: number;
  yes: number | null;
  no: number | null;
  abstain: number | null;
  result: Result | null;
}

export interface AgendaItem {
  id: string | null;
  title: string;
  note: string | null;
  resolutionId: string | null;
  /** The protocol of the item (server: AgendaItemDto.minutes), written from the opening until the protocol is final. */
  minutes: string | null;
}

export interface Approval {
  memberId: string;
  name: string;
  office: OfficeKind;
  at: string;
}

/** server: MeetingsApi.ResolutionSummary — one line of "Beschlüsse". */
export interface ResolutionSummary {
  id: string;
  meetingId: string | null;
  meetingTitle: string | null;
  title: string;
  status: 'DRAFT' | 'OPEN' | 'CLOSED';
  result: Result | null;
  openedAt: string | null;
  closedAt: string | null;
}

/** A draft Beschluss changes; omitted fields stay; `clearDue` removes the due date. */
export type ResolutionPatch = Partial<Omit<NewResolution, 'majority'>> & { majority?: Majority | null; clearDue?: boolean };

/** Omitted fields stay, '' clears a text. Times only before the invitation, the protocol from the opening until it is final. */
export type MeetingPatch = Partial<Omit<NewMeeting, 'kind' | 'items'>> & {
  protocol?: string;
  /** server: MeetingsController.MinutesBody — the protocol per agenda item; empty removes it. */
  minutes?: { agendaItemId: string; text: string }[];
};

// --- video call of an online meeting (server: MeetingsApi.Call*, media through Cloudflare Realtime) ---

/** server: MeetingsApi.Sdp */
export interface Sdp {
  type: 'offer' | 'answer';
  sdp: string;
}
/** server: MeetingsApi.CallTrack — `local`: one the browser sends; `remote`: another participant's, by their session. */
export interface CallTrack {
  location: 'local' | 'remote';
  mid: string | null;
  trackName: string;
  sessionId: string | null;
}
/** server: MeetingsApi.CallParticipant */
export interface CallParticipant {
  memberId: string;
  name: string;
  sessionId: string;
  trackNames: string[];
}
/** server: MeetingsApi.CallState — `sessionId`: the actor's own, null while not in the call. */
export interface CallState {
  sessionId: string | null;
  participants: CallParticipant[];
}
/** server: MeetingsApi.CallTracksAnswer */
export interface CallTracksAnswer {
  requiresImmediateRenegotiation: boolean;
  sessionDescription: Sdp | null;
  tracks: CallTrack[];
}

// --- resolutions (server: MeetingsApi.ResolutionDto) ---

/** Of the votes its MajorityBase counts. */
export type Majority = 'SIMPLE' | 'TWO_THIRDS' | 'THREE_QUARTERS';
/** server: MeetingsApi.MajorityBase — what a majority is counted of. */
export type MajorityBase = 'VALID' | 'CAST' | 'PRESENT';
export const MAJORITY_BASE_LABELS: Readonly<Record<MajorityBase, string>> = {
  VALID: 'der gültigen Stimmen',
  CAST: 'aller abgegebenen Stimmen',
  PRESENT: 'der Anwesenden',
};
export const MAJORITY_BASE_HINTS: Readonly<Record<MajorityBase, string>> = {
  VALID: 'Ja und Nein zählen, Enthaltungen nicht.',
  CAST: 'Enthaltungen zählen mit, also wie Nein.',
  PRESENT: 'Alle anwesenden Stimmberechtigten zählen, auch wer nicht abstimmt; bei Umlaufbeschlüssen der ganze Vorstand.',
};
type ResolutionStatus = 'DRAFT' | 'OPEN' | 'CLOSED';
export type Choice = 'YES' | 'NO' | 'ABSTAIN';
/** NOT_QUORATE: a circular vote in which fewer of the board took part than the circular quorum asks. */
export type Result = 'PASSED' | 'FAILED' | 'NOT_QUORATE';

export const MAJORITY_LABELS: Readonly<Record<Majority, string>> = {
  SIMPLE: 'Einfache Mehrheit',
  TWO_THIRDS: '⅔-Mehrheit',
  THREE_QUARTERS: '¾-Mehrheit',
};

export const CHOICE_LABELS: Readonly<Record<Choice, string>> = { YES: 'Ja', NO: 'Nein', ABSTAIN: 'Enthaltung' };

export const RESULT_LABELS: Readonly<Record<Result, string>> = { PASSED: 'Angenommen', FAILED: 'Abgelehnt', NOT_QUORATE: 'Zu wenig Beteiligung' };
export const RESULT_TONES: Readonly<Record<Result, Hue>> = { PASSED: 'green', FAILED: 'red', NOT_QUORATE: 'orange' };

/** The majorities a Beschluss may ask for, in order: its meeting type's, or for circular votes the circular rules'. */
export function majorities(allowed: readonly Majority[]): Majority[] {
  return (['SIMPLE', 'TWO_THIRDS', 'THREE_QUARTERS'] as const).filter((m) => allowed.includes(m));
}

/**
 * server: MeetingsApi.CircularRules — shortest voting time of a circular vote, the share of the board that must take part, the majorities
 * it may ask for and what they count of, and how many hours before the end those who have not voted are reminded.
 */
export type ProtocolReaders = 'INVITED' | 'ALL_MEMBERS';
export interface ProtocolRules {
  /** CHAIR and/or SECRETARY: the meeting's Vorsitz and Schriftführer:in, without a pick the office holders. */
  approvers: OfficeKind[];
  /** 0 with no approvers. */
  approvalsNeeded: number;
  readers: ProtocolReaders;
}
export const PROTOCOL_READERS_LABELS: Readonly<Record<ProtocolReaders, string>> = {
  INVITED: 'Wer die Sitzung sieht',
  ALL_MEMBERS: 'Alle Mitglieder',
};
export const DEFAULT_PROTOCOL: ProtocolRules = { approvers: ['CHAIR', 'SECRETARY'], approvalsNeeded: 2, readers: 'INVITED' };
/** server: ProtocolRules.valid plus the CHOSEN rule of MeetingType. */
export const protocolValid = (p: ProtocolRules, invitees: Invitees): boolean =>
  p.approvers.every((a) => a === 'CHAIR' || a === 'SECRETARY') &&
  Number.isInteger(p.approvalsNeeded) &&
  p.approvalsNeeded >= (p.approvers.length ? 1 : 0) &&
  p.approvalsNeeded <= new Set(p.approvers).size &&
  !(invitees === 'CHOSEN' && p.readers === 'ALL_MEMBERS');

export interface CircularRules {
  minHours: number;
  quorum: Quorum;
  majorities: Majority[];
  majorityBase: MajorityBase;
  remindHours: number;
}

export const SEEDED_CIRCULAR: CircularRules = {
  minHours: 72,
  quorum: { numerator: 1, denominator: 2, moreThan: true, minimum: null },
  majorities: ['SIMPLE'],
  majorityBase: 'VALID',
  remindHours: 24,
};

/** server: MeetingsApi.TaskFallback — who carries out a passed Beschluss nobody was named for. */
export type TaskFallback = 'BOARD' | 'CHAIR';
export const TASK_FALLBACK_LABELS: Readonly<Record<TaskFallback, string>> = { BOARD: 'Der Vorstand', CHAIR: 'Der Vorsitz (sonst der Vorstand)' };

/** server: MeetingsApi.ResolutionRules — how circular votes of the board run, and who carries out a Beschluss without assignees. */
export interface ResolutionRules {
  circular: CircularRules;
  taskFallback: TaskFallback;
}

export interface Resolution {
  id: string;
  /** null = circular vote of the board. */
  meetingId: string | null;
  title: string;
  text: string | null;
  majority: Majority;
  status: ResolutionStatus;
  deadline: string | null;
  /** Electorate when the vote opened. */
  voters: number | null;
  /** How many voted (in the app or in writing). */
  ballots: number;
  /** The split, only once closed. */
  yes: number | null;
  no: number | null;
  abstain: number | null;
  analogYes: number | null;
  analogNo: number | null;
  analogAbstain: number | null;
  /** How a meeting vote runs; null while a draft, APP for circular votes. */
  voteMode: VoteMode | null;
  /** Voters present now: the most a show of hands may count. */
  presentVoters: number;
  result: Result | null;
  openedAt: string | null;
  closedAt: string | null;
  voted: boolean;
  canVote: boolean;
  canManage: boolean;
  /** Circular votes: board members who have not voted yet (for who runs it). */
  pending: Person[];
  /** Who carries it out; empty = the board. */
  assignees: Person[];
  /** By when it is to be carried out (ISO date). */
  implementDue: string | null;
  /** Its task "umsetzen", once passed. */
  taskId: string | null;
  taskStatus: 'OPEN' | 'IN_PROGRESS' | 'DONE' | null;
  links: LinkedRef[];
}

export interface NewResolution {
  title: string;
  text: string | null;
  /** null: the meeting type's simple majority. */
  majority: Majority | null;
  /** Empty = the board. */
  assigneeIds: string[];
  implementDue: string | null;
}
