import { LBY, LINES } from './data.js';
import { $, esc, online, reviews, trips } from './core.js';
import { renderNet } from './rail/network.js';
import { arrive, drawClipLbl, drawMission } from './rail/dock.js';
import { renderStWall } from './station.js';
import { billOf } from './reviews/form.js';
import { renderWall } from './reviews/shops.js';
import { ME } from './account.js';
import { myTrip } from './trip.js';

/* passport */
export function renderPass() {
  const myR = reviews.filter((r) => (r.by ? r.by === ME.id : !online)),
    visited = new Set(myR.map((r) => r.line + ':' + r.code)),
    spent = myR.reduce((a, r) => a + billOf(r), 0),
    rated = myR.filter((r) => r.stars > 0),
    avg = rated.length ? (rated.reduce((a, r) => a + r.stars, 0) / rated.length).toFixed(1) : '–';
  $('kpis').innerHTML = [
    [trips.filter(myTrip).length, 'ครั้งที่ทอย'],
    [visited.size, 'สถานีที่รีวิว'],
    [spent.toLocaleString('th-TH') + ' ฿', 'ใช้เงินไปแล้ว'],
    [avg, 'คะแนนเฉลี่ย'],
  ]
    .map(([b, s]) => `<div class="kpi"><b>${esc(b)}</b><span>${s}</span></div>`)
    .join('');
  $('prog').innerHTML = LINES.map((l) => {
    const n = l.s.filter((s) => visited.has(l.id + ':' + s.c)).length;
    return `<div class="pr" style="--c:${l.c}"><span>${esc(l.name)}</span><span class="bar"><i style="width:${(n / l.s.length) * 100}%"></i></span><span class="n">${n}/${l.s.length}</span></div>`;
  }).join('');
  const seen = new Set(),
    st = [];
  myR
    .slice()
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .forEach((r) => {
      const k = r.line + ':' + r.code;
      if (!seen.has(k) && st.length < 12) {
        seen.add(k);
        st.push(r);
      }
    });
  $('stamps').innerHTML = st.length
    ? st
        .map(
          (r, i) =>
            `<div class="stamp" style="--c:${(LBY[r.line] || LINES[0]).c};--r:${(i % 2 ? 1 : -1) * (4 + (i % 5) * 2)}deg">${esc(r.st)}<br>${esc(r.code)}</div>`
        )
        .join('')
    : '<span class="small">รีวิวสถานีแรกเพื่อรับตราประทับ</span>';
}
export function renderAll() {
  drawClipLbl();
  drawMission();
  renderNet();
  renderWall();
  renderStWall();
  renderPass();
  if ($('dock').classList.contains('arrived')) arrive();
}
