import { LBY, LINES } from '../data.js';
import { $, esc, okUrl, online } from '../core.js';
import { baht } from '../rail/dock.js';
import { fm, ppOf } from './form.js';
import { ME, canMod, maskName, nameCache } from '../account.js';
import { isBack, parseMenus } from './menu.js';

export let armed, CATS, CATBY;

export function set_armed(v) {
  return (armed = v);
}

export function piHTML(r) {
  const l = LBY[r.line] || LINES[0],
    st = Math.max(0, Math.min(5, +r.stars || 0)),
    ph = (r.photos || []).filter(okUrl),
    menus = parseMenus(r.menu),
    d = new Date(r.ts || Date.now());
  return `<div class="rcw"><article class="rc"><span class="stp" style="--c:${l.c}">${esc(r.code)}</span>${ph.length ? `<div class="ph">${ph.map((u) => `<img src="${esc(u)}" alt="รูปจาก ${esc(r.shop)}" loading="lazy">`).join('')}</div>` : ''}<h4>${esc(r.shop)}</h4>${r.here ? '<div style="text-align:center"><span class="herebadge">✓ รีวิวจากที่จริง</span></div>' : isBack(r) ? '<div style="text-align:center"><span class="herebadge back">รีวิวย้อนหลัง</span></div>' : ''}<div class="loc">${r.cat ? esc(catOf(r).th) + ' · ' : ''}สถานี${esc(r.st)}${r.exit ? ` · ${esc(r.exit)}` : ''}${r.walk != null ? ` · เดิน ${esc(r.walk)} นาที` : ''}</div>${menus.length ? `<hr><ul class="items">${menus.map((m) => `<li><span class="mi">🍴 ${esc(m.name)}${m.qty ? ` ×${m.qty}` : ''}${m.score ? `<b>${esc(m.score)}</b>` : ''}</span>${m.note ? `<i>${esc(m.note)}</i>` : ''}</li>`).join('')}</ul>` : ''}${r.price != null ? `<hr>${r.pm === 'total' ? `<div class="ln"><span>รวมทั้งบิล · ${esc(r.ppl || 1)} คน</span><span>${esc(baht(r.price))}</span></div>` : ''}<div class="ln tot"><span>ต่อคน</span><span>~${esc(baht(ppOf(r)))}</span></div>` : ''}<hr><div class="stars" aria-label="${st} ดาว">${'★'.repeat(st)}${'☆'.repeat(5 - st)}</div>${r.note ? `<p class="note">“${esc(r.note)}”</p>` : ''}${(r.tags || []).length ? `<div class="tg">${r.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}<div class="foot"><span>${r.by ? `<b class="who" data-uid="${esc(r.by)}">โดย ${esc(maskName(nameCache[r.by]))}</b><br>` : ''}${d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })} ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>${canMod(r) ? `<span class="act"><button data-e="${esc(r.id)}">แก้ไข</button><button data-d="${esc(r.id)}">${armed === r.id ? 'ยืนยันลบ' : 'ลบ'}</button></span>` : online && ME.id ? `<span class="act"><button data-rp="${esc(r.id)}" class="rpbtn">รายงาน</button></span>` : ''}</div></article></div>`;
}
export const FACE = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-7" cy="0" r="2.2" fill="#3b2a20"/><circle cx="7" cy="0" r="2.2" fill="#3b2a20"/><path d="M-4 4q4 4 8 0" stroke="#3b2a20" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-12" cy="5" r="3" fill="#ff8fa3" opacity=".55"/><circle cx="12" cy="5" r="3" fill="#ff8fa3" opacity=".55"/></g>`;
export const SPK = (x, y, s = 1, c = '#fff') =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6Q1-1 6 0Q1 1 0 6Q-1 1-6 0Q-1-1 0-6z" fill="${c}"/>`;
export const catOf = (r) => CATBY[r && r.cat] || CATBY.other;
export const KIND2CAT = {
  cafe: 'cafe',
  coffee: 'cafe',
  bakery: 'dessert',
  pastry: 'dessert',
  ice_cream: 'dessert',
  tea: 'drink',
  bar: 'drink',
  pub: 'drink',
  biergarten: 'drink',
  fast_food: 'west',
  food_court: 'rice',
};
export const CLD =
  '<svg class="cld" viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30V16q16-14 32-3q14-13 32-2q16-13 34-1q16-12 32 0q16-13 32-1q12-7 38 1V30z" fill="var(--bg)"/></svg>';
export function catSvg(c, cls) {
  return `<svg class="${cls}" viewBox="0 0 120 84" aria-hidden="true">${c.svg}</svg>`;
}
export function drawCat() {
  $('fCat').innerHTML = CATS.map(
    (c) =>
      `<button type="button" data-c="${c.id}" aria-pressed="${fm.cat === c.id}" style="--g1:${c.g[0]};--g2:${c.g[1]}">${catSvg(c, '')}${esc(c.th)}</button>`
  ).join('');
}

export function init() {
  /* wall */
  armed = null;
  CATS = [
    {
      id: 'rice',
      th: 'ข้าว · ตามสั่ง',
      g: ['#fff6d6', '#ffe3a3'],
      svg: `<ellipse cx="60" cy="64" rx="42" ry="11" fill="#fff" stroke="#e9d9b4" stroke-width="2"/><path d="M28 62q2-30 32-30t32 30z" fill="#fffdf6" stroke="#eadcbc" stroke-width="2"/><path d="M50 36q6-8 14-3q9-2 10 7q-4 7-14 6q-12 1-10-10z" fill="#fff" stroke="#eee"/><circle cx="62" cy="39" r="5.5" fill="#ffbf2e"/>${FACE(60, 52)}${SPK(98, 26, 1)}${SPK(22, 30, 0.7)}`,
    },
    {
      id: 'noodle',
      th: 'ก๋วยเตี๋ยว · เส้น',
      g: ['#ffe6dc', '#ffc6b0'],
      svg: `<path d="M84 18l-30 30M92 22l-34 28" stroke="#9b6a43" stroke-width="4" stroke-linecap="round"/><path d="M36 44q6-10 12 0t12 0t12 0t12 0" stroke="#ffd36b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M24 46h72q0 28-36 28t-36-28z" fill="#f2794b"/><path d="M24 46h72" stroke="#d9603a" stroke-width="3" stroke-linecap="round"/><path d="M40 56h40" stroke="#fff" stroke-width="3" stroke-dasharray="5 5" opacity=".7"/>${FACE(60, 63)}${SPK(22, 24, 0.8)}`,
    },
    {
      id: 'street',
      th: 'สตรีทฟู้ด · รถเข็น',
      g: ['#fff1c9', '#ffd88a'],
      svg: `<path d="M20 70L100 22" stroke="#c99a62" stroke-width="4" stroke-linecap="round"/><circle cx="42" cy="57" r="11" fill="#b5653a"/><circle cx="62" cy="45" r="13" fill="#c8743f"/><circle cx="83" cy="33" r="11" fill="#b5653a"/><path d="M36 54l6 4M78 30l6 4" stroke="#8e4a26" stroke-width="2" stroke-linecap="round"/>${FACE(62, 46, 0.85)}<path d="M30 30q-4-6 0-12M40 26q-4-6 0-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>`,
    },
    {
      id: 'grill',
      th: 'ปิ้งย่าง · หมูกระทะ',
      g: ['#ffe0d6', '#ffb9a3'],
      svg: `<ellipse cx="60" cy="66" rx="44" ry="10" fill="#7d8a96"/><path d="M26 64q4-34 34-34t34 34z" fill="#9aa7b3"/><path d="M38 52l10-10M54 46l14-6M70 52l10-8" stroke="#ff8a6b" stroke-width="5" stroke-linecap="round"/><path d="M60 26v-8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>${FACE(60, 56, 0.9)}${SPK(98, 24)}`,
    },
    {
      id: 'isan',
      th: 'อีสาน · ส้มตำ',
      g: ['#e9f8dc', '#c6ecaa'],
      svg: `<path d="M30 40q15-10 30-4t30-2q2 6-6 8H34q-6-2-4-2z" fill="#9bd36a"/><path d="M38 34l6 6M54 30l2 8M70 32l-2 8" stroke="#6fb54a" stroke-width="3" stroke-linecap="round"/><path d="M88 22q8 4 4 14" stroke="#e53935" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M28 42h64l-8 30H36z" fill="#b07a4f"/><path d="M28 42h64" stroke="#8d5d39" stroke-width="3" stroke-linecap="round"/>${FACE(60, 56)}`,
    },
    {
      id: 'seafood',
      th: 'ทะเล · ซีฟู้ด',
      g: ['#dff3fc', '#ade0f5'],
      svg: `<path d="M92 50l18-14v28z" fill="#ff8a5c"/><ellipse cx="60" cy="50" rx="36" ry="22" fill="#ffa071"/><path d="M50 30q10-10 22 0" fill="#ff8a5c"/><path d="M44 46q4 6 0 12M54 44q5 8 0 16" stroke="#ffd1bd" stroke-width="3" fill="none" stroke-linecap="round"/>${FACE(72, 48, 0.9)}<circle cx="24" cy="26" r="4" fill="none" stroke="#fff" stroke-width="2"/><circle cx="32" cy="16" r="2.5" fill="none" stroke="#fff" stroke-width="2"/>`,
    },
    {
      id: 'japan',
      th: 'ญี่ปุ่น · เกาหลี',
      g: ['#ffe8f0', '#ffc4d6'],
      svg: `<rect x="28" y="44" width="64" height="28" rx="12" fill="#fff" stroke="#f1dbe2" stroke-width="2"/><path d="M26 46q4-18 34-18t34 18q-2 6-8 6H34q-8 0-8-6z" fill="#ff8f6b"/><path d="M44 32q-2 8 4 18M60 30q-2 10 4 20M76 33q-2 8 4 16" stroke="#ffd2c2" stroke-width="3" fill="none" stroke-linecap="round"/>${FACE(60, 60, 0.9)}${SPK(100, 26)}`,
    },
    {
      id: 'west',
      th: 'ฝรั่ง · ฟาสต์ฟู้ด',
      g: ['#fff0d8', '#ffd59c'],
      svg: `<path d="M30 40q0-20 30-20t30 20z" fill="#f4a340"/><circle cx="48" cy="28" r="1.6" fill="#fff6dc"/><circle cx="62" cy="25" r="1.6" fill="#fff6dc"/><circle cx="74" cy="30" r="1.6" fill="#fff6dc"/><path d="M28 42q4 6 8 0t8 0t8 0t8 0t8 0t8 0t8 0t8 0" stroke="#7cc44e" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="30" y="47" width="60" height="10" rx="5" fill="#7a4a2c"/><path d="M30 60h60q0 12-30 12t-30-12z" fill="#e8963a"/>${FACE(60, 32, 0.75)}`,
    },
    {
      id: 'cafe',
      th: 'คาเฟ่ · กาแฟ',
      g: ['#f6ece0', '#e8d2b8'],
      svg: `<path d="M48 22q-4-6 0-12M60 22q-4-6 0-12" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="34" y="26" width="52" height="10" rx="4" fill="#5b3a29"/><path d="M38 36h44l-5 38H43z" fill="#c0875a"/><rect x="40" y="48" width="40" height="14" fill="#f5e6d3"/><path d="M84 44q12 2 8 14q-3 6-10 5" stroke="#c0875a" stroke-width="5" fill="none"/>${FACE(60, 55, 0.85)}${SPK(98, 24)}`,
    },
    {
      id: 'dessert',
      th: 'ขนม · ของหวาน',
      g: ['#ffe6f2', '#ffc2dd'],
      svg: `<path d="M24 64l40-34 32 20v14z" fill="#ffd6e7"/><path d="M24 64h72v10H24z" fill="#ffb3cf"/><path d="M64 30l32 20v6l-32-20-40 30v-2z" fill="#fff"/><path d="M26 62q6 6 12 0t12 0t12 0t12 0t12 0t10 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="66" cy="26" r="6" fill="#e5304f"/><path d="M66 20q2-6 8-8" stroke="#5a9e3a" stroke-width="2" fill="none"/>${FACE(62, 56, 0.85)}${SPK(22, 30)}`,
    },
    {
      id: 'drink',
      th: 'เครื่องดื่ม · ชานม',
      g: ['#ece8ff', '#cfc6fb'],
      svg: `<path d="M66 8l-6 24" stroke="#ff7aa8" stroke-width="5" stroke-linecap="round"/><rect x="38" y="28" width="44" height="8" rx="4" fill="#fff"/><path d="M40 36h40l-6 38H46z" fill="#d9b48f"/><circle cx="52" cy="66" r="3" fill="#4a2f22"/><circle cx="60" cy="69" r="3" fill="#4a2f22"/><circle cx="68" cy="66" r="3" fill="#4a2f22"/><circle cx="56" cy="61" r="3" fill="#4a2f22"/><circle cx="64" cy="61" r="3" fill="#4a2f22"/>${FACE(60, 48, 0.85)}${SPK(98, 30)}`,
    },
    {
      id: 'other',
      th: 'อื่น ๆ',
      g: ['#e9f1f6', '#c8dbe8'],
      svg: `<ellipse cx="60" cy="56" rx="34" ry="18" fill="#fff" stroke="#d8e3ea" stroke-width="2"/><ellipse cx="60" cy="54" rx="22" ry="10" fill="#f3f7fa"/><path d="M18 30v34M14 30v10q4 4 8 0V30" stroke="#9fb3c2" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M102 64V40" stroke="#9fb3c2" stroke-width="3" stroke-linecap="round"/><ellipse cx="102" cy="34" rx="5" ry="8" fill="#9fb3c2"/>${FACE(60, 54)}`,
    },
  ];
  CATBY = Object.fromEntries(CATS.map((c) => [c.id, c]));
  $('fCat').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    fm.cat = fm.cat === b.dataset.c ? null : b.dataset.c;
    drawCat();
  });
}
