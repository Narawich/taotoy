/* พาสปอร์ตประเทศไทย (เห็นเฉพาะเจ้าของ): แผนที่ 77 จังหวัด ระบายสีจังหวัดที่ไปแล้ว
   ไปแล้ว = มีทริปของตัวเองที่จังหวัดนั้น (รวมร่าง) · ตราทอง = มีทริปที่ทำภารกิจจากเต๋าครบ */
import { Store } from '@store';
import { $, esc } from '../core.js';
import { ME } from '../account.js';
import { showSheet } from '../ui/sheets.js';
import { PBY, PROV, REG, durTxt, monthTxt } from './data.js';
import { allDone } from './mission.js';
import { loadGeo } from './map.js';
import { go, signInHere } from '../hub.js';

const K = 40,
  CX = Math.cos((13.5 * Math.PI) / 180);
const px = (lng, lat) => [((lng - 97.3) * K * CX).toFixed(1), ((20.6 - lat) * K).toFixed(1)];
const ringD = (r) => 'M' + r.map(([x, y]) => px(x, y).join(' ')).join('L') + 'Z';

let VIS = new Map();

export function visitMap(list) {
  const m = new Map();
  for (const t of list) {
    const e = m.get(t.to) || { n: 0, gold: false, trips: [] };
    e.n++;
    e.trips.push(t);
    if (allDone(t.missions)) e.gold = true;
    m.set(t.to, e);
  }
  return m;
}

function drawSel(id) {
  const p = PBY[id],
    v = VIS.get(id);
  if (!p) return;
  $('tpMap')
    .querySelectorAll('path.sel')
    .forEach((e) => e.classList.remove('sel'));
  const el = $('tpMap').querySelector(`path[data-pv="${id}"]`);
  if (el) el.classList.add('sel');
  $('tpSel').innerHTML = v
    ? `<b>${esc(p.th)}</b> · ไปแล้ว ${v.n} ทริป${v.gold ? ' · <span class="tpgold">ตราทอง</span>' : ''}` +
      v.trips
        .map(
          (t) =>
            `<button type="button" class="tptr" data-tv="${esc(t.id)}"><span>${esc(t.title)}</span><small>${esc(durTxt(t))} · ${esc(monthTxt(t.d0))}${t.status === 'draft' ? ' · ร่าง' : ''}</small></button>`
        )
        .join('')
    : `<b>${esc(p.th)}</b> · ยังไม่เคยบันทึกทริปที่นี่`;
}

export async function openPassport() {
  showSheet('shTpass');
  $('tpSel').innerHTML = '';
  if (Store.canSignIn && !ME.id) {
    $('tpKpi').innerHTML = '';
    $('tpMap').innerHTML =
      '<div class="pvempty"><p>เข้าสู่ระบบก่อน แล้วจังหวัดที่ไปจะถูกระบายสีให้</p><button type="button" class="gbtn" id="tpIn">เข้าสู่ระบบด้วย Google</button></div>';
    $('tpReg').innerHTML = '';
    $('tpIn').onclick = () => signInHere($('tpIn'));
    return;
  }
  $('tpMap').innerHTML = '<div class="pvempty">กำลังโหลดพาสปอร์ต...</div>';
  let list = [],
    geo = null;
  try {
    [list, geo] = await Promise.all([Store.myTravels(), loadGeo()]);
  } catch (e) {
    if (!geo)
      try {
        geo = await loadGeo();
      } catch (er) {}
  }
  VIS = visitMap(list || []);
  const n = VIS.size,
    g = [...VIS.values()].filter((v) => v.gold).length;
  $('tpKpi').innerHTML =
    `<div><b>${n}<small>/77</small></b><span>จังหวัดที่ไปแล้ว</span></div><div><b>${g}</b><span>ตราทอง (ภารกิจครบ)</span></div><div><b>${(list || []).length}</b><span>ทริปทั้งหมด</span></div>`;
  $('tpMap').innerHTML = geo
    ? `<svg viewBox="-4 -4 336 612" role="img" aria-label="แผนที่จังหวัดที่ไปแล้ว ${n} จาก 77 จังหวัด">${geo.features
        .map((f) => {
          const id = f.properties.id,
            v = VIS.get(id),
            g2 = f.geometry,
            polys = g2.type === 'Polygon' ? [g2.coordinates] : g2.coordinates;
          return `<path data-pv="${id}" class="${v ? (v.gold ? 'g' : 'v') : ''}" d="${polys.map((p) => p.map(ringD).join('')).join('')}"><title>${esc(PBY[id] ? PBY[id].th : '')}</title></path>`;
        })
        .join('')}</svg>`
    : '<div class="pvempty">โหลดแผนที่ไม่ได้</div>';
  $('tpReg').innerHTML = Object.entries(REG)
    .map(([k, name]) => {
      const all = PROV.filter((p) => p.rg === k),
        got = all.filter((p) => VIS.has(p.id)).length;
      return `<div class="tpr"><span>${name}</span><i><b style="width:${(got / all.length) * 100}%"></b></i><span>${got}/${all.length}</span></div>`;
    })
    .join('');
}
export const visitedCount = (list) => visitMap(list).size;

export function init() {
  $('tpMap').addEventListener('click', (e) => {
    const p = e.target.closest('path[data-pv]');
    if (p) drawSel(p.dataset.pv);
  });
  $('tpSel').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tv]');
    if (b) go('#tv/' + b.dataset.tv);
  });
  $('thPass').addEventListener('click', openPassport);
  $('hubPass').addEventListener('click', openPassport);
}
