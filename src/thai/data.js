/* เที่ยวประเทศไทย: ข้อมูลจังหวัด + ตัวช่วยคำนวณทริป
   ขอบเขต/จุดกลางจังหวัดจาก geoBoundaries (CC BY 4.0) · รหัสจังหวัด = ISO 3166-2 (TH-10 → th10) */
import PROVINCES from './provinces.json';

export const PROV = PROVINCES;
export const PBY = Object.fromEntries(PROVINCES.map((p) => [p.id, p]));
export const REG = { n: 'ภาคเหนือ', ne: 'ภาคอีสาน', c: 'ภาคกลาง', e: 'ภาคตะวันออก', w: 'ภาคตะวันตก', s: 'ภาคใต้' };
export const BKK = 'th10';
/* ชื่อสั้นสำหรับหมุด/คลิป */
export const pShort = (id) => {
  const p = PBY[id];
  if (!p) return '';
  return id === BKK ? 'กรุงเทพฯ' : p.th;
};
export const pName = (id) => (PBY[id] ? PBY[id].th : '');

/* ยานพาหนะ: ชื่อ, คำกริยาในคลิป, ไอคอน (path แบบ SVG 24x24 ใช้ได้ทั้งใน HTML และ canvas Path2D) */
export const TR = {
  plane: {
    t: 'เครื่องบิน',
    v: 'บินไป',
    fill: true,
    d: 'M21 15v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5.5z',
  },
  train: {
    t: 'รถไฟ',
    v: 'นั่งรถไฟไป',
    d: 'M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10h14M9 21l1.5-4M15 21l-1.5-4M9 13.5h.01M15 13.5h.01',
  },
  bus: {
    t: 'รถทัวร์',
    v: 'นั่งรถทัวร์ไป',
    d: 'M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2zM4 11h16M7 21v-4M17 21v-4M8 14h.01M16 14h.01',
  },
  car: {
    t: 'ขับรถ',
    v: 'ขับรถไป',
    d: 'M5 16l1.5-5a2 2 0 0 1 2-1.5h7a2 2 0 0 1 2 1.5L19 16v3H5zM8 16h.01M16 16h.01M7 19v2M17 19v2',
  },
};
export const trIcon = (k, cls = 'i') => {
  const t = TR[k] || TR.car;
  return t.fill
    ? `<svg class="${cls}" viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="${t.d}"/></svg>`
    : `<svg class="${cls}" viewBox="0 0 24 24"><path d="${t.d}"/></svg>`;
};
export const KIND = { see: 'ที่เที่ยว', eat: 'ร้านอาหาร', stay: 'ที่พัก' };
export const DURS = ['', 'ไม่ถึง 1 ชม.', '1–2 ชม.', '2–4 ชม.', 'ครึ่งวัน', 'ทั้งวัน'];

/* จำนวนวัน/คืนจากวันไป-กลับ (yyyy-mm-dd) */
export function dayCount(d0, d1) {
  const a = Date.parse(d0 + 'T00:00:00Z'),
    b = Date.parse(d1 + 'T00:00:00Z');
  if (!isFinite(a) || !isFinite(b) || b < a) return { days: 1, nights: 0 };
  const n = Math.round((b - a) / 864e5);
  return { days: n + 1, nights: n };
}
export function durTxt(t) {
  const { days, nights } = dayCount(t.d0, t.d1);
  return nights ? `${days} วัน ${nights} คืน` : '1 วัน';
}
const num = (v) => (v == null || v === '' || !isFinite(+v) ? 0 : Math.max(0, +v));
/* ค่าใช้จ่ายต่อคน แยกหมวด */
export function costParts(t) {
  const st = t.stops || [];
  const by = (k) => st.filter((p) => (p.kind || 'see') === k).reduce((a, p) => a + num(p.cost), 0);
  return { tr: num(t.costTr), stay: num(t.costStay) + by('stay'), eat: by('eat'), see: by('see') };
}
export function costTotal(t) {
  const c = costParts(t);
  return c.tr + c.stay + c.eat + c.see;
}
export const baht = (n) => '฿' + Math.round(n).toLocaleString('en-US');
export const photosOf = (t) => (t.stops || []).flatMap((p) => p.photos || []);
export function monthTxt(d) {
  const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const x = new Date(d + 'T00:00:00');
  return isFinite(x) ? `${M[x.getMonth()]} ${x.getFullYear() + 543}` : '';
}
export const todayISO = (off = 0) => {
  const d = new Date(Date.now() + off * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const newTvId = () => 'tv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
