import { LBY, LINES } from './data.js';
import { recDest } from './clip/story.js';
import { ME } from './account.js';

export let S, reviews, trips, GROUPS, PLACES, online, tripsRemote, busy, pathSet, zoom, view, ac;

export function set_reviews(v) {
  return (reviews = v);
}
export function set_trips(v) {
  return (trips = v);
}
export function set_GROUPS(v) {
  return (GROUPS = v);
}
export function set_PLACES(v) {
  return (PLACES = v);
}
export function set_online(v) {
  return (online = v);
}
export function set_tripsRemote(v) {
  return (tripsRemote = v);
}
export function set_busy(v) {
  return (busy = v);
}
export function set_pathSet(v) {
  return (pathSet = v);
}
export function set_zoom(v) {
  return (zoom = v);
}
export function set_view(v) {
  return (view = v);
}
export function set_ac(v) {
  return (ac = v);
}

export const $ = (id) => document.getElementById(id);
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
  );
export const okUrl = (u) =>
  typeof u === 'string' && (u.startsWith('https://') || u.startsWith('/_blob/') || u.startsWith('data:image/'));
export const K = 'bkkrail.v1';
export const saveLocal = () => {
  try {
    localStorage.setItem(K, JSON.stringify({ S, reviews: online ? [] : reviews, trips: tripsRemote ? [] : trips }));
  } catch (e) {}
};
export const L = () => LBY[S.line] || LINES[0];
export const dayKey = (ts) => {
  const d = new Date(ts);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
};
export const isToday = (ts) => !!ts && dayKey(ts) === dayKey(Date.now());
export const mine = (x) => !x.by || !ME.id || x.by === ME.id;
export const mid = (l) => Math.floor((l.s.length - 1) / 2);
export const NW = 1040,
  NH = 1100,
  PADX = 60,
  PADT = 90;
export function beep(f = 660, d = 0.06, v = 0.08) {
  if (!S.snd) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.value = f;
    g.gain.value = v;
    o.connect(g);
    g.connect(ac.destination);
    if (typeof recDest !== 'undefined' && recDest) g.connect(recDest);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.stop(ac.currentTime + d);
  } catch (e) {}
}
// รูปพื้นใส (PNG): วางแทนหัวทั้งหัว ไม่มีวงกลม/ขอบ/หมวก
const CHARSTICKER = (c, face) =>
  `<ellipse cx="30" cy="71" rx="17" ry="3" fill="rgba(0,0,0,.2)"/><path d="M15 48a15 12 0 0 1 30 0v11a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8z" fill="${c}"/><path d="M15 53h30" stroke="rgba(255,255,255,.45)" stroke-width="3"/><image href="${face}" x="5" y="-1" width="50" height="50" preserveAspectRatio="xMidYMid meet"/><path d="M47 47l8-16M50 48l8-16" stroke="#7a4b21" stroke-width="2.2" stroke-linecap="round"/>`;
export const CHARINNER = (c, face) =>
  face && face.startsWith('data:image/png')
    ? CHARSTICKER(c, face)
    : face
      ? `<defs><clipPath id="fcp"><circle cx="30" cy="25" r="19"/></clipPath></defs><ellipse cx="30" cy="71" rx="17" ry="3" fill="rgba(0,0,0,.2)"/><path d="M15 48a15 12 0 0 1 30 0v11a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8z" fill="${c}"/><path d="M15 53h30" stroke="rgba(255,255,255,.45)" stroke-width="3"/><circle cx="30" cy="25" r="21" fill="#fff"/><image href="${face}" x="11" y="6" width="38" height="38" clip-path="url(#fcp)" preserveAspectRatio="xMidYMid slice"/><circle cx="30" cy="25" r="20" fill="none" stroke="${c}" stroke-width="2.5"/><path d="M16 11a16 10 0 0 1 28 0z" fill="${c}"/><rect x="14" y="9.5" width="32" height="3.2" rx="1.6" fill="#141414" opacity=".85"/><path d="M47 47l8-16M50 48l8-16" stroke="#7a4b21" stroke-width="2.2" stroke-linecap="round"/>`
      : `<ellipse cx="30" cy="71" rx="17" ry="3" fill="rgba(0,0,0,.2)"/><path d="M13 44a17 15 0 0 1 34 0v14a9 9 0 0 1-9 9H22a9 9 0 0 1-9-9z" fill="${c}"/><path d="M13 50h34" stroke="rgba(255,255,255,.45)" stroke-width="3"/><circle cx="30" cy="30" r="16" fill="#ffdcb5"/><path d="M14 27a16 16 0 0 1 32 0z" fill="${c}"/><rect x="12" y="25" width="36" height="4" rx="2" fill="#141414" opacity=".85"/><circle cx="24" cy="33" r="2.4" fill="#141414"/><circle cx="36" cy="33" r="2.4" fill="#141414"/><path d="M25 39q5 4 10 0" stroke="#141414" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="20" cy="38" r="2.5" fill="#ff8f8f" opacity=".6"/><circle cx="40" cy="38" r="2.5" fill="#ff8f8f" opacity=".6"/><path d="M48 40l8-16M51 41l8-16" stroke="#7a4b21" stroke-width="2.2" stroke-linecap="round"/>`;

export function init() {
  S = {
    line: 'suk',
    pos: null,
    dice: 2,
    dir: 'rand',
    start: 'mid',
    edge: 'bounce',
    ch: 0,
    snd: 1,
    last: null,
    mission: null,
    bud: 'rand',
    bMin: 50,
    bMax: 300,
    bFix: 150,
    mis: 1,
  };
  reviews = [];
  trips = [];
  GROUPS = {};
  PLACES = [];
  try {
    const o = JSON.parse(localStorage.getItem(K) || '{}');
    Object.assign(S, o.S || {});
    reviews = o.reviews || [];
    trips = o.trips || [];
  } catch (e) {}
  online = false;
  tripsRemote = false;
  trips = trips.filter(
    (t) =>
      dayKey(t.ts) === dayKey(Date.now()) ||
      t.group ||
      reviews.some((r) => r.line === t.line && r.code === t.code && dayKey(r.ts) === dayKey(t.ts))
  );
  if (S.pos == null || S.pos >= L().s.length) S.pos = mid(L());
  busy = false;
  pathSet = new Set();
  zoom = 1;
  view = null;
  ac = null;
}
