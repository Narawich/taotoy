import { Store } from '@store';
import { S, dayKey, isToday, online, reviews, saveLocal, set_reviews, set_trips, trips } from '../core.js';
import { hideSheet, open } from '../ui/sheets.js';
import { RV, oneId, renderWall } from './shops.js';
import { renderAll } from '../passport.js';

/* data */
export async function putReview(r) {
  if (RV.line === r.line && (!RV.code || RV.code === r.code) && !RV.q && !RV.items.some((x) => x.id === r.id)) {
    RV.items.unshift(r);
  }
  if (online) {
    await Store.saveReview(r);
    flushPend(r);
  } else {
    set_reviews([r, ...reviews.filter((x) => x.id !== r.id)]);
    saveLocal();
    renderAll();
  }
}
/* ตาที่ทอยเล่น ๆ ยังไม่เก็บขึ้นระบบ เก็บเฉพาะตาที่มีรีวิวแล้ว (ตาในทริปเก็บทันทีเพื่อให้เพื่อนเดินตาม) */
export function prunePend() {
  S.pend = (S.pend || []).filter((t) => t && isToday(t.ts)).slice(0, 40);
}
export async function flushPend(r) {
  prunePend();
  const hit = S.pend.filter(
    (t) => t.line === r.line && t.code === r.code && dayKey(t.ts) === dayKey(r.ts) && t.ts <= r.ts + 1000
  );
  if (!hit.length) return;
  S.pend = S.pend.filter((t) => !hit.includes(t));
  saveLocal();
  for (const t of hit) {
    const lv = trips.find((x) => x.id === t.id) || t;
    try {
      await Store.saveTrip(lv);
    } catch (e) {
      S.pend.push(t);
      saveLocal();
    }
  }
}
export async function delReview(id) {
  if (online) {
    await Store.deleteReview(id);
  } else {
    set_reviews(reviews.filter((x) => x.id !== id));
    saveLocal();
    renderAll();
  }
  RV.items = RV.items.filter((x) => x.id !== id);
  if (oneId === id && open.includes('shOne')) hideSheet('shOne');
  renderWall();
}
export async function addTrip(t) {
  set_trips([t, ...trips.filter((x) => x.id !== t.id)].slice(0, 300));
  if (online && !t.group) {
    prunePend();
    S.pend.unshift(t);
    saveLocal();
    return;
  }
  saveLocal();
  if (online) {
    try {
      await Store.saveTrip(t);
    } catch (e) {}
  }
}
