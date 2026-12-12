/* เที่ยวประเทศไทย: แผนที่ทั้งประเทศ (MapTiler) + หมุดจำนวนทริปต่อจังหวัด */
import { Store } from '@store';
import { $, S, beep, esc } from '../core.js';
import { loadLeaflet } from '../area/map.js';
import { MAPTILER_KEY } from '../clip/map.js';
import { hideSheet, open } from '../ui/sheets.js';
import { BKK, PBY, PROV, REG, pShort } from './data.js';
import { openMine, openProv, openTv } from './feed.js';
import { openEditor } from './editor.js';
import { go } from '../hub.js';
import { offerMissions, setReroll } from './misui.js';

export const TH = { map: null, LF: null, lay: null, hi: null, counts: {}, sel: null, geo: null, ready: false };

export async function loadCounts() {
  try {
    TH.counts = (Store.travelCounts && (await Store.travelCounts())) || {};
  } catch (e) {
    TH.counts = TH.counts || {};
  }
  drawPins();
  if (TH.sel) drawSel();
}

function msg(t) {
  const m = $('thMsg');
  m.hidden = !t;
  m.innerHTML = t || '';
}

let initP = null;
export function thaiShown() {
  // กันเรียกซ้อน (hashchange + popstate มาพร้อมกัน) ไม่ให้สร้างแผนที่สองรอบ
  if (!initP) initP = initMap().finally(() => (initP = null));
  return initP;
}
async function initMap() {
  if (!TH.map) {
    msg('กำลังโหลดแผนที่...');
    try {
      TH.LF = await loadLeaflet();
    } catch (e) {
      msg('โหลดแผนที่ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองใหม่ <button type="button" id="thRetry">ลองใหม่</button>');
      $('thRetry').onclick = () => thaiShown();
      return;
    }
    msg('');
    const LF = TH.LF;
    TH.map = LF.map('thMap', { zoomControl: false, attributionControl: true, minZoom: 5, maxZoom: 18 }).fitBounds(
      [
        [5.6, 97.4],
        [20.4, 105.6],
      ],
      { paddingTopLeft: [0, 60], paddingBottomRight: [0, 280] }
    );
    (MAPTILER_KEY
      ? LF.tileLayer(`https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}{r}.png?key=${MAPTILER_KEY}`, {
          maxZoom: 19,
          crossOrigin: true,
          attribution:
            '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap</a> · geoBoundaries',
        })
      : LF.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          crossOrigin: true,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · geoBoundaries',
        })
    ).addTo(TH.map);
    TH.lay = LF.layerGroup().addTo(TH.map);
    // แตะตรงไหนบนแผนที่ก็ได้ → เลือกจังหวัดที่จุดนั้นอยู่
    TH.map.on('click', async (e) => {
      const id = await provAt(e.latlng.lat, e.latlng.lng);
      if (id) select(id);
    });
    const zc = () => $('thai').classList.toggle('zlo', TH.map.getZoom() < 7.5);
    TH.map.on('zoomend', zc);
    zc();
    TH.ready = true;
    // ให้ลิขสิทธิ์แผนที่ลอยอยู่เหนือแผ่นด้านล่างเสมอ
    new ResizeObserver(() => $('thai').style.setProperty('--thsh', $('thSheet').offsetHeight + 'px')).observe(
      $('thSheet')
    );
  }
  setTimeout(() => TH.map && TH.map.invalidateSize(), 60);
  loadCounts();
}

function drawPins() {
  if (!TH.lay) return;
  const LF = TH.LF;
  TH.lay.clearLayers();
  for (const p of PROV) {
    const n = TH.counts[p.id] || 0,
      sel = TH.sel === p.id;
    const html = n
      ? `<button type="button" class="thpin${sel ? ' sel' : ''}" data-pv="${p.id}" aria-label="${esc(p.th)} ${n} ทริป"><b>${n}</b><span>${esc(pShort(p.id))}</span></button>`
      : `<button type="button" class="thdot${sel ? ' sel' : ''}" data-pv="${p.id}" aria-label="${esc(p.th)}"><i></i><span>${esc(pShort(p.id))}</span></button>`;
    const m = LF.marker([p.lat, p.lng], {
      icon: LF.divIcon({ className: 'thmk', html, iconSize: [0, 0] }),
      keyboard: false,
      zIndexOffset: sel ? 1000 : n ? 500 : 0,
    });
    m.on('click', () => select(p.id));
    m.addTo(TH.lay);
  }
}

async function loadGeo() {
  if (!TH.geo) TH.geo = await (await fetch('data/th-provinces.geojson')).json();
  return TH.geo;
}
function inRing(r, x, y) {
  let ins = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i],
      [xj, yj] = r[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export async function provAt(lat, lng) {
  try {
    await loadGeo();
  } catch (e) {
    return null;
  }
  for (const f of TH.geo.features) {
    const g = f.geometry,
      polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    if (polys.some((p) => inRing(p[0], lng, lat) && !p.slice(1).some((h) => inRing(h, lng, lat))))
      return f.properties.id;
  }
  return null;
}
export { loadGeo };
async function outline(id) {
  if (!TH.map) return;
  if (TH.hi) {
    TH.map.removeLayer(TH.hi);
    TH.hi = null;
  }
  try {
    await loadGeo();
  } catch (e) {
    return;
  }
  const f = TH.geo.features.find((x) => x.properties.id === id);
  if (!f || TH.sel !== id) return;
  TH.hi = TH.LF.geoJSON(f, {
    style: { color: '#0B5559', weight: 2, fillColor: '#0B5559', fillOpacity: 0.08, dashArray: '6 4' },
    interactive: false,
  }).addTo(TH.map);
}

function drawSel() {
  const p = PBY[TH.sel];
  if (!p) return;
  const n = TH.counts[p.id] || 0;
  $('thSel').innerHTML =
    `<button type="button" class="thcard" id="thOpen"><span class="thci"><svg class="i" viewBox="0 0 24 24"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg></span><span class="thct"><b>${esc(p.th)}</b><small>${esc(REG[p.rg] || '')} · ${n ? `${n} ทริป` : 'ยังไม่มีใครบันทึกทริป เป็นคนแรกเลย'}</small></span><span class="thgo">${n ? 'ดูทริป' : 'เปิด'}</span></button>`;
  $('thOpen').onclick = () => openProv(p.id);
}

export function select(id, fly) {
  if (!PBY[id]) return;
  TH.sel = id;
  drawPins();
  drawSel();
  outline(id);
  if (fly && TH.map) {
    const p = PBY[id];
    TH.map.flyTo([p.lat - 0.6, p.lng], Math.max(TH.map.getZoom(), 7), { duration: 0.8 });
  }
}

/* ทอยเต๋าสุ่มจังหวัด: หน้าลูกเต๋าเป็นชื่อจังหวัด หมุนเร็วแล้วค่อย ๆ ช้าลงจนหยุด แล้วพาไปจังหวัดนั้น */
let rolling = false;
const faceTx = (id) => {
  const n = pShort(id);
  return n.length > 9 ? n.replace(/^(.{5,8}?)(ธานี|บุรี|ราช|นคร|ศรี|สาคร|สงคราม|ปราการ)/, '$1<br>$2') : n;
};
export function pickProv(scope, avoid) {
  const pool = PROV.filter((p) => (!scope || p.rg === scope) && p.id !== avoid);
  return (pool.length ? pool : PROV)[Math.floor(Math.random() * (pool.length || PROV.length))].id;
}
async function roll() {
  if (rolling) return;
  rolling = true;
  const b = $('thRand'),
    die = $('thDie'),
    scope = $('thScope').value;
  b.disabled = true;
  die.classList.remove('land');
  die.classList.add('roll');
  $('thRollLbl').textContent = 'กำลังทอย...';
  $('thRes').textContent = scope ? `สุ่มใน${REG[scope]}` : 'สุ่มจากทั้งประเทศ';
  const id = pickProv(scope, TH.sel);
  // หน้าลูกเต๋าวิ่งผ่านชื่อจังหวัดอื่น ๆ ก่อน (เร็ว → ช้า)
  const N = 14;
  for (let k = 0; k < N; k++) {
    const show = k === N - 1 ? id : pickProv(scope, id);
    $('thDieTx').innerHTML = faceTx(show);
    if (S.snd) beep(420 + k * 30, 0.03, 0.05);
    await new Promise((r) => setTimeout(r, 45 + k * k * 1.6));
  }
  die.classList.remove('roll');
  die.classList.add('land');
  if (S.snd) beep(880, 0.12, 0.08);
  const p = PBY[id];
  $('thRollLbl').textContent = 'ทอยอีกครั้ง';
  $('thRes').innerHTML = `ได้ <em>${esc(p.th)}</em> · ${esc(REG[p.rg] || '')}`;
  b.disabled = false;
  rolling = false;
  select(id, true);
  setTimeout(() => offerMissions(id), 650);
}

export function openTvById(id) {
  openTv(id);
}
export function closeTv(quiet) {
  if (open.includes('shTv')) hideSheet('shTv');
  void quiet;
}

export function init() {
  $('thProvList').innerHTML = PROV.map((p) => `<option value="${esc(p.th)}"></option>`).join('');
  $('thBack').addEventListener('click', () => go(''));
  $('thRand').addEventListener('click', roll);
  setReroll(roll);
  $('thNew').addEventListener('click', () => openEditor({ to: TH.sel }));
  $('thMine').addEventListener('click', () => openMine());
  const q = $('thQ');
  const find = () => {
    const v = q.value.trim().replace(/^จ\.|^จังหวัด/, '');
    if (!v) return;
    const p =
      PROV.find((x) => x.th === v) ||
      PROV.find((x) => x.th.startsWith(v) || x.en.toLowerCase().startsWith(v.toLowerCase())) ||
      PROV.find((x) => x.th.includes(v));
    if (p) {
      select(p.id, true);
      q.blur();
    }
  };
  q.addEventListener('change', find);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      find();
    }
  });
}
