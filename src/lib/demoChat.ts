/**
 * Demo conversations for the parent Messages tab. A tiny external store (no
 * server): seeded chats and groups, a "live" ticker that delivers new messages
 * with a typing indicator first, and scripted replies when the parent sends
 * something (sent → delivered → read → typing → reply).
 */
import { useSyncExternalStore } from 'react';

export type DemoKind = 'direct' | 'group' | 'channel';
export type DemoStatus = 'sent' | 'delivered' | 'read';
export type DemoMsg = {
  id: string;
  from: string; // 'me' or a member name
  text: string;
  at: number;
  status?: DemoStatus;
  file?: { name: string; size: string };
};
export type DemoConv = {
  id: string;
  kind: DemoKind;
  name: string;
  role: string; // "Class teacher · P5 B", "12 members"…
  members: string[]; // names that can speak (group) or [name] (direct)
  accent: string;
  online?: boolean;
  pinned?: boolean;
  muted?: boolean;
  readOnly?: boolean;
  unread: number;
};

const MIN = 60_000;
const HOUR = 60 * MIN;
const now = Date.now();
const ago = (ms: number) => now - ms;
let uid = 0;
const mid = () => `m${++uid}`;
const m = (from: string, text: string, at: number, extra: Partial<DemoMsg> = {}): DemoMsg => ({ id: mid(), from, text, at, ...extra });

const CONVS: DemoConv[] = [
  { id: 'd-uwase', kind: 'direct', name: 'Ms. Claire Uwase', role: 'Class teacher · P5 B', members: ['Ms. Claire Uwase'], accent: '#2563EB', online: true, pinned: true, unread: 2 },
  { id: 'g-p5b', kind: 'group', name: 'P5 B · Class updates', role: 'Class group · staff post, parents read', members: ['Ms. Claire Uwase'], accent: '#0D9488', pinned: true, readOnly: true, unread: 3 },
  { id: 'c-school', kind: 'channel', name: 'School Announcements', role: 'Official channel · read only', members: ['Administration'], accent: '#0B1F44', readOnly: true, unread: 1 },
  { id: 'd-bursar', kind: 'direct', name: 'Mrs. Grace Mukamana', role: 'Bursar · Finance', members: ['Mrs. Grace Mukamana'], accent: '#F97316', unread: 0 },
  { id: 'g-bus', kind: 'group', name: 'Bus Route 3', role: 'Transport updates · staff post, parents read', members: ['Driver Jean Paul'], accent: '#F59E0B', readOnly: true, unread: 0 },
  { id: 'd-dos', kind: 'direct', name: 'Mr. Samuel Nkurunziza', role: 'Director of Studies', members: ['Mr. Samuel Nkurunziza'], accent: '#475569', unread: 0 },
  { id: 'g-swim', kind: 'group', name: 'Swimming Club', role: 'Club notices · staff post, parents read', members: ['Coach Aline'], accent: '#0EA5E9', readOnly: true, unread: 0 },
];

const SEED: Record<string, DemoMsg[]> = {
  'd-uwase': [
    m('me', 'Good morning Ms. Uwase. Amani said he struggled with the fractions homework.', ago(26 * HOUR), { status: 'read' }),
    m('Ms. Claire Uwase', 'Good morning! Yes, we covered mixed numbers yesterday. I will give him a few extra practice sheets.', ago(25.5 * HOUR)),
    m('me', 'Thank you, that would help a lot.', ago(25 * HOUR), { status: 'read' }),
    m('Ms. Claire Uwase', 'Quick reminder: the class trip permission slip is due this Friday.', ago(34 * MIN)),
    m('Ms. Claire Uwase', 'Amani did very well in today’s reading aloud. Proud of him! 🌟', ago(9 * MIN)),
  ],
  'g-p5b': [
    m('Ms. Claire Uwase', 'Science project list for Term 3. Projects are due on the 18th.', ago(4.8 * HOUR), { file: { name: 'Science-projects-Term-3.pdf', size: '218 KB' } }),
    m('Ms. Claire Uwase', 'Trip reminder: buses leave at 8:00 next Thursday. Children come in uniform with a packed snack.', ago(52 * MIN)),
    m('Ms. Claire Uwase', 'Please send any questions to me directly and I will reply today.', ago(20 * MIN)),
  ],
  'c-school': [
    m('Administration', 'Term 3 exams begin on Monday. Timetables are in the Academics tab.', ago(2 * 24 * HOUR)),
    m('Administration', 'Reminder: the school will close at noon on Friday for staff training. Buses run an hour early.', ago(3 * HOUR)),
  ],
  'd-bursar': [
    m('me', 'Hello, I paid the Term 3 fees by mobile money this morning.', ago(3 * 24 * HOUR), { status: 'read' }),
    m('Mrs. Grace Mukamana', 'Received, thank you. Your receipt is now in the Fees tab.', ago(3 * 24 * HOUR - 20 * MIN)),
  ],
  'g-bus': [
    m('Driver Jean Paul', 'Tomorrow’s pick-up is 15 minutes earlier because of the road works.', ago(3 * 24 * HOUR)),
  ],
  'd-dos': [
    m('Mr. Samuel Nkurunziza', 'Report cards will be ready for collection from the 20th.', ago(6 * 24 * HOUR)),
  ],
  'g-swim': [
    m('Coach Aline', 'Training moves to the indoor pool this week.', ago(5 * 24 * HOUR)),
  ],
};

// What each chat says next while the app is "live".
const LIVE: { conv: string; from: string; text: string }[] = [
  { conv: 'g-p5b', from: 'Ms. Claire Uwase', text: 'Please keep snacks nut-free, one child has an allergy. Thank you!' },
  { conv: 'g-bus', from: 'Driver Jean Paul', text: 'Running 5 minutes late this afternoon. Almost at the gate.' },
  { conv: 'd-bursar', from: 'Mrs. Grace Mukamana', text: 'A reminder that the uniform invoice is open until the 30th.' },
  { conv: 'g-swim', from: 'Coach Aline', text: 'Gala practice is on Wednesday at 4pm. Please bring towels.' },
];

const REPLIES: Record<string, string[]> = {
  default: ['Thank you, noted.', 'Understood. I will follow up shortly.', 'Great, thanks for letting me know.'],
  'd-uwase': ['Of course! I will keep you updated. 😊', 'Thank you for the message. Amani is doing well in class.', 'Noted. I will speak to him this afternoon.'],
  'd-bursar': ['Thank you. I will check and confirm today.', 'Received. The Fees tab will update shortly.'],
};

type State = {
  convs: DemoConv[];
  msgs: Record<string, DemoMsg[]>;
  typing: Record<string, string | null>;
  openId: string | null;
};

const state: State = {
  convs: CONVS.map((c) => ({ ...c })),
  msgs: Object.fromEntries(Object.entries(SEED).map(([k, v]) => [k, [...v]])),
  typing: {},
  openId: null,
};
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useDemoChat() {
  useSyncExternalStore(subscribe, () => version);
  return state;
}

export const lastOf = (id: string) => { const l = state.msgs[id] ?? []; return l[l.length - 1]; };
export const totalDemoUnread = () => state.convs.reduce((n, c) => n + (c.muted ? 0 : c.unread), 0);

export function setOpen(id: string | null) {
  state.openId = id;
  if (id) { const c = state.convs.find((x) => x.id === id); if (c && c.unread) { c.unread = 0; emit(); } }
}
export function markUnread(id: string) { const c = state.convs.find((x) => x.id === id); if (c) { c.unread = Math.max(c.unread, 1); emit(); } }
export function togglePin(id: string) { const c = state.convs.find((x) => x.id === id); if (c) { c.pinned = !c.pinned; emit(); } }
export function toggleMute(id: string) { const c = state.convs.find((x) => x.id === id); if (c) { c.muted = !c.muted; emit(); } }

const timers = new Set<ReturnType<typeof setTimeout>>();
const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };

function deliver(id: string, from: string, text: string) {
  const c = state.convs.find((x) => x.id === id);
  if (!c) return;
  (state.msgs[id] ??= []).push(m(from, text, Date.now()));
  if (state.openId !== id) c.unread += 1;
  emit();
}

/** Show "<name> is typing…", then deliver the message. */
function typeThenSend(id: string, from: string, text: string) {
  state.typing[id] = from;
  emit();
  later(() => { state.typing[id] = null; deliver(id, from, text); }, Math.min(3200, 900 + text.length * 40));
}

export function send(id: string, text: string) {
  const body = text.trim();
  if (!body) return;
  const msg = m('me', body, Date.now(), { status: 'sent' });
  (state.msgs[id] ??= []).push(msg);
  emit();
  const conv = state.convs.find((c) => c.id === id);
  if (!conv || conv.readOnly) return;
  later(() => { msg.status = 'delivered'; emit(); }, 700);
  later(() => { msg.status = 'read'; emit(); }, 1800);
  later(() => {
    const pool = REPLIES[id] ?? REPLIES.default;
    const who = conv.members[Math.floor(Math.random() * conv.members.length)];
    typeThenSend(id, who, pool[Math.floor(Math.random() * pool.length)]);
  }, 2600);
}

let liveIdx = 0;
let liveOn = 0;
/** Starts the incoming-message ticker (ref-counted so tab remounts are safe). */
export function startLive() {
  liveOn++;
  if (liveOn > 1) return stopLive;
  const tick = () => {
    if (!liveOn) return;
    const item = LIVE[liveIdx % LIVE.length];
    liveIdx++;
    typeThenSend(item.conv, item.from, item.text);
    later(tick, 16_000 + Math.random() * 10_000);
  };
  later(tick, 7000);
  return stopLive;
}
export function stopLive() {
  liveOn = Math.max(0, liveOn - 1);
  if (liveOn === 0) { timers.forEach(clearTimeout); timers.clear(); Object.keys(state.typing).forEach((k) => (state.typing[k] = null)); }
}

// ── Directory & starting new chats ───────────────────────────────────
export type Person = { id: string; name: string; role: string; section: 'Class teacher' | 'School office' ; accent: string; online?: boolean };
export const DIRECTORY: Person[] = [
  { id: 'p-uwase', name: 'Ms. Claire Uwase', role: 'Class teacher · P5 B', section: 'Class teacher', accent: '#2563EB', online: true },
  { id: 'p-nkurunziza', name: 'Mr. Samuel Nkurunziza', role: 'Director of Studies', section: 'School office', accent: '#475569' },
  { id: 'p-mukamana', name: 'Mrs. Grace Mukamana', role: 'Bursar · Finance', section: 'School office', accent: '#F97316' },
  { id: 'p-dm', name: 'Mr. Olivier Bizimana', role: 'Discipline master', section: 'School office', accent: '#EF4444' },
  { id: 'p-nurse', name: 'Mrs. Josiane Uwera', role: 'School nurse', section: 'School office', accent: '#EC4899', online: true },
];

/** Opens the existing direct chat with this person, or starts a new one. */
export function startDirect(p: Person): string {
  const found = state.convs.find((c) => c.kind === 'direct' && c.name === p.name);
  if (found) return found.id;
  const id = `d-${p.id}`;
  state.convs.push({ id, kind: 'direct', name: p.name, role: p.role, members: [p.name], accent: p.accent, online: p.online, unread: 0 });
  state.msgs[id] = [];
  emit();
  return id;
}
