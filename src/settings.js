import { CHARS, MISSIONS } from './data.js';
import { Store } from '@store';
import {
  $,
  L,
  S,
  busy,
  dayKey,
  esc,
  mid,
  mine,
  online,
  pathSet,
  reviews,
  saveLocal,
  set_pathSet,
  set_reviews,
  set_trips,
  trips,
} from './core.js';
import { hideSheet, showSheet } from './ui/sheets.js';
import { centerNet, renderNet } from './rail/network.js';
import { baht, drawMission, pickBud, renderDice, showDock, todayBud, wallet } from './rail/dock.js';
import { renderAll } from './passport.js';
import { syncMe } from './trip.js';
import { toast } from './admin.js';

/* settings */
export function seg(id, items, key, after) {
  const el = $(id);
  const draw = () => {
    el.innerHTML = items
      .map(
        ([v, t]) =>
          `<button type="button" data-v="${v}" aria-pressed="${String(S[key]) === String(v)}">${esc(t)}</button>`
      )
      .join('');
  };
  draw();
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || busy) return;
    const v = b.dataset.v;
    S[key] = isNaN(+v) ? v : +v;
    draw();
    saveLocal();
    after && after();
  });
}
export const idleDice = () => renderDice(Array.from({ length: S.dice }, (_, i) => [6, 6, 1][i]));
export function budUI() {
  $('budRand').style.display = S.bud === 'rand' ? '' : 'none';
  $('budFixW').style.display = S.bud === 'fixed' ? '' : 'none';
  $('bMin').value = S.bMin;
  $('bMax').value = S.bMax;
  $('bFix').value = S.bFix;
  $('budHint').textContent =
    S.bud === 'rand'
      ? `สุ่มระหว่าง ${S.bMin}–${S.bMax} ฿ · สุ่มครั้งเดียวตอนทอยตาแรกของวัน ทุกร้านวันนี้หักจากงบนี้`
      : S.bud === 'fixed'
        ? 'ทุกตาใช้งบเท่ากัน'
        : 'ไม่แสดงงบ';
}
export const budApply = () => {
  if (S.bud !== 'off' && S.day && S.day.key === dayKey(Date.now())) S.day.b = pickBud();
  if (S.mission) {
    S.mission.b = todayBud(false);
    if (S.last) S.last.budget = S.mission.b;
  }
  drawMission();
  saveLocal();
};
export function msg(t) {
  toast(t);
}
export async function copy(t, ok) {
  try {
    await navigator.clipboard.writeText(t);
    msg(ok);
  } catch (e) {
    msg('คัดลอกไม่ได้ในหน้านี้');
  }
}
export function todayMine() {
  const k = dayKey(Date.now());
  return {
    tt: trips.filter((t) => dayKey(t.ts) === k && mine(t)),
    rv: reviews.filter((r) => dayKey(r.ts) === k && mine(r)),
  };
}

export function init() {
  seg(
    'optDice',
    [
      [1, '1 ลูก'],
      [2, '2 ลูก'],
      [3, '3 ลูก'],
    ],
    'dice',
    idleDice
  );
  seg(
    'optDir',
    [
      ['rand', 'สุ่มซ้าย/ขวา'],
      ['left', 'ไปทางต้นสาย'],
      ['right', 'ไปทางปลายสาย'],
    ],
    'dir'
  );
  seg(
    'optStart',
    [
      ['mid', 'สถานีกลางทุกตา'],
      ['cont', 'เดินต่อจากจุดเดิม'],
    ],
    'start'
  );
  seg(
    'optEdge',
    [
      ['bounce', 'เด้งกลับ'],
      ['stop', 'หยุดที่ปลายสาย'],
    ],
    'edge'
  );
  seg(
    'optChar',
    CHARS.map((c, i) => [i, c.n]),
    'ch',
    () => {
      renderNet();
      syncMe();
    }
  );
  seg(
    'optSnd',
    [
      [1, 'เปิด'],
      [0, 'ปิด'],
    ],
    'snd'
  );
  seg(
    'optBud',
    [
      ['rand', 'สุ่มงบ'],
      ['fixed', 'กำหนดเอง'],
      ['off', 'ไม่ใช้งบ'],
    ],
    'bud',
    () => {
      budUI();
      budApply();
    }
  );
  [
    ['bMin', 'bMin'],
    ['bMax', 'bMax'],
    ['bFix', 'bFix'],
  ].forEach(([id, k]) =>
    $(id).addEventListener('change', () => {
      const v = +$(id).value;
      if (!isNaN(v) && v >= 0) S[k] = v;
      if (S.bMax < S.bMin) S.bMax = S.bMin;
      budUI();
      budApply();
    })
  );
  budUI();
  seg(
    'optMis',
    [
      [1, 'เปิด'],
      [0, 'ปิด'],
    ],
    'mis',
    () => {
      if (S.mis && S.mission && !S.mission.m) S.mission.m = MISSIONS[Math.floor(Math.random() * MISSIONS.length)];
      drawMission();
      saveLocal();
    }
  );
  $('resetBtn').addEventListener('click', () => {
    const { tt, rv } = todayMine(),
      w = wallet();
    $('rsRv').checked = false;
    $('rsList').innerHTML =
      `<li><span>การทอยเต๋า / ปักหมุด</span><b>${tt.length}</b></li><li><span>รีวิวของคุณวันนี้ (เก็บไว้)</span><b>${rv.length}</b></li><li><span>งบวันนี้</span><b>${w ? esc(baht(w.rem)) + ' → สุ่มใหม่' : 'ยังไม่มี'}</b></li>`;
    $('rsMsg').textContent = '';
    showSheet('shReset');
  });
  $('rsGo').addEventListener('click', async () => {
    const m = todayMine(),
      tt = m.tt,
      rv = $('rsRv').checked ? m.rv : [];
    $('rsGo').disabled = true;
    $('rsMsg').textContent = 'กำลังลบ...';
    const tIds = new Set(tt.map((t) => t.id)),
      rIds = new Set(rv.map((r) => r.id));
    if (online) {
      for (const r of rv) {
        try {
          await Store.deleteReview(r.id);
        } catch (e) {}
      }
      for (const t of tt) {
        try {
          await Store.deleteTrip(t.id);
        } catch (e) {}
      }
    }
    set_reviews(reviews.filter((r) => !rIds.has(r.id)));
    set_trips(trips.filter((t) => !tIds.has(t.id)));
    S.pend = (S.pend || []).filter((t) => !tIds.has(t.id));
    S.day = null;
    S.mission = null;
    S.last = null;
    S.pos = mid(L());
    set_pathSet(new Set());
    saveLocal();
    $('rsGo').disabled = false;
    hideSheet('shReset');
    hideSheet('shSet');
    showDock(false);
    $('rollLbl').textContent = 'แตะเพื่อทอย';
    $('result').innerHTML = `รีเซ็ตแล้ว · เริ่มที่สถานีกลาง <em>${esc(L().s[S.pos].t)}</em>`;
    renderAll();
    setTimeout(() => centerNet(), 60);
  });
}
