/* รายงานทริป (ผู้ใช้) + รายการทริปที่ถูกรายงานในแท็บแอดมิน */
import { Store } from '@store';
import { esc } from '../core.js';
import { ME } from '../account.js';
import { pName } from './data.js';

export const TCAT = {
  spam: 'สแปม / โฆษณา',
  toxic: 'คำหยาบ / ไม่เหมาะสม',
  personal: 'ข้อมูลส่วนตัวคนอื่น',
  fake: 'ข้อมูลไม่จริง',
  other: 'อื่น ๆ',
};
export let TREP = [];
const TV = new Map();

export async function loadTravelReps(after) {
  if (!ME.admin || !Store.travelReports) {
    TREP = [];
    return;
  }
  try {
    TREP = await Store.travelReports();
    const ids = [...new Set(TREP.map((r) => r.travelId))].filter((id) => !TV.has(id));
    for (const id of ids) {
      try {
        const t = await Store.getTravel(id);
        if (t) TV.set(id, t);
      } catch (e) {}
    }
  } catch (e) {
    TREP = [];
  }
  after && after();
}
/* จำนวนทริป (ไม่ใช่จำนวนรายงาน) ที่รอแอดมินดู */
export const trepCount = () => new Set(TREP.map((r) => r.travelId)).size;

export function trepHTML() {
  if (!TREP.length) return '';
  const by = new Map();
  TREP.forEach((r) => by.set(r.travelId, [...(by.get(r.travelId) || []), r]));
  return (
    `<h4 style="margin:0 0 8px">ทริปที่ถูกรายงาน (${by.size})</h4>` +
    [...by.entries()]
      .map(([id, rs]) => {
        const t = TV.get(id),
          cats = [...new Set(rs.map((r) => TCAT[r.category] || r.category))].join(' · ');
        const reasons = rs
          .map((r) => r.reason)
          .filter(Boolean)
          .slice(0, 3);
        return `<div class="adm"><div class="admh"><span class="chip-cat">${esc(cats)}</span><span class="small">${rs.length} คนรายงาน</span></div>
          ${reasons.map((x) => `<p class="admr">${esc(x)}</p>`).join('')}
          ${t ? `<p style="margin:6px 0"><b>${esc(t.title)}</b><br><span class="small">${esc(pName(t.to))} · ${t.status === 'hidden' ? 'ซ่อนอยู่' : 'ทุกคนเห็น'}</span></p>` : '<div class="empty">ทริปนี้ถูกลบไปแล้ว</div>'}
          <div class="admact">${t ? `<a class="btnlike" href="#tv/${esc(id)}">ดูทริป</a>${t.status === 'hidden' ? `<button type="button" data-tvst="${esc(id)}" data-st="public">เลิกซ่อน</button>` : `<button type="button" class="danger" data-tvst="${esc(id)}" data-st="hidden">ซ่อนทริป</button>`}` : ''}<button type="button" data-tvok="${esc(id)}">ล้างรายงาน</button></div></div>`;
      })
      .join('') +
    '<h4 style="margin:16px 0 8px">รีวิวที่ถูกรายงาน</h4>'
  );
}

export async function trepClick(e, done, toast) {
  const st = e.target.closest('[data-tvst]'),
    ok = e.target.closest('[data-tvok]');
  if (!st && !ok) return false;
  try {
    if (st) {
      await Store.setTravelStatus(st.dataset.tvst, st.dataset.st);
      const t = TV.get(st.dataset.tvst);
      if (t) t.status = st.dataset.st;
      toast(st.dataset.st === 'hidden' ? 'ซ่อนทริปแล้ว คนอื่นจะไม่เห็น' : 'เลิกซ่อนทริปแล้ว');
    } else {
      await Store.clearTravelReports(ok.dataset.tvok);
      TREP = TREP.filter((r) => r.travelId !== ok.dataset.tvok);
      toast('ล้างรายงานแล้ว');
    }
  } catch (err) {
    toast('ทำรายการไม่สำเร็จ');
  }
  done && done();
  return true;
}
