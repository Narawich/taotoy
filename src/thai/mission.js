/* ภารกิจจากเต๋า: ทอยได้จังหวัดไหน ได้ภารกิจ 3 ข้อของจังหวัดนั้น
   บางข้อแอปเช็กให้เองจากทริปที่บันทึก (งบ, ยานพาหนะ, เที่ยว 3 ที่ในวันเดียว, ที่ยอดฮิต) ที่เหลือผู้ใช้ติ๊กเอง
   ภารกิจที่รับไว้เก็บในเครื่อง (ทีละ 1 จังหวัด) แล้วติดไปกับทริปตอนบันทึก */
import { Store } from '@store';
import { PBY, TR, baht, costTotal, pShort } from './data.js';

const KEY = 'taotoy.thmis';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) =>
  a
    .map((x) => [Math.random(), x])
    .sort((p, q) => p[0] - q[0])
    .map((x) => x[1]);

/* ภารกิจทั่วไป (ใช้ได้ทุกจังหวัด) · auto = แอปเช็กจากทริปได้ */
function pool(id) {
  const p = pShort(id),
    b = pick([1500, 2000, 2500, 3000, 4000, 5000]),
    tr = pick(Object.keys(TR));
  return [
    { k: 'eat', t: `กินของขึ้นชื่อของ${p} 1 อย่าง` },
    { k: 'sign', t: `ถ่ายรูปกับป้ายชื่อจังหวัด หรือศาลากลาง${p}` },
    { k: 'temple', t: 'ไหว้พระวัดสำคัญของจังหวัด 1 วัด' },
    { k: 'market', t: 'เดินตลาดท้องถิ่น ซื้อของติดมือกลับมา 1 อย่าง' },
    { k: 'view', t: 'ไปจุดชมวิวหรือที่ธรรมชาติ 1 ที่' },
    { k: 'local', t: 'ลองร้านที่ยังไม่มีใครรีวิวในเต๋าทอย' },
    { k: 'three', t: 'เที่ยวให้ครบ 3 ที่ภายในวันเดียว', auto: true },
    { k: 'budget:' + b, t: `คุมงบทั้งทริปไม่เกิน ${baht(b)}/คน`, auto: true },
    { k: 'tr:' + tr, t: `เดินทางไปด้วย${TR[tr].t}`, auto: true },
  ];
}

/* ที่ที่คนในแอปไปกันเยอะสุดในจังหวัดนั้น (ถ้ามี) → เป็นภารกิจพิเศษ */
async function hotSpot(id) {
  try {
    const l = await Store.listTravels(id);
    const n = new Map();
    l.forEach((t) =>
      (t.stops || []).forEach((s) => {
        const k = String(s.title || '').trim();
        if (k && k !== 'ไม่มีชื่อ') n.set(k, (n.get(k) || 0) + 1);
      })
    );
    const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
    return top && top[1] >= 1 ? top[0] : null;
  } catch (e) {
    return null;
  }
}

export async function makeMissions(id) {
  const hot = await hotSpot(id);
  const base = shuffle(pool(id));
  // อย่างน้อย 1 ข้อที่แอปเช็กให้ได้ และไม่ให้ซ้ำประเภท
  const auto = base.find((m) => m.auto),
    rest = base.filter((m) => m !== auto && !m.auto);
  const out = [];
  if (hot) out.push({ k: 'hot', t: `ไปที่ยอดฮิตในเต๋าทอย: ${hot}`.slice(0, 120), auto: true, hot });
  out.push(auto);
  while (out.length < 3) out.push(rest.shift());
  return out.slice(0, 3).map((m) => ({ ...m, done: false }));
}

export function getActive() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || 'null');
    return m && PBY[m.prov] && Array.isArray(m.items) ? m : null;
  } catch (e) {
    return null;
  }
}
export function setActive(m) {
  try {
    if (m) localStorage.setItem(KEY, JSON.stringify(m));
    else localStorage.removeItem(KEY);
  } catch (e) {}
}

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\s+/g, '');
/* เช็กข้อที่แอปตัดสินได้จากข้อมูลทริป (คืน null = ให้ผู้ใช้ติ๊กเอง) */
export function autoDone(m, t) {
  const st = t.stops || [];
  if (m.k === 'three') {
    const per = {};
    st.forEach((s) => (per[+s.day || 1] = (per[+s.day || 1] || 0) + 1));
    return Object.values(per).some((n) => n >= 3);
  }
  if (m.k.startsWith('budget:')) {
    const tot = costTotal(t);
    return tot > 0 && tot <= +m.k.split(':')[1];
  }
  if (m.k.startsWith('tr:')) return t.tr === m.k.split(':')[1];
  if (m.k === 'hot') {
    const h = norm(m.hot || String(m.t).split(': ').slice(1).join(': '));
    return !!h && st.some((s) => norm(s.title).includes(h) || (h.includes(norm(s.title)) && norm(s.title).length >= 4));
  }
  return null;
}
export const isAuto = (m) => m.k === 'three' || m.k === 'hot' || /^(budget|tr):/.test(m.k);
/* สถานะล่าสุดของภารกิจในทริปนี้ */
export function evalMissions(list, t) {
  return (list || []).map((m) => {
    const a = isAuto(m) ? autoDone(m, t) : null;
    return { ...m, done: a == null ? !!m.done : a };
  });
}
export const allDone = (l) => !!l && l.length > 0 && l.every((m) => m.done);
