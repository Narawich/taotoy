import { LBY, LINES, MISSIONS } from '../data.js';
import { Store } from '@store';
import {
  $,
  L,
  S,
  beep,
  busy,
  dayKey,
  esc,
  isToday,
  mid,
  mine,
  online,
  pathSet,
  reviews,
  saveLocal,
  set_busy,
  set_pathSet,
  set_trips,
  trips,
} from '../core.js';
import { hideSheet, setTab, showSheet } from '../ui/sheets.js';
import { centerNet, placeNet, renderNet, reviewedSet } from './network.js';
import { openForm, ppOf } from '../reviews/form.js';
import { addTrip } from '../reviews/data.js';
import { openStory } from '../clip/map.js';
import { ME } from '../account.js';
import { groupOfTrip, grpBud, isFollower, isLeader, myTrip } from '../trip.js';
import { openArea } from '../area/map.js';
import { toast } from '../admin.js';
import { writeGate } from '../auth.js';

export let cpSel, cpOrder, cpArm;

/* dock */
export function showDock(arr) {
  $('dock').classList.toggle('arrived', arr);
  $('dock').classList.remove('min');
}
export const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const dieHTML = (v) =>
  `<div class="die${v === 1 ? ' one' : ''}">${Array.from({ length: 9 }, (_, i) => `<b class="${PIPS[v].includes(i) ? 'on' : ''}"></b>`).join('')}</div>`;
export const renderDice = (v) => {
  $('dice').innerHTML = v.map(dieHTML).join('');
};
export const rnd6 = () => 1 + Math.floor(Math.random() * 6);
export function roll() {
  if (busy) return;
  if (isFollower()) {
    toast('ทริปนี้หัวหน้าเป็นคนทอย รอแป๊บนะ');
    return;
  }
  set_busy(true);
  $('rollBtn').disabled = true;
  const vals = Array.from({ length: S.dice }, rnd6);
  let k = 0;
  const t = setInterval(() => {
    renderDice(vals.map(rnd6));
    document.querySelectorAll('.die').forEach((d) => d.classList.add('roll'));
    beep(300 + Math.random() * 300, 0.03, 0.04);
    if (++k > 9) {
      clearInterval(t);
      renderDice(vals);
      go(vals);
    }
  }, 80);
}
export function go(vals) {
  const l = L(),
    total = vals.reduce((a, b) => a + b, 0);
  let dir = S.dir === 'rand' ? (Math.random() < 0.5 ? -1 : 1) : S.dir === 'left' ? -1 : 1;
  if (S.start === 'mid') S.pos = mid(l);
  const from = S.pos;
  const pathArr = [from];
  const toward = dir < 0 ? l.s[0].t : l.s[l.s.length - 1].t;
  showDock(false);
  $('rollLbl').textContent = `ได้ ${total} แต้ม`;
  $('result').innerHTML = `กำลังเดินไปทาง <em>${esc(toward)}</em>`;
  set_pathSet(new Set([from]));
  renderNet();
  centerNet();
  let left = total,
    bounced = false;
  const step = () => {
    if (left <= 0) return finish(vals, total, pathArr, from, bounced);
    let nx = S.pos + dir;
    if (nx < 0 || nx >= l.s.length) {
      if (S.edge === 'stop') return finish(vals, total, pathArr, from, 'stop');
      dir = -dir;
      bounced = true;
      nx = S.pos + dir;
      if (nx < 0 || nx >= l.s.length) return finish(vals, total, pathArr, from, bounced);
    }
    S.pos = nx;
    left--;
    pathSet.add(nx);
    pathArr.push(nx);
    placeNet(true);
    centerNet();
    beep(520 + (total - left) * 25, 0.05, 0.06);
    setTimeout(step, 280);
  };
  setTimeout(step, 450);
}
export function finish(vals, total, pathArr, from, edge) {
  const l = L(),
    s = l.s[S.pos];
  set_busy(false);
  $('rollBtn').disabled = false;
  beep(880, 0.12);
  setTimeout(() => beep(1175, 0.18), 130);
  $('result').innerHTML =
    `ได้ <em>${total}</em> จาก ${esc(l.s[from].t)}${edge === 'stop' ? ' · ชนปลายสาย' : edge ? ' · เด้งกลับ' : ''}`;
  $('rollLbl').textContent = 'ทอยอีกตา';
  const tr = {
    id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    ts: Date.now(),
    line: l.id,
    code: s.c,
    st: s.t,
    roll: total,
    from: l.s[from].t,
    vals,
    path: pathArr,
    by: ME.id || null,
    group: isLeader() ? S.group : null,
  };
  S.last = tr;
  newMission();
  arrive();
  addTrip(tr);
  saveLocal();
  setTimeout(drawClipLbl, 50);
}
export function pickBud() {
  if (S.bud === 'off') return null;
  if (S.bud === 'fixed') return Math.max(0, +S.bFix || 0);
  const lo = Math.max(0, +S.bMin || 0),
    hi = Math.max(lo, +S.bMax || lo),
    st = 10,
    n = Math.floor((hi - lo) / st);
  return lo + st * Math.floor(Math.random() * (n + 1));
}
export function todayBud(create) {
  if (S.bud === 'off') return null;
  const k = dayKey(Date.now());
  if (!S.day || S.day.key !== k) {
    if (!create) return null;
    S.day = { key: k, b: pickBud(), since: Date.now() };
  }
  return S.day.b;
}
export function wallet() {
  const gb = grpBud(),
    b = gb ? gb.b : todayBud(false);
  if (b == null) return null;
  const since = gb ? gb.since : (S.day && S.day.since) || 0;
  const spent = reviews
    .filter((r) => isToday(r.ts) && mine(r) && r.ts >= since)
    .reduce((a, r) => a + (ppOf(r) || 0), 0);
  return { b, spent, rem: b - spent };
}
export const baht = (n) => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toLocaleString('th-TH') + ' ฿';
export function drawMission() {
  const m = S.mission || {};
  $('misRow').hidden = !S.mis || !m.m;
  $('msText').textContent = m.m || '';
  const w = wallet();
  $('budBtn').hidden = !w;
  if (!w) return;
  $('budBtn').classList.toggle('neg', w.rem < 0);
  $('msBud').textContent = baht(w.rem);
  $('budLbl').textContent =
    w.rem < 0 ? `ยอดไม่พอ · งบ ${w.b} ฿` : w.spent ? `ใช้ไป ${baht(w.spent)} จาก ${w.b} ฿` : 'ต่อคน ทั้งวัน';
}
export function showNeg(rem, b) {
  $('negAmt').textContent = baht(rem);
  $('negSub').textContent = `ใช้เกินงบวันนี้ (${b} ฿) ไปแล้ว เล่นต่อได้ แต่คลิปจะขึ้นว่าติดลบ`;
  const e = $('negPop');
  e.classList.remove('show');
  void e.offsetWidth;
  e.classList.add('show');
  beep(330, 0.25, 0.12);
  setTimeout(() => beep(220, 0.4, 0.12), 260);
  clearTimeout(showNeg.t);
  showNeg.t = setTimeout(() => e.classList.remove('show'), 2800);
}
export function newMission() {
  S.mission = { m: S.mis ? MISSIONS[Math.floor(Math.random() * MISSIONS.length)] : '', b: todayBud(true) };
  if (S.last) {
    S.last.mission = S.mission.m;
    S.last.budget = S.mission.b;
  }
  drawMission();
  saveLocal();
}
export function drawSign() {
  const l = L(),
    s = l.s[S.pos];
  if (!s) return;
  $('sgCode').textContent = s.c;
  $('arName').textContent = s.t;
  $('arEn').textContent = `${s.e} · ${l.name}`;
}
export function arrive() {
  const l = L(),
    s = l.s[S.pos];
  drawSign();
  if (!S.mission) newMission();
  drawMission();
  const n = reviewedSet(l.id)[s.c] || 0;
  $('aStLbl').textContent = n ? `แผนที่ร้าน · ${n} รีวิว` : 'แผนที่ร้านรอบ ๆ';
  showDock(true);
  setTimeout(() => centerNet(), 40);
}
export const realTrip = (t) => (t.vals && t.vals.length) || t.kind === 'pin';
export function tripRevs(t, key) {
  const g = groupOfTrip(t),
    who = g ? new Set(g.members.map((m) => m.uid)) : null;
  return reviews
    .filter(
      (r) =>
        dayKey(r.ts) === key &&
        (who ? who.has(r.by) || (!r.by && mine(r)) : mine(r)) &&
        r.line === t.line &&
        r.code === t.code &&
        r.ts >= t.ts - 1000
    )
    .sort((a, b) => a.ts - b.ts);
}
export function dayItems(key) {
  const tt = trips.filter((t) => dayKey(t.ts) === key && realTrip(t) && myTrip(t)).sort((a, b) => a.ts - b.ts);
  return tt.map((t) => ({ trip: t, revs: tripRevs(t, key) }));
}
export function dailyStatus() {
  const it = dayItems(dayKey(Date.now()));
  return { rolled: it.length > 0, ready: it.filter((x) => x.revs.length).length };
}
export function drawClipLbl() {
  const st = dailyStatus(),
    b = $('clipBadge');
  b.hidden = !st.ready;
  b.textContent = st.ready;
  b.classList.add('ok');
}
export const isoDay = (d) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const keyFromIso = (v) => {
  const [y, m, d] = v.split('-').map(Number);
  return y + '-' + m + '-' + d;
};
export function renderPicker() {
  const v = $('cpDate').value || isoDay(new Date()),
    key = keyFromIso(v),
    all = dayItems(key),
    items = all.filter((it) => it.revs.length);
  const days = [
    ...new Set(
      trips
        .filter((t) => realTrip(t) && myTrip(t) && tripRevs(t, dayKey(t.ts)).length)
        .map((t) => isoDay(new Date(t.ts)))
    ),
  ]
    .sort()
    .reverse()
    .slice(0, 10);
  $('cpDays').innerHTML = days
    .map((d) => {
      const dt = new Date(d + 'T00:00:00');
      return `<button type="button" data-d="${d}" aria-pressed="${d === v}">${dt.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</button>`;
    })
    .join('');
  if (!items.length) {
    const today = v === isoDay(new Date());
    $('cpList').innerHTML =
      `<div class="empty">${today ? 'ยังไม่มีตาที่รีวิวแล้ววันนี้<br>ตาที่ทอยจะขึ้นที่นี่เมื่อเขียนรีวิวที่สถานีนั้น' : 'วันนี้ไม่มีตาที่รีวิวไว้'}<br><button type="button" class="wbtn" id="cpGoRoll" style="margin:12px 0 0">ไปทอยเต๋า</button></div>`;
    $('cpGoRoll').onclick = () => hideSheet('shClip');
    updPicker();
    return;
  }
  $('cpList').innerHTML = items
    .map((it, n) => {
      const t = it.trip,
        l = LBY[t.line] || LINES[0],
        ok = it.revs.length > 0,
        k = cpOrder.indexOf(t.id),
        tm = new Date(t.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
        pin = t.kind === 'pin';
      return `<div class="cpi${ok ? '' : ' off'}${k >= 0 ? ' on' : ''}" data-t="${esc(t.id)}" role="checkbox" aria-checked="${k >= 0}" aria-disabled="${!ok}" tabindex="${ok ? 0 : -1}">${mine(t) ? `<button type="button" class="cpdel" data-del="${esc(t.id)}" aria-label="ลบตานี้">${cpArm === t.id ? 'ลบตานี้?' : '×'}</button>` : ''}<span class="cpn">${k >= 0 ? k + 1 : ''}</span><span class="sgc" style="background:${l.c};color:${l.id === 'yellow' ? '#141414' : '#fff'};min-width:44px;height:44px;font-size:15px">${esc(t.code)}</span><span class="cpt"><b>${esc(t.st)}</b><span>${tm} · ${pin ? 'ปักหมุด (วาร์ป)' : `ทอยได้ ${esc(t.roll)} จาก ${esc(t.from)}`}</span>${groupOfTrip(t) ? `<span class="cprv">ทริป ${esc(groupOfTrip(t).name)} · รีวิวจาก ${new Set(it.revs.map((r) => r.by)).size} คน</span>` : ''}${
        ok
          ? `<span class="cprv">${it.revs
              .slice(0, 3)
              .map((r) => esc(r.shop))
              .join(' · ')}${it.revs.length > 3 ? ` +${it.revs.length - 3}` : ''}</span>`
          : `<span class="cpno">ยังไม่มีรีวิว${key === dayKey(Date.now()) ? ` <button type="button" data-w="${esc(t.id)}">เขียนรีวิว</button>` : ''}</span>`
      }</span></div>`;
    })
    .join('');
  updPicker();
}
export function updPicker() {
  const key = keyFromIso($('cpDate').value || isoDay(new Date())),
    items = dayItems(key);
  cpOrder = cpOrder.filter((id) => items.some((it) => it.trip.id === id && it.revs.length));
  $('cpTray').innerHTML = cpOrder.length
    ? cpOrder
        .map((id, k) => {
          const it = items.find((x) => x.trip.id === id),
            l = LBY[it.trip.line] || LINES[0];
          return `${k ? '<i>→</i>' : ''}<span class="tch" style="--c:${l.c}"><b>${k + 1}</b>${esc(it.trip.st)}</span>`;
        })
        .join('')
    : '<span class="small">แตะทีละตาเพื่อเรียงลำดับในคลิป</span>';
  $('cpMake').disabled = !cpOrder.length;
  $('cpMake').textContent = cpOrder.length > 1 ? `รวม ${cpOrder.length} ตาเป็นคลิป` : 'สร้างคลิป';
}
export function openPicker(iso) {
  const v = iso || isoDay(new Date());
  $('cpDate').value = v;
  $('cpDate').max = isoDay(new Date());
  cpOrder = [];
  renderPicker();
  setTab('clip');
  showSheet('shClip');
}
export function cpToggle(card) {
  if (card.classList.contains('off')) return;
  const id = card.dataset.t,
    k = cpOrder.indexOf(id);
  if (k >= 0) cpOrder.splice(k, 1);
  else {
    cpOrder.push(id);
    beep(660 + cpOrder.length * 80, 0.06);
  }
  renderPicker();
  const el = document.querySelector(`.cpi[data-t="${CSS.escape(id)}"]`);
  if (el && k < 0) {
    el.classList.add('pop');
  }
  const last = $('cpTray').lastElementChild;
  if (last && k < 0) last.classList.add('fly');
}

export function init() {
  // ป้ายเลขบนแท็บคลิปนับเฉพาะวันนี้: กลับมาเปิดแอปหลังเที่ยงคืนให้อัปเดตใหม่
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) drawClipLbl();
  });
  $('handle').addEventListener('click', () => {
    $('dock').classList.toggle('min');
    setTimeout(() => centerNet(), 50);
  });
  $('rollBtn').addEventListener('click', roll);
  $('msNew').addEventListener('click', () => {
    if (!S.mission) return newMission();
    S.mission.m = MISSIONS[Math.floor(Math.random() * MISSIONS.length)];
    if (S.last) S.last.mission = S.mission.m;
    drawMission();
    saveLocal();
  });
  $('budBtn').addEventListener('click', () => {
    setTab('set');
    showSheet('shSet');
  });
  $('aWrite').addEventListener('click', () => writeGate(S.line, S.pos));
  $('aStation').addEventListener('click', () => openArea(S.line, S.pos));
  cpSel = {};
  cpOrder = [];
  cpArm = null;
  $('cpDate').addEventListener('change', () => {
    const v = $('cpDate').value;
    if (v) openPicker(v);
  });
  $('cpDays').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) openPicker(b.dataset.d);
  });
  $('cpList').addEventListener('click', async (e) => {
    const dl = e.target.closest('[data-del]');
    if (dl) {
      e.stopPropagation();
      const id = dl.dataset.del;
      if (cpArm !== id) {
        cpArm = id;
        renderPicker();
        setTimeout(() => {
          if (cpArm === id) {
            cpArm = null;
            renderPicker();
          }
        }, 4000);
        return;
      }
      cpArm = null;
      cpOrder = cpOrder.filter((x) => x !== id);
      set_trips(trips.filter((t) => t.id !== id));
      saveLocal();
      if (online) {
        try {
          await Store.deleteTrip(id);
        } catch (err) {}
      }
      renderPicker();
      drawClipLbl();
      toast('ลบตานี้แล้ว รีวิวยังอยู่ให้คนอื่นดู');
      return;
    }
    const b = e.target.closest('[data-w]');
    if (b) {
      e.stopPropagation();
      const t = trips.find((x) => x.id === b.dataset.w);
      if (!t) return;
      const l = LBY[t.line];
      openForm(
        null,
        l.id,
        l.s.findIndex((x) => x.c === t.code)
      );
      return;
    }
    const c = e.target.closest('.cpi');
    if (c) cpToggle(c);
  });
  $('cpList').addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      const c = e.target.closest('.cpi');
      if (c) {
        e.preventDefault();
        cpToggle(c);
      }
    }
  });
  $('cpMake').addEventListener('click', () => {
    const key = keyFromIso($('cpDate').value),
      items = dayItems(key);
    const sel = cpOrder
      .map((id) => items.find((it) => it.trip.id === id))
      .filter(Boolean)
      .map((it) => ({ trip: it.trip, revs: it.revs.slice(0, groupOfTrip(it.trip) ? 6 : 3) }));
    if (!sel.length) return;
    hideSheet('shClip');
    openStory({ key, items: sel });
  });
}
