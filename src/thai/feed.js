/* เที่ยวประเทศไทย: ฟีดทริปของจังหวัด · ทริปของฉัน · หน้าอ่านทริป */
import { Store } from '@store';
import { $, esc, okUrl } from '../core.js';
import { ME, maskName, nameCache, resolveNames } from '../account.js';
import { hideSheet, open, showSheet } from '../ui/sheets.js';
import { toast } from '../admin.js';
import {
  KIND,
  PBY,
  REG,
  TR,
  baht,
  costParts,
  costTotal,
  dayCount,
  durTxt,
  monthTxt,
  pName,
  pShort,
  photosOf,
  trIcon,
} from './data.js';
import { openEditor } from './editor.js';
import { openTravelClip } from './clip.js';
import { go, hubDirty } from '../hub.js';
import { loadCounts } from './map.js';
import { TCAT } from './mod.js';
import { allDone } from './mission.js';
import { signInHere } from '../hub.js';

const PV = { id: null, list: [], fil: 'all', mine: false };
const CACHE = new Map();

const who = (by) => (by && by === ME.id ? 'คุณ' : 'คุณ ' + maskName(nameCache[by]));
const initial = (by) => (by && by === ME.id ? (ME.name || '?').slice(0, 1) : maskName(nameCache[by]).slice(0, 1));

const FIL = [
  ['all', 'ทั้งหมด'],
  ['d1', '1 วัน'],
  ['d23', '2–3 วัน'],
  ['d4', '4 วันขึ้นไป'],
  ['plane', 'เครื่องบิน'],
  ['train', 'รถไฟ'],
  ['bus', 'รถทัวร์'],
  ['car', 'ขับรถ'],
];
function pass(t, f) {
  const d = dayCount(t.d0, t.d1).days;
  if (f === 'all') return true;
  if (f === 'd1') return d === 1;
  if (f === 'd23') return d >= 2 && d <= 3;
  if (f === 'd4') return d >= 4;
  return t.tr === f;
}

function card(t) {
  const ph = photosOf(t).filter(okUrl).slice(0, 3),
    tot = costTotal(t);
  const grid = ph.length
    ? `<div class="tvph n${ph.length}">${ph.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>`
    : '';
  return `<button type="button" class="tvc" data-tv="${esc(t.id)}">
    <span class="tvh"><span class="tvav">${esc(initial(t.by))}</span><span class="tvn"><b>${esc(PV.mine ? pName(t.to) : who(t.by))}</b><small>${esc(durTxt(t))} · ${esc(TR[t.tr] ? TR[t.tr].t : '')}จาก${esc(pShort(t.from))}</small></span>${t.status === 'draft' ? '<span class="tvchip dr">ร่าง</span>' : `<span class="tvchip">${trIcon(t.tr)}${esc(TR[t.tr] ? TR[t.tr].t : '')}</span>`}</span>
    <span class="tvt">${esc(t.title)}</span>${grid}${allDone(t.missions) ? '<span class="tvgold">ทำภารกิจจากเต๋าครบ</span>' : ''}
    <span class="tvm"><span>${(t.stops || []).length} ที่</span>${tot ? `<span>${baht(tot)}/คน</span>` : ''}<span>${esc(monthTxt(t.d0))}</span></span></button>`;
}

function drawList() {
  const l = PV.list.filter((t) => pass(t, PV.fil));
  $('pvFil').innerHTML = PV.mine
    ? ''
    : FIL.map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${PV.fil === k}">${t}</button>`).join('');
  $('pvList').innerHTML = l.length
    ? l.map(card).join('')
    : `<div class="pvempty">${PV.list.length ? 'ไม่มีทริปที่ตรงกับตัวกรองนี้' : PV.mine ? 'ยังไม่มีทริปที่บันทึกไว้' : 'ยังไม่มีใครบันทึกทริปจังหวัดนี้ เป็นคนแรกเลย!'}</div>`;
}
function drawKpi() {
  const L = PV.list.filter((t) => t.status !== 'draft');
  if (!L.length) {
    $('pvKpi').innerHTML = '';
    return;
  }
  const days = L.reduce((a, t) => a + dayCount(t.d0, t.d1).days, 0) / L.length,
    cs = L.map(costTotal).filter((x) => x > 0),
    avgC = cs.length ? cs.reduce((a, b) => a + b, 0) / cs.length : 0;
  $('pvKpi').innerHTML =
    `<div><b>${L.length}</b><span>ทริป</span></div><div><b>${days.toFixed(days % 1 ? 1 : 0)} วัน</b><span>อยู่กันเฉลี่ย</span></div><div><b>${avgC ? baht(avgC) : '–'}</b><span>งบเฉลี่ย/คน</span></div>`;
}

export async function openProv(id) {
  const p = PBY[id];
  if (!p) return;
  PV.id = id;
  PV.mine = false;
  PV.fil = 'all';
  PV.list = [];
  $('pvReg').textContent = REG[p.rg] || '';
  $('pvTitle').textContent = p.th;
  $('pvNew').hidden = false;
  $('pvKpi').innerHTML = '';
  $('pvFil').innerHTML = '';
  $('pvList').innerHTML = '<div class="pvempty">กำลังโหลดทริป...</div>';
  showSheet('shProv');
  try {
    PV.list = await Store.listTravels(id);
  } catch (e) {
    $('pvList').innerHTML = '<div class="pvempty">โหลดทริปไม่ได้ ลองใหม่อีกครั้ง</div>';
    return;
  }
  PV.list.forEach((t) => CACHE.set(t.id, t));
  await resolveNames(PV.list.map((t) => t.by));
  if (PV.id !== id) return;
  drawKpi();
  drawList();
}

export async function openMine() {
  PV.mine = true;
  PV.id = null;
  PV.fil = 'all';
  $('pvReg').textContent = 'ทริปทั้งหมดที่คุณบันทึก';
  $('pvTitle').textContent = 'ทริปของฉัน';
  $('pvNew').hidden = false;
  $('pvKpi').innerHTML = '';
  $('pvFil').innerHTML = '';
  showSheet('shProv');
  if (!ME.id && Store.canSignIn) {
    $('pvList').innerHTML = '<div class="pvempty">เข้าสู่ระบบก่อน แล้วทริปที่บันทึกไว้จะอยู่ตรงนี้</div>';
    return;
  }
  $('pvList').innerHTML = '<div class="pvempty">กำลังโหลด...</div>';
  try {
    PV.list = await Store.myTravels();
  } catch (e) {
    PV.list = [];
  }
  PV.list.forEach((t) => CACHE.set(t.id, t));
  drawList();
}

/* ---------- หน้าอ่านทริป ---------- */
let CUR = null;
function stopHtml(p, n) {
  const ph = (p.photos || []).filter(okUrl);
  return `<div class="tvs"><span class="tvsn">${n}</span><div class="tvsb">
    <div class="tvst"><b>${esc(p.title || 'ไม่มีชื่อ')}</b><small>${esc(KIND[p.kind] || KIND.see)}</small></div>
    ${p.note ? `<p>${esc(p.note)}</p>` : ''}
    ${ph.length ? `<div class="tvsp">${ph.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}
    ${p.cost || p.dur ? `<div class="tvsm">${p.cost ? `ค่าใช้จ่าย ${baht(p.cost)}` : ''}${p.cost && p.dur ? ' · ' : ''}${p.dur ? `อยู่ประมาณ ${esc(p.dur)}` : ''}</div>` : ''}
  </div></div>`;
}
function renderTv(t) {
  CUR = t;
  const mine = !!ME.id && t.by === ME.id,
    c = costParts(t),
    tot = costTotal(t),
    st = t.stops || [];
  $('tvWho').innerHTML =
    `<span class="tvav">${esc(initial(t.by))}</span><span><b>${esc(who(t.by))}</b><small>เที่ยวเมื่อ ${esc(monthTxt(t.d0))}</small></span>`;
  const days = [...new Set(st.map((p) => +p.day || 1))].sort((a, b) => a - b);
  let n = 0;
  const tl = days
    .map(
      (d) =>
        `<h4 class="tvday">วันที่ ${d}</h4>` +
        st
          .filter((p) => (+p.day || 1) === d)
          .map((p) => stopHtml(p, ++n))
          .join('')
    )
    .join('');
  const row = (k, v) => (v ? `<span>${k}</span><b>${baht(v)}</b>` : '');
  $('tvBody').innerHTML =
    `${t.status === 'draft' ? '<div class="tvdraft">ร่าง · ยังไม่มีคนอื่นเห็น</div>' : ''}${t.status === 'hidden' ? '<div class="tvhid">ทริปนี้ถูกซ่อนอยู่ (มีคนรายงาน) คนอื่นจะไม่เห็น</div>' : ''}
    <div class="small tvpv">${esc(pName(t.to))}</div><h2 class="tvtt">${esc(t.title)}</h2>
    <div class="tvk"><div><b>${esc(durTxt(t))}</b><span>ระยะเวลา</span></div><div><b>${esc(TR[t.tr] ? TR[t.tr].t : '')}</b><span>เดินทาง</span></div><div><b>${tot ? baht(tot) : '–'}</b><span>ต่อคน</span></div><div><b>${st.length} ที่</b><span>ที่เที่ยว</span></div></div>
    ${(t.missions || []).length ? `<div class="tvmis${allDone(t.missions) ? ' gold' : ''}"><div class="tvmh"><b>ภารกิจจากเต๋า</b><span>${allDone(t.missions) ? 'ทำครบแล้ว!' : `${t.missions.filter((m) => m.done).length}/${t.missions.length}`}</span></div>${t.missions.map((m) => `<div class="tvmi${m.done ? ' ok' : ''}"><span class="mck">${m.done ? '✓' : ''}</span>${esc(m.t)}</div>`).join('')}</div>` : ''}
    ${
      mine
        ? `<button type="button" class="tvclip" id="tvClip"><span>${trIcon(t.tr)}${esc(pShort(t.from))} → ${esc(pShort(t.to))}</span><b>▶ ดูคลิปทริป</b></button>`
        : `<div class="tvclip tvroute"><span>${trIcon(t.tr)}${esc(pShort(t.from))} → ${esc(pShort(t.to))}</span></div>`
    }
    ${tl || '<div class="pvempty">ทริปนี้ยังไม่มีที่เที่ยว</div>'}
    ${tot ? `<div class="tvcost"><h4>หมดไปเท่าไหร่ (ต่อคน)</h4><div class="tvcg">${row('ค่าเดินทางไป-กลับ', c.tr)}${row('ที่พัก', c.stay)}${row('กิน', c.eat)}${row('เที่ยว', c.see)}<span class="tot">รวม</span><b class="tot">${baht(tot)}</b></div></div>` : ''}
    <div class="tvact">${mine ? '<button type="button" id="tvEdit">แก้ไข</button><button type="button" class="danger" id="tvDel">ลบ</button>' : '<button type="button" class="primary" id="tvPlan">ใช้เป็นแผนเที่ยวของฉัน</button>'}${t.status !== 'draft' ? '<button type="button" id="tvShare">แชร์ลิงก์</button>' : ''}</div>
    ${ME.admin && t.status !== 'draft' ? `<div class="tvact"><button type="button" class="${t.status === 'hidden' ? '' : 'danger'}" id="tvHide">${t.status === 'hidden' ? 'เลิกซ่อน (แอดมิน)' : 'ซ่อนทริปนี้ (แอดมิน)'}</button></div>` : ''}
    ${!mine && t.status === 'public' ? '<div class="tvrep" id="tvRep"><button type="button" id="tvRepOpen">รายงานทริปนี้</button></div>' : ''}`;
  // คลิปทริปทำได้เฉพาะทริปของตัวเอง (ทริปคนอื่นเห็นแค่เส้นทาง)
  if ($('tvClip')) $('tvClip').onclick = () => openTravelClip(t);
  const ed = $('tvEdit');
  if (ed) ed.onclick = () => openEditor(t);
  const pl = $('tvPlan');
  if (pl)
    pl.onclick = () =>
      openEditor({
        to: t.to,
        from: t.from,
        tr: t.tr,
        title: 'แผน: ' + t.title,
        plan: true,
        stops: st.map((p) => ({
          title: p.title,
          kind: p.kind,
          day: p.day,
          note: '',
          photos: [],
          lat: p.lat,
          lng: p.lng,
        })),
      });
  const del = $('tvDel');
  if (del)
    del.onclick = async () => {
      if (!confirm('ลบทริปนี้? ลบแล้วกู้คืนไม่ได้')) return;
      try {
        await Store.deleteTravel(t.id);
        CACHE.delete(t.id);
        toast('ลบทริปแล้ว');
        hideSheet('shTv');
        hubDirty();
        loadCounts();
        if (open.includes('shProv')) PV.mine ? openMine() : openProv(PV.id);
      } catch (e) {
        toast('ลบไม่สำเร็จ ลองใหม่');
      }
    };
  const hd = $('tvHide');
  if (hd)
    hd.onclick = async () => {
      const st = t.status === 'hidden' ? 'public' : 'hidden';
      try {
        await Store.setTravelStatus(t.id, st);
        t.status = st;
        renderTv(t);
        loadCounts();
        toast(st === 'hidden' ? 'ซ่อนทริปแล้ว' : 'เลิกซ่อนแล้ว');
      } catch (e) {
        toast('ทำรายการไม่สำเร็จ');
      }
    };
  const ro = $('tvRepOpen');
  if (ro)
    ro.onclick = () => {
      const box = $('tvRep');
      if (!ME.id) {
        box.innerHTML =
          '<div class="tvrepc"><p class="small" style="margin:0 0 8px">เข้าสู่ระบบก่อนรายงาน</p><button type="button" class="gbtn" id="tvRepIn">เข้าสู่ระบบด้วย Google</button></div>';
        $('tvRepIn').onclick = () => signInHere($('tvRepIn'));
        return;
      }
      let cat = '';
      box.innerHTML = `<div class="tvrepc"><b>รายงานทริปนี้เพราะ...</b><div class="seg" id="tvRepCat">${Object.entries(
        TCAT
      )
        .map(([k, v]) => `<button type="button" data-c="${k}" aria-pressed="false">${v}</button>`)
        .join(
          ''
        )}</div><input id="tvRepWhy" maxlength="200" placeholder="รายละเอียดเพิ่มเติม (ไม่บังคับ)" aria-label="รายละเอียดเพิ่มเติม"><button type="button" class="primary" id="tvRepGo" style="width:100%" disabled>ส่งรายงานให้แอดมิน</button></div>`;
      $('tvRepCat').onclick = (e) => {
        const b = e.target.closest('[data-c]');
        if (!b) return;
        cat = b.dataset.c;
        $('tvRepCat')
          .querySelectorAll('button')
          .forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('tvRepGo').disabled = false;
      };
      $('tvRepGo').onclick = async () => {
        if (!cat) return;
        $('tvRepGo').disabled = true;
        try {
          await Store.reportTravel(t.id, cat, $('tvRepWhy').value.trim());
          box.innerHTML = '<p class="small">ส่งรายงานแล้ว ขอบคุณครับ แอดมินจะตรวจดู</p>';
        } catch (e) {
          $('tvRepGo').disabled = false;
          toast('ส่งรายงานไม่สำเร็จ ลองใหม่');
        }
      };
    };
  const sh = $('tvShare');
  if (sh)
    sh.onclick = async () => {
      const url = `${location.origin}${location.pathname}#tv/${t.id}`;
      if (navigator.share)
        try {
          await navigator.share({ title: t.title, text: `ทริป ${pName(t.to)} · ${durTxt(t)}`, url });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      try {
        await navigator.clipboard.writeText(url);
        toast('คัดลอกลิงก์ทริปแล้ว');
      } catch (e) {
        prompt('คัดลอกลิงก์นี้', url);
      }
    };
}

export async function openTv(idOrT) {
  const id = typeof idOrT === 'string' ? idOrT : idOrT.id;
  let t = typeof idOrT === 'object' ? idOrT : CACHE.get(id);
  $('tvWho').innerHTML = '';
  if (!t) $('tvBody').innerHTML = '<div class="pvempty">กำลังโหลดทริป...</div>';
  if (!open.includes('shTv')) showSheet('shTv');
  if (!t) {
    try {
      t = await Store.getTravel(id);
    } catch (e) {
      t = null;
    }
    if (!t) {
      $('tvBody').innerHTML = '<div class="pvempty">ไม่พบทริปนี้ อาจถูกลบไปแล้ว</div>';
      return;
    }
    CACHE.set(t.id, t);
  }
  await resolveNames([t.by]);
  renderTv(t);
}
export const curTv = () => CUR;

export function init() {
  $('pvFil').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    PV.fil = b.dataset.f;
    drawList();
  });
  $('pvList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tv]');
    if (!b) return;
    const t = CACHE.get(b.dataset.tv);
    if (t && t.status === 'draft' && t.by === ME.id) return openEditor(t);
    go('#tv/' + b.dataset.tv);
  });
  $('pvNew').addEventListener('click', () => openEditor({ to: PV.id }));
  // ปิดหน้าอ่านทริป → เอา #tv/<id> ออกจาก URL (กดย้อนกลับจะไม่เด้งกลับมาเปิดซ้ำ)
  new MutationObserver(() => {
    if (!$('shTv').classList.contains('show') && /^#tv\//.test(location.hash))
      history.replaceState(null, '', location.pathname + location.search + '#thai');
  }).observe($('shTv'), { attributes: true, attributeFilter: ['class'] });
}
