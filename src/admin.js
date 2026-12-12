import { Store } from '@store';
import { $, PLACES, esc, online, reviews } from './core.js';
import { hideSheet, open } from './ui/sheets.js';
import { delReview } from './reviews/data.js';
import { piHTML } from './reviews/wall.js';
import { wallClick } from './reviews/shops.js';
import { ME, whoRefresh } from './account.js';
import {
  GEOFILL,
  admPlaceHTML,
  arRender,
  areaOpen,
  geoFillHTML,
  geoFillRun,
  openArea,
  pendPlaces,
} from './area/map.js';

import { loadTravelReps, trepClick, trepCount, trepHTML } from './thai/mod.js';

export let reportsList;

export function set_reportsList(v) {
  return (reportsList = v);
}

export const CAT_TH = {
  spam: 'สแปม/โฆษณา',
  nonsense: 'ไร้สาระ',
  toxic: 'หยาบคาย',
  negative: 'แรงเกินไป',
  personal: 'ข้อมูลส่วนตัว',
  user: 'ผู้ใช้รายงาน',
  other: 'อื่น ๆ',
};
export const SRC_TH = { ai: 'AI ตรวจพบ', rule: 'ระบบตรวจอัตโนมัติ', user: 'ผู้ใช้รายงาน' };
export function modPrompt(r) {
  return `คุณคือผู้ตรวจรีวิวร้านอาหารในแอปชุมชน "เต๋าทอย" ตัดสินว่ารีวิวนี้ควรส่งให้แอดมินตรวจหรือไม่
ส่ง (flag=true) เมื่อเข้าข่ายอย่างใดอย่างหนึ่ง:
- spam: โฆษณา ลิงก์ ชวนซื้อ/ชวนแอดไลน์
- nonsense: ข้อความมั่ว พิมพ์สุ่ม ไม่เกี่ยวกับร้านหรืออาหาร
- toxic: หยาบคาย ด่าทอ ดูหมิ่น โจมตีตัวบุคคล
- negative: เชิงลบรุนแรงเกินเหตุ เช่น สาปแช่ง ใส่ร้าย ชวนแบน โดยไม่มีเนื้อหาว่าอาหาร/บริการแย่อย่างไร
- personal: เปิดเผยข้อมูลส่วนตัว เช่น เบอร์โทร ชื่อนามสกุลพนักงาน
คำติที่มีเหตุผล เช่น "รสจัดไป รอนาน แพงไปหน่อย" หรือให้ 1 ดาวพร้อมเหตุผล ไม่ต้องส่ง
ตอบเป็น JSON อย่างเดียว: {"flag":true|false,"category":"spam|nonsense|toxic|negative|personal|ok","reason":"เหตุผลภาษาไทยสั้น ๆ ไม่เกิน 80 ตัวอักษร"}
รีวิว:
${JSON.stringify({ ร้าน: r.shop, เมนู: r.menu, ดาว: r.stars, แท็ก: r.tags, รีวิว: r.note })}`;
}
export const BAD = /(ควย|เหี้ย|เหี้ย|สัส|ไอ้สัตว์|ไอ้เวร|เย็ด|ระยำ|ชาติชั่ว|อีดอก|fuck|shit|bitch|asshole)/i;
export function ruleCheck(r) {
  const t = [r.shop, r.menu, r.note, (r.tags || []).join(' ')].join(' ');
  if (BAD.test(t)) return { flag: true, category: 'toxic', reason: 'พบคำหยาบ', src: 'rule' };
  if (/https?:\/\/|www\.|line\.me|\bไลน์\s*[:@]|@\w{4,}/i.test(t))
    return { flag: true, category: 'spam', reason: 'มีลิงก์หรือช่องทางติดต่อ อาจเป็นโฆษณา', src: 'rule' };
  if (/(?:\d[\s-]?){9,}/.test(t)) return { flag: true, category: 'personal', reason: 'มีตัวเลขคล้ายเบอร์โทร', src: 'rule' };
  if (
    /([^\d\s])\1{7,}/.test(t) ||
    (String(r.note || '').length > 3 && !/[ก-๙a-z]/i.test(r.note)) ||
    String(r.shop || '').trim().length < 2
  )
    return { flag: true, category: 'nonsense', reason: 'ข้อความดูเป็นการพิมพ์มั่ว', src: 'rule' };
  return { flag: false, category: 'ok', reason: '', src: 'rule' };
}
export async function moderateReview(r) {
  if (!online) return;
  let res = null;
  try {
    res = await Store.moderate(r, modPrompt(r));
  } catch (e) {}
  if (!res || typeof res.flag !== 'boolean') res = ruleCheck(r);
  else {
    res.src = res.src || 'ai';
    const h = ruleCheck(r);
    if (!res.flag && h.flag) res = h;
  }
  if (res.flag && !res.reported) {
    try {
      await Store.report({
        id: 'auto-' + r.id,
        reviewId: r.id,
        category: CAT_TH[res.category] ? res.category : 'other',
        reason: String(res.reason || '').slice(0, 200),
        src: res.src,
        by: null,
        ts: Date.now(),
      });
    } catch (e) {}
  }
}
export function toast(t) {
  const e = $('toast');
  e.textContent = t;
  e.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove('show'), 2600);
}
export function drawAdmin() {
  const n = reportsList.length + pendPlaces().length + trepCount(),
    b = $('setBadge');
  b.hidden = !(ME.admin && n);
  b.textContent = n;
  $('admTab').hidden = !ME.admin;
  $('nav').classList.toggle('adm', !!ME.admin);
  if (open.includes('shAdmin')) renderAdmin();
}
export function renderAdmin() {
  const list = reportsList.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    pp = pendPlaces();
  $('admList').innerHTML =
    geoFillHTML() +
    trepHTML() +
    (pp.length
      ? `<h4 style="margin:0 0 8px">ร้านใหม่รอตรวจ (${pp.length})</h4>` +
        pp.map(admPlaceHTML).join('') +
        '<h4 style="margin:16px 0 8px">รีวิวที่ถูกรายงาน</h4>'
      : '') +
    (list.length
      ? list
          .map((rp) => {
            const r = reviews.find((x) => x.id === rp.reviewId);
            const d = new Date(rp.ts || Date.now());
            return `<div class="adm"><div class="admh"><span class="chip-cat">${esc(CAT_TH[rp.category] || rp.category)}</span><span class="small">${esc(SRC_TH[rp.src] || '')} · ${d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span></div>${rp.reason ? `<p class="admr">${esc(rp.reason)}</p>` : ''}${r ? piHTML(r) : '<div class="empty">รีวิวนี้ถูกลบไปแล้ว</div>'}<div class="admact">${r ? `<button type="button" class="danger" data-adel="${esc(rp.id)}">ลบรีวิว</button>` : ''}<button type="button" data-aok="${esc(rp.id)}">${r ? 'ไม่เป็นไร เก็บไว้' : 'ล้างรายการ'}</button></div></div>`;
          })
          .join('')
      : '<div class="empty">ไม่มีรายงานค้าง</div>');
  setTimeout(whoRefresh, 0);
}
export async function reportReview(id) {
  if (!online || !ME.id) {
    toast('ต้องเข้าสู่ระบบก่อนรายงาน');
    return;
  }
  try {
    await Store.report({
      id: 'u-' + id + '-' + ME.id,
      reviewId: id,
      category: 'user',
      reason: 'ผู้ใช้รายงานว่าไม่เหมาะสม',
      src: 'user',
      by: ME.id,
      ts: Date.now(),
    });
    toast('ส่งรายงานให้แอดมินแล้ว ขอบคุณครับ');
  } catch (e) {
    toast('ส่งรายงานไม่สำเร็จ');
  }
}

export function init() {
  /* moderation + admin */
  reportsList = [];
  $('admList').addEventListener('click', async (e) => {
    if (await trepClick(e, () => loadTravelReps(drawAdmin), toast)) return;
    if (e.target.closest('#gfGo')) {
      geoFillRun();
      return;
    }
    if (e.target.closest('#gfStop')) {
      if (GEOFILL) GEOFILL.run = false;
      return;
    }
    const gfo = e.target.closest('[data-gfo]');
    if (gfo) {
      const [lid, i] = gfo.dataset.gfo.split('|');
      hideSheet('shAdmin');
      openArea(lid, +i);
      return;
    }
    const pa = e.target.closest('[data-pa]');
    if (pa) {
      const id = pa.dataset.pa,
        st = pa.dataset.st;
      if (st === 'rejected' && pa.dataset.arm !== '1') {
        pa.dataset.arm = '1';
        pa.textContent = 'ยืนยันไม่อนุมัติ';
        return;
      }
      try {
        await Store.setPlaceStatus(id, st);
        const x = PLACES.find((p) => p.id === id);
        if (x) x.status = st;
        drawAdmin();
        toast(st === 'approved' ? 'อนุมัติร้านแล้ว ขึ้นแผนที่ให้ทุกคนเห็น' : 'ไม่อนุมัติร้านนี้แล้ว');
        if (areaOpen()) arRender();
      } catch (err) {
        toast('ทำรายการไม่สำเร็จ');
      }
      return;
    }
    const del = e.target.closest('[data-adel]'),
      ok = e.target.closest('[data-aok]');
    if (del) {
      const rp = reportsList.find((x) => x.id === del.dataset.adel);
      if (!rp) return;
      if (del.dataset.arm !== '1') {
        del.dataset.arm = '1';
        del.textContent = 'ยืนยันลบรีวิว';
        return;
      }
      try {
        await delReview(rp.reviewId);
      } catch (err) {
        toast('ลบรีวิวไม่สำเร็จ');
        return;
      }
      const rel = reportsList.filter((x) => x.reviewId === rp.reviewId);
      for (const x of rel) {
        try {
          await Store.deleteReport(x.id);
        } catch (err) {}
      }
      reportsList = reportsList.filter((x) => x.reviewId !== rp.reviewId);
      drawAdmin();
      toast('ลบรีวิวแล้ว');
      return;
    }
    if (ok) {
      try {
        await Store.deleteReport(ok.dataset.aok);
      } catch (err) {}
      reportsList = reportsList.filter((x) => x.id !== ok.dataset.aok);
      drawAdmin();
      return;
    }
    wallClick(e);
  });
}
