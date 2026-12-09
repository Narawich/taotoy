import { LBY } from './data.js';
import { $, L, S, beep, busy, esc, pathSet, reviews, saveLocal, set_pathSet, set_view, view } from './core.js';
import { hideSheet, open, showSheet } from './ui/sheets.js';
import { renderNet, setLineColor } from './rail/network.js';
import { arrive, drawClipLbl, newMission } from './rail/dock.js';
import { addTrip } from './reviews/data.js';
import { groupShops, rvTile } from './reviews/shops.js';
import { ME } from './account.js';
import { isFollower, isLeader } from './trip.js';
import { openArea } from './area/map.js';
import { loadLikes } from './shop.js';
import { writeGate } from './auth.js';

/* station sheet */
export function openStation(lid, i, place) {
  set_view({ lid, i, place: place || null });
  loadLikes(lid).then(() => {
    if (view && view.lid === lid && open.includes('shSt')) renderStWall();
  });
  const l = LBY[lid],
    s = l.s[i];
  $('stBadge').textContent = s.c;
  $('stBadge').style.background = l.c;
  $('stBadge').style.color = l.id === 'yellow' ? '#141414' : '#fff';
  $('stCode').textContent = `${s.e} · ${l.name}`;
  $('stTitle').textContent = s.t;
  const q = encodeURIComponent(`ร้านอาหาร ใกล้ สถานี${s.t} ${l.sys}`),
    q2 = encodeURIComponent(`#สถานี${s.t.replace(/[\s.]/g, '')} #ของกิน`);
  $('stLinks').innerHTML =
    `<a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">Google Maps</a><a href="https://www.tiktok.com/search?q=${q2}" target="_blank" rel="noopener">TikTok #สถานี${esc(s.t.replace(/[\s.]/g, ''))} #ของกิน</a>`;
  $('stMove').hidden = (lid === S.line && i === S.pos) || isFollower();
  renderStWall();
  showSheet('shSt');
}
export function renderStWall() {
  if (!view) return;
  const s = LBY[view.lid].s[view.i];
  const list = reviews.filter((r) => r.line === view.lid && r.code === s.c);
  let gs = groupShops(list).sort((a, b) => b.last - a.last);
  if (view.place) gs = gs.filter((g) => g.place === view.place);
  view.groups = gs;
  $('stCount').innerHTML = view.place
    ? `ร้านที่เลือก · <button type="button" id="stAll" style="min-height:30px;font-size:13px">ดูทั้งสถานี</button>`
    : gs.length
      ? `รีวิวแล้ว ${gs.length} ร้านที่สถานีนี้`
      : '';
  const sa = $('stAll');
  if (sa)
    sa.onclick = () => {
      view.place = null;
      renderStWall();
    };
  $('stWall').innerHTML = gs.length ? gs.map(rvTile).join('') : '<div class="empty">ยังไม่มีรีวิวที่สถานีนี้ เป็นคนแรกเลย</div>';
}

export function init() {
  $('stWrite').addEventListener('click', () => view && writeGate(view.lid, view.i));
  $('stArea').addEventListener('click', () => {
    if (!view) return;
    const v = view;
    hideSheet('shSt');
    openArea(v.lid, v.i);
  });
  $('stMove').addEventListener('click', () => {
    if (!view || busy || isFollower()) return;
    S.line = view.lid;
    S.pos = view.i;
    set_pathSet(new Set());
    const l = L(),
      st = l.s[S.pos];
    const tr = {
      id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ts: Date.now(),
      line: l.id,
      code: st.c,
      st: st.t,
      roll: 0,
      from: '',
      vals: [],
      path: [S.pos],
      kind: 'pin',
      by: ME.id || null,
      group: isLeader() ? S.group : null,
    };
    S.last = tr;
    setLineColor();
    renderNet();
    hideSheet('shSt');
    newMission();
    arrive();
    addTrip(tr);
    saveLocal();
    drawClipLbl();
    $('rollLbl').textContent = 'ทอยเต๋าต่อ';
    $('result').innerHTML = `ปักหมุดวาร์ปมาที่ <em>${esc(st.t)}</em>`;
    beep(990, 0.08);
    setTimeout(() => beep(1480, 0.15), 90);
  });
}
