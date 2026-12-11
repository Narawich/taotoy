/* แยกบรรทัดเมนูเป็น ชื่อเมนู / คะแนน / คำติชม
   "มัทฉะลาเต้ 10/10 อร่อยเว่อๆ" → { name: 'มัทฉะลาเต้', score: '10/10', note: 'อร่อยเว่อๆ' }
   "ข้าวมันไก่ - หนังกรอบมาก"     → { name: 'ข้าวมันไก่', score: null, note: 'หนังกรอบมาก' }
   "ซุปฟัก x2"                     → { name: 'ซุปฟัก', score: null, note: '', qty: 2 } */
export function parseMenu(line) {
  let s = String(line || '')
    .trim()
    .replace(/^[-•*·]\s*/, '');
  if (!s) return null;
  let qty = null;
  const q = s.match(/\s*[x×]\s*(\d{1,2})\s*$/i);
  if (q) {
    qty = +q[1];
    s = s.slice(0, q.index).trim();
  }
  let name = s,
    score = null,
    note = '';
  const m = s.match(/(\d{1,2}(?:\.\d)?)\s*\/\s*(10|5)(?!\d)/);
  if (m && +m[1] <= +m[2]) {
    score = `${m[1]}/${m[2]}`;
    name = s.slice(0, m.index);
    note = s.slice(m.index + m[0].length);
  } else {
    const k = s.search(/\s[-–:]\s|:\s/);
    if (k > 0) {
      name = s.slice(0, k);
      note = s.slice(k).replace(/^\s*[-–:]\s*/, '');
    }
  }
  name = name.replace(/[\s\-–:,(]+$/, '').trim();
  note = note.replace(/^[\s\-–:,)]+/, '').trim();
  if (!name) {
    name = note || s;
    note = '';
  }
  return { name, score, note, qty };
}
export function parseMenus(text) {
  return String(text || '')
    .split('\n')
    .map(parseMenu)
    .filter(Boolean);
}
/* รีวิวที่ไม่ได้ยืนยัน GPS ตอนอยู่ที่ร้าน → ป้าย "รีวิวย้อนหลัง" (นับเฉพาะรีวิวตั้งแต่ v3.6 ที่มีการเช็กตำแหน่งอัตโนมัติ) */
export const BACK_FROM = Date.UTC(2026, 11, 11);
export function isBack(r) {
  return !!r && !r.here && (r.ts || 0) >= BACK_FROM;
}
