/* เที่ยวประเทศไทย: บันทึกทริป (ต้นทาง/ปลายทาง · ยานพาหนะ · วันไป-กลับ · ที่เที่ยวทีละที่ พร้อมรูป 4 รูป · ค่าใช้จ่าย) */
import { Store } from '@store';
import { $, esc, okUrl } from '../core.js';
import { ME } from '../account.js';
import { hideSheet, open, showSheet } from '../ui/sheets.js';
import { toast } from '../admin.js';
import { shrink } from '../reviews/form.js';
import { gps } from '../area/map.js';
import {
  BKK,
  DURS,
  KIND,
  PBY,
  PROV,
  TR,
  baht,
  costTotal,
  dayCount,
  durTxt,
  newTvId,
  pName,
  pShort,
  todayISO,
  trIcon,
} from './data.js';
import { openTv } from './feed.js';
import { loadCounts } from './map.js';
import { go, hubDirty, signInHere } from '../hub.js';
import { openTravelClip } from './clip.js';
import { readExif } from './exif.js';
import { allDone, evalMissions, getActive, isAuto, setActive } from './mission.js';
import { drawActive } from './misui.js';
import { canGeo, reverseName, searchPlaces } from './geo.js';

const DRAFT = 'taotoy.tvdraft';
export const ED = { t: null, open: 0, up: 0, busy: false };
const blankStop = (day = 1) => ({
  title: '',
  kind: 'see',
  day,
  note: '',
  cost: '',
  dur: '',
  photos: [],
  lat: null,
  lng: null,
});

function saveDraftLocal() {
  if (!ED.t || ED.t._saved) return;
  try {
    localStorage.setItem(DRAFT, JSON.stringify(ED.t));
  } catch (e) {}
}

export function openEditor(src = {}) {
  if (Store.canSignIn && !ME.id) {
    $('edTitle').textContent = 'บันทึกทริป';
    $('edForm').hidden = true;
    let g = $('edLogin');
    if (!g) {
      $('edForm').insertAdjacentHTML(
        'beforebegin',
        '<div id="edLogin" class="pvempty"><p>เข้าสู่ระบบก่อน เพื่อบันทึกทริปและอัปโหลดรูป</p><button type="button" class="gbtn" id="edSignIn">เข้าสู่ระบบด้วย Google</button></div>'
      );
      g = $('edLogin');
    }
    g.hidden = false;
    $('edSignIn').onclick = () => signInHere($('edSignIn'));
    showSheet('shTvEd');
    return;
  }
  if ($('edLogin')) $('edLogin').hidden = true;
  $('edForm').hidden = false;
  let t;
  if (src.id) {
    t = JSON.parse(JSON.stringify(src));
    t._misFixed = (t.missions || []).length > 0;
  } else {
    let d = null;
    try {
      d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
    } catch (e) {}
    // มีร่างค้างไว้ (ยังไม่ได้บันทึก) และไม่ได้มาจาก "ใช้เป็นแผน" → ใช้ร่างเดิมต่อ
    if (
      d &&
      !src.plan &&
      (!src.to || d.to === src.to) &&
      (d.stops || []).some((p) => p.title || (p.photos || []).length)
    )
      t = d;
    else
      t = {
        id: null,
        from: src.from || BKK,
        to: src.to || null,
        tr: src.tr || 'plane',
        d0: todayISO(-2),
        d1: todayISO(0),
        title: src.title || '',
        stops: src.stops && src.stops.length ? src.stops.map((p) => ({ ...blankStop(), ...p })) : [blankStop()],
        costTr: '',
        costStay: '',
        status: 'public',
        _dAuto: true,
      };
  }
  ED.t = t;
  ED.open = 0;
  $('edTitle').textContent = t.id ? 'แก้ไขทริป' : 'บันทึกทริป';
  $('edErr').textContent = '';
  $('edSaved').textContent = '';
  const opts = (sel) =>
    `<option value="">เลือกจังหวัด</option>` +
    PROV.map((p) => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(pShort(p.id))}</option>`).join('');
  $('edFrom').innerHTML = opts(t.from);
  $('edTo').innerHTML = opts(t.to);
  $('edD0').value = t.d0;
  $('edD1').value = t.d1;
  $('edTitleIn').value = t.title;
  $('edCostTr').value = t.costTr ?? '';
  $('edCostStay').value = t.costStay ?? '';
  drawTr();
  drawDur();
  drawStops();
  drawTot();
  $('edDraft').hidden = !!t.id && t.status !== 'draft';
  showSheet('shTvEd');
}

function drawTr() {
  $('edTr').innerHTML = Object.entries(TR)
    .map(
      ([k, v]) =>
        `<button type="button" role="radio" data-tr="${k}" aria-checked="${ED.t.tr === k}">${trIcon(k)}<span>${v.t}</span></button>`
    )
    .join('');
}
function drawDur() {
  const ok = ED.t.d0 && ED.t.d1 && ED.t.d1 >= ED.t.d0;
  $('edDur').textContent = ok ? '= ' + durTxt(ED.t) : 'วันกลับต้องไม่ก่อนวันไป';
  $('edDur').classList.toggle('bad', !ok);
}
function drawTot() {
  $('edTot').textContent = baht(costTotal(ED.t));
  drawMis();
}
/* ภารกิจจากเต๋า: ติดมากับทริปเมื่อปลายทางตรงกับภารกิจที่รับไว้ (หรือทริปที่มีภารกิจอยู่แล้ว) */
function drawMis() {
  const t = ED.t,
    el = $('edMis');
  if (!t._misFixed) {
    const a = getActive();
    if (a && a.prov === t.to) {
      if (t._misProv !== a.prov) {
        t.missions = a.items.map((m) => ({ ...m, done: false }));
        t._misProv = a.prov;
      }
    } else {
      t.missions = [];
      t._misProv = null;
    }
  }
  const ms = evalMissions(t.missions, t);
  el.hidden = !ms.length;
  if (!ms.length) return;
  const n = ms.filter((m) => m.done).length;
  el.innerHTML =
    `<div class="edmh"><b>ภารกิจจากเต๋า</b><span>${n}/${ms.length}</span></div>` +
    ms
      .map((m, k) =>
        isAuto(m)
          ? `<div class="edmi auto${m.done ? ' ok' : ''}"><span class="mck">${m.done ? '✓' : ''}</span><span>${esc(m.t)}<small>${m.done ? 'ผ่านแล้ว (แอปเช็กจากทริปนี้)' : 'แอปเช็กให้จากทริปนี้'}</small></span></div>`
          : `<label class="edmi${m.done ? ' ok' : ''}"><input type="checkbox" data-mi="${k}"${m.done ? ' checked' : ''}><span>${esc(m.t)}</span></label>`
      )
      .join('');
}
function stopHtml(p, i, n) {
  const days = Math.min(60, dayCount(ED.t.d0, ED.t.d1).days),
    op = ED.open === i;
  const ph = (p.photos || [])
    .map(
      (u, j) =>
        `<span class="edth">${okUrl(u) ? `<img src="${esc(u)}" alt="">` : '<i>กำลังอัป...</i>'}<button type="button" data-act="rmph" data-j="${j}" aria-label="ลบรูป">×</button></span>`
    )
    .join('');
  const add =
    (p.photos || []).length < 4
      ? `<label class="edth add" aria-label="เพิ่มรูป"><input type="file" accept="image/*" multiple data-k="file" hidden><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></label>`
      : '';
  if (!op)
    return `<div class="eds closed" data-i="${i}"><button type="button" class="edsh" data-act="open"><span class="n">${i + 1}</span><span class="edst"><b>${esc(p.title || 'ยังไม่ได้ตั้งชื่อ')}</b><small>วันที่ ${+p.day || 1} · ${KIND[p.kind] || KIND.see} · ${(p.photos || []).length} รูป${p.cost ? ' · ' + baht(p.cost) : ''}</small></span><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button></div>`;
  return `<div class="eds" data-i="${i}">
    <div class="edsh2"><span class="n">${i + 1}</span><input type="text" data-k="title" maxlength="80" value="${esc(p.title)}" placeholder="${canGeo() ? 'พิมพ์ชื่อที่เที่ยว / ร้าน แล้วเลือกจากรายการ' : 'ชื่อที่เที่ยว / ร้าน / ที่พัก'}" aria-label="ชื่อที่ ${i + 1}" autocomplete="off">
      ${i > 0 ? `<button type="button" class="ic" data-act="up" aria-label="เลื่อนขึ้น"><svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>` : ''}
      ${n > 1 ? `<button type="button" class="ic" data-act="del" aria-label="ลบที่นี้"><svg class="i" viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button>` : ''}</div>
    <div class="edsug" data-sug role="listbox" aria-label="สถานที่ที่ตรงกับชื่อ" hidden></div>
    <div class="edkind" role="radiogroup" aria-label="ประเภท">${Object.entries(KIND)
      .map(
        ([k, v]) =>
          `<button type="button" role="radio" data-act="kind" data-kind="${k}" aria-checked="${(p.kind || 'see') === k}">${v}</button>`
      )
      .join('')}</div>
    <div class="edph">${ph}${add}<span class="small">${(p.photos || []).length} / 4 รูป</span></div>
    <textarea data-k="note" rows="2" maxlength="500" placeholder="เล่าสั้น ๆ: ไปช่วงไหน คนเยอะมั้ย มีอะไรต้องรู้">${esc(p.note || '')}</textarea>
    <div class="ed3"><label>วันที่<select data-k="day">${Array.from({ length: days }, (_, k) => `<option value="${k + 1}"${(+p.day || 1) === k + 1 ? ' selected' : ''}>${k + 1}</option>`).join('')}</select></label>
      <label>อยู่ประมาณ<select data-k="dur">${DURS.map((d) => `<option value="${d}"${(p.dur || '') === d ? ' selected' : ''}>${d || '–'}</option>`).join('')}</select></label>
      <label>ค่าใช้จ่าย/คน<input type="number" min="0" inputmode="numeric" data-k="cost" value="${p.cost ?? ''}" placeholder="0"></label></div>
    <div class="edloc">${p.lat != null ? `<span class="small edpin">${{ photo: 'ปักตำแหน่งจากรูปแล้ว', search: 'ปักตำแหน่งจากการค้นหาแล้ว' }[p.geo] || 'ปักตำแหน่งแล้ว'} (${(+p.lat).toFixed(4)}, ${(+p.lng).toFixed(4)})</span><button type="button" data-act="nogps">เอาตำแหน่งออก</button>` : `<button type="button" data-act="gps"><svg class="i" viewBox="0 0 24 24"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>ปักตำแหน่งตรงที่ยืนอยู่ (ไม่บังคับ)</button>`}</div>
  </div>`;
}
function drawStops() {
  const st = ED.t.stops;
  $('edStops').innerHTML = st.map((p, i) => stopHtml(p, i, st.length)).join('');
  $('edAdd').hidden = st.length >= 30;
  drawMis();
}

async function addPhotos(i, files) {
  const p = ED.t.stops[i];
  const room = 4 - (p.photos || []).length;
  let auto = false;
  for (const f of [...files].slice(0, room)) {
    const ex = await readExif(f);
    if (applyExif(p, ex)) auto = true;
    const slot = p.photos.length;
    p.photos.push('');
    ED.up++;
    drawStops();
    try {
      const { blob } = await shrink(f, 1600, 0.82);
      const url = await Store.uploadPhoto(blob);
      if (!url) throw new Error('upload');
      p.photos[slot] = url;
    } catch (e) {
      p.photos.splice(slot, 1);
      toast('อัปโหลดรูปไม่สำเร็จ ลองใหม่');
    }
    ED.up--;
    if (ED.t && ED.t.stops[i] === p) drawStops();
    saveDraftLocal();
  }
  if (auto) toast('ใส่วันที่/ตำแหน่งจากรูปให้แล้ว แก้ได้ถ้าไม่ตรง');
  // ยังไม่มีชื่อ แต่รูปมีพิกัด → เดาชื่อสถานที่ให้
  if (p.lat != null && !p.title.trim() && p.geo === 'photo') {
    const nm = await reverseName(p.lat, p.lng);
    if (nm && !p.title.trim() && ED.t && ED.t.stops.includes(p)) {
      p.title = nm;
      drawStops();
      saveDraftLocal();
    }
  }
}

/* ใช้ข้อมูลในรูป: พิกัด → ปักหมุดที่นี้ (ถ้ายังไม่ได้ปัก) · วันที่ถ่าย → วันที่ของทริป/ลำดับวัน */
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
export function applyExif(p, ex) {
  const t = ED.t;
  let used = false;
  if (ex.lat != null && p.lat == null && ex.lat > 4 && ex.lat < 22 && ex.lng > 96 && ex.lng < 107) {
    p.lat = ex.lat;
    p.lng = ex.lng;
    p.geo = 'photo';
    used = true;
  }
  if (ex.date) {
    if (t._dAuto) {
      // วันไป-กลับยังเป็นค่าเริ่มต้น: ให้รูปเป็นตัวกำหนด
      if (!t._dFromPhoto) {
        t.d0 = t.d1 = ex.date;
        t._dFromPhoto = true;
      } else {
        if (ex.date < t.d0) {
          const sh = dayDiff(ex.date, t.d0);
          t.stops.forEach((q) => (q.day = (+q.day || 1) + sh));
          t.d0 = ex.date;
        }
        if (ex.date > t.d1) t.d1 = ex.date;
      }
      if (dayDiff(t.d0, t.d1) > 60) t.d1 = t.d0;
      $('edD0').value = t.d0;
      $('edD1').value = t.d1;
      drawDur();
    }
    if (!p._dayManual && ex.date >= t.d0 && ex.date <= t.d1) {
      p.day = dayDiff(t.d0, ex.date) + 1;
      used = true;
    }
  }
  return used;
}

/* ---------- ค้นหาสถานที่ตอนพิมพ์ชื่อ ---------- */
let sugT = 0,
  sugAbort = null;
function sugFor(box, i) {
  clearTimeout(sugT);
  const p = ED.t.stops[i],
    el = box.querySelector('[data-sug]');
  const q = p.title.trim();
  if (!canGeo() || q.length < 2 || p._picked === q) {
    el.hidden = true;
    return;
  }
  sugT = setTimeout(async () => {
    if (sugAbort) sugAbort.abort();
    sugAbort = new AbortController();
    const to = PBY[ED.t.to];
    let list = [];
    try {
      list = await searchPlaces(q, to ? [to.lat, to.lng] : null, sugAbort.signal);
    } catch (e) {
      return;
    }
    if (!ED.t || ED.t.stops[i] !== p || p.title.trim() !== q) return;
    box._sug = list;
    el.innerHTML = list.length
      ? list
          .map(
            (x, k) =>
              `<button type="button" role="option" data-act="sug" data-k2="${k}"><b>${esc(x.name)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>`
          )
          .join('') + '<span class="small">© MapTiler</span>'
      : '';
    el.hidden = !list.length;
  }, 350);
}

function check(post) {
  const t = ED.t;
  if (!t.to || !PBY[t.to]) return 'เลือกจังหวัดที่ไปก่อน';
  if (!t.from || !PBY[t.from]) return 'เลือกจังหวัดที่ออกเดินทาง';
  if (!t.d0 || !t.d1 || t.d1 < t.d0) return 'ใส่วันไป-กลับให้ถูกต้อง';
  if (dayCount(t.d0, t.d1).days > 61) return 'ทริปยาวได้ไม่เกิน 60 วัน';
  if (!post) return '';
  if (!t.title.trim()) return 'ตั้งชื่อทริปก่อน';
  if (!t.stops.some((p) => p.title.trim())) return 'ใส่ที่เที่ยวอย่างน้อย 1 ที่';
  return '';
}

async function save(post) {
  if (ED.busy) return;
  if (ED.up) {
    $('edErr').textContent = 'รอรูปอัปโหลดเสร็จก่อน';
    return;
  }
  const t = ED.t;
  if (!post && !t.title.trim() && t.to) t.title = 'ทริป' + pName(t.to);
  const err = check(post);
  $('edErr').textContent = err;
  if (err) return;
  ED.busy = true;
  $('edPost').disabled = $('edDraft').disabled = true;
  const out = {
    ...t,
    missions: evalMissions(t.missions, t),
    id: t.id || newTvId(),
    title: t.title.trim(),
    status: post ? 'public' : 'draft',
    stops: t.stops
      .filter((p) => p.title.trim() || (p.photos || []).length)
      .map((p) => ({ ...p, title: p.title.trim() || 'ไม่มีชื่อ', photos: (p.photos || []).filter(okUrl) })),
  };
  try {
    await Store.saveTravel(out);
  } catch (e) {
    ED.busy = false;
    $('edPost').disabled = $('edDraft').disabled = false;
    $('edErr').textContent = 'บันทึกไม่สำเร็จ เช็กอินเทอร์เน็ตแล้วลองใหม่';
    return;
  }
  ED.busy = false;
  $('edPost').disabled = $('edDraft').disabled = false;
  ED.t._saved = true;
  try {
    localStorage.removeItem(DRAFT);
  } catch (e) {}
  hideSheet('shTvEd');
  loadCounts();
  hubDirty();
  out.by = out.by || ME.id;
  out.ts = out.ts || Date.now();
  const act = getActive();
  if (post && act && act.prov === out.to && (out.missions || []).length) {
    setActive(null);
    drawActive();
  }
  if (post) {
    toast(allDone(out.missions) ? 'ภารกิจจากเต๋าสำเร็จ! ได้ตราทองในพาสปอร์ต' : 'โพสต์ทริปแล้ว กำลังเตรียมคลิปทริป');
    go('#tv/' + out.id);
    await openTv(out);
    openTravelClip(out);
  } else toast('บันทึกร่างแล้ว ดูได้ที่ "ทริปของฉัน"');
}

export function init() {
  $('edTr').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    if (!b) return;
    ED.t.tr = b.dataset.tr;
    drawTr();
    drawMis();
    saveDraftLocal();
  });
  const top = (id, k, after) =>
    $(id).addEventListener('input', () => {
      ED.t[k] = $(id).value;
      after && after();
      saveDraftLocal();
    });
  top('edFrom', 'from');
  top('edTo', 'to', drawMis);
  $('edMis').addEventListener('change', (e) => {
    const c = e.target.closest('[data-mi]');
    if (!c) return;
    ED.t.missions[+c.dataset.mi].done = c.checked;
    drawMis();
    saveDraftLocal();
  });
  top('edTitleIn', 'title');
  top('edD0', 'd0', () => {
    ED.t._dAuto = false;
    if (ED.t.d1 < ED.t.d0) $('edD1').value = ED.t.d1 = ED.t.d0;
    drawDur();
    drawStops();
  });
  top('edD1', 'd1', () => {
    ED.t._dAuto = false;
    drawDur();
    drawStops();
  });
  top('edCostTr', 'costTr', drawTot);
  top('edCostStay', 'costStay', drawTot);
  const S = $('edStops');
  S.addEventListener('input', (e) => {
    const el = e.target.closest('[data-k]'),
      box = e.target.closest('.eds');
    if (!el || !box || el.dataset.k === 'file') return;
    const p = ED.t.stops[+box.dataset.i];
    p[el.dataset.k] = el.dataset.k === 'day' ? +el.value : el.value;
    if (el.dataset.k === 'day') p._dayManual = true;
    if (el.dataset.k === 'cost') drawTot();
    if (el.dataset.k === 'title') sugFor(box, +box.dataset.i);
    drawMis();
    saveDraftLocal();
  });
  S.addEventListener('focusout', (e) => {
    const box = e.target.closest('.eds');
    if (!box || (e.relatedTarget && box.contains(e.relatedTarget) && e.relatedTarget.closest('[data-sug]'))) return;
    setTimeout(() => {
      const el = box.querySelector('[data-sug]');
      if (el && !el.contains(document.activeElement)) el.hidden = true;
    }, 150);
  });
  S.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.k === 'file' && el.files && el.files.length) {
      addPhotos(+el.closest('.eds').dataset.i, el.files);
      el.value = '';
    }
  });
  S.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'),
      box = e.target.closest('.eds');
    if (!b || !box) return;
    const i = +box.dataset.i,
      st = ED.t.stops,
      p = st[i];
    const a = b.dataset.act;
    if (a === 'sug') {
      const x = (box._sug || [])[+b.dataset.k2];
      if (!x) return;
      p.title = x.name;
      p._picked = x.name;
      p.lat = x.lat;
      p.lng = x.lng;
      p.geo = 'search';
    } else if (a === 'open') ED.open = i;
    else if (a === 'kind') p.kind = b.dataset.kind;
    else if (a === 'rmph') p.photos.splice(+b.dataset.j, 1);
    else if (a === 'up' && i > 0) {
      [st[i - 1], st[i]] = [st[i], st[i - 1]];
      ED.open = i - 1;
    } else if (a === 'del') {
      if ((p.title || p.photos.length) && !confirm('ลบที่นี้ออกจากทริป?')) return;
      st.splice(i, 1);
      ED.open = Math.max(0, Math.min(ED.open, st.length - 1));
      drawTot();
    } else if (a === 'nogps') {
      p.lat = p.lng = null;
      p.geo = null;
    } else if (a === 'gps') {
      b.disabled = true;
      b.textContent = 'กำลังหาตำแหน่ง...';
      try {
        const g = await gps();
        p.lat = g[0];
        p.lng = g[1];
        p.geo = 'gps';
      } catch (err) {
        toast('หาตำแหน่งไม่ได้ เปิด GPS แล้วลองใหม่');
      }
    } else return;
    drawStops();
    saveDraftLocal();
  });
  $('edAdd').addEventListener('click', () => {
    const st = ED.t.stops;
    st.push(blankStop(st.length ? +st[st.length - 1].day || 1 : 1));
    ED.open = st.length - 1;
    drawStops();
    const el = $('edStops').lastElementChild;
    el && el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const inp = el && el.querySelector('[data-k=title]');
    inp && inp.focus({ preventScroll: true });
  });
  $('edForm').addEventListener('submit', (e) => {
    e.preventDefault();
    save(true);
  });
  $('edDraft').addEventListener('click', () => save(false));
  void open;
}
