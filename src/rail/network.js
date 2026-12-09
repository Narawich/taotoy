import { CHARS, LINES } from '../data.js';
import {
  $,
  CHARINNER,
  L,
  NH,
  NW,
  PADT,
  PADX,
  S,
  beep,
  busy,
  esc,
  mid,
  pathSet,
  reviews,
  saveLocal,
  set_busy,
  set_pathSet,
  set_zoom,
  zoom,
} from '../core.js';
import { hideSheet, showSheet } from '../ui/sheets.js';
import { drawSign, showDock } from './dock.js';
import { openStation } from '../station.js';
import { faceOK } from '../account.js';

export let pinchAt;

/* line */
export function setLineColor() {
  const l = L();
  document.documentElement.style.setProperty('--lc', l.c);
  document.documentElement.style.setProperty('--lci', l.id === 'yellow' ? '#141414' : '#fff');
  $('lineSys').textContent = l.sys;
  $('lineName').textContent = l.name;
  $('lineEnds').textContent = `${l.s[0].t} ↔ ${l.s[l.s.length - 1].t} · ${l.s.length} สถานี`;
}
export function renderLines() {
  $('lines').innerHTML = LINES.map(
    (l) =>
      `<button style="--c:${l.c}" data-l="${l.id}" aria-pressed="${l.id === S.line}"><i></i><div><b>${esc(l.name)}</b><span>${esc(l.s[0].t)} ↔ ${esc(l.s[l.s.length - 1].t)} · ${l.s.length} สถานี</span></div></button>`
  ).join('');
}
export function pickLine(id) {
  S.line = id;
  S.pos = mid(L());
  S.last = null;
  set_pathSet(new Set());
  saveLocal();
  setLineColor();
  renderNet();
  showDock(false);
  $('rollLbl').textContent = 'แตะเพื่อทอย';
  $('result').innerHTML = `${S.dice} ลูก · เริ่มที่สถานีกลาง <em>${esc(L().s[S.pos].t)}</em>`;
  setTimeout(centerNet, 60);
}
/* network map */
export function reviewedSet(lid) {
  const m = {};
  reviews.forEach((r) => {
    if (r.line === lid) m[r.code] = (m[r.code] || 0) + 1;
  });
  return m;
}
export function renderNet() {
  const cur = L(),
    rv = reviewedSet(cur.id),
    others = LINES.filter((l) => l.id !== cur.id),
    pts = (l) => l.s.map((s) => s.x + ',' + s.y).join(' ');
  const ixKey = {};
  LINES.forEach((l) =>
    l.s.forEach((s) => {
      const k = s.x + ',' + s.y;
      (ixKey[k] = ixKey[k] || new Set()).add(l.id);
    })
  );
  let h = `<svg viewBox="0 0 ${NW} ${NH}" id="nsvg" role="img" aria-label="แผนที่รถไฟฟ้ากรุงเทพฯ"><path class="river" d="M290 0C320 150 395 300 415 440S418 640 425 750S470 820 505 845S610 900 640 990S590 1080 560 1100"/><text class="rlab" x="300" y="90" transform="rotate(70 300 90)">แม่น้ำเจ้าพระยา</text>`;
  h += others
    .map((l) => `<polyline class="ln off" data-l="${l.id}" points="${pts(l)}" stroke="${l.c}" stroke-width="6"/>`)
    .join('');
  h += `<polyline class="ln" points="${pts(cur)}" stroke="${cur.c}" stroke-width="14"/>`;
  h += Object.entries(ixKey)
    .filter(([k, v]) => v.size > 1)
    .map(([k]) => {
      const [x, y] = k.split(',');
      return `<circle class="ix" cx="${x}" cy="${y}" r="9"/>`;
    })
    .join('');
  const m = mid(cur);
  h += cur.s
    .map((s, i) => {
      const p = cur.s[i - 1] || cur.s[i + 1],
        hz = Math.abs(s.x - p.x) > Math.abs(s.y - p.y);
      const dn = hz && i % 2 === 1,
        lx = hz ? s.x + (dn ? 2 : 4) : s.x + 14,
        ly = hz ? (dn ? s.y + 20 : s.y - 13) : s.y + 5,
        tr = hz ? ` transform="rotate(${dn ? 38 : -38} ${lx} ${ly})"` : '';
      return `<circle class="sd" id="sd${i}" cx="${s.x}" cy="${s.y}" r="${i === m ? 9 : 7}" stroke="${cur.c}" stroke-width="${i === m ? 6 : 4}"${pathSet.has(i) ? ` style="fill:${cur.c}"` : ''}/>${rv[s.c] ? `<g transform="translate(${s.x - 22} ${s.y - 26})"><rect width="18" height="16" rx="4" fill="#ffd84a" stroke="#141414" stroke-width="1"/><text class="rv2" x="9" y="12" text-anchor="middle">${rv[s.c]}</text></g>` : ''}<text class="lb${i === S.pos ? ' here' : ''}" data-li="${i}" x="${lx}" y="${ly}"${tr}>${esc(s.t)}</text><circle class="hit" data-i="${i}" cx="${s.x}" cy="${s.y}" r="18"/>`;
    })
    .join('');
  h += `<g id="ntok" style="transform:translate(${cur.s[S.pos].x}px,${cur.s[S.pos].y}px)"><svg x="${faceOK() ? -38 : -24}" y="${faceOK() ? -98 : -66}" width="${faceOK() ? 76 : 48}" height="${faceOK() ? 94 : 59}" viewBox="0 0 60 74">${CHARINNER(CHARS[S.ch].c, faceOK())}</svg></g></svg>`;
  $('canvas').innerHTML = h;
  applyZoom(false);
  drawSign();
}
export function placeNet(hop) {
  const s = L().s[S.pos],
    t = $('ntok');
  drawSign();
  if (!t) return;
  t.style.transform = `translate(${s.x}px,${s.y}px)`;
  if (hop) {
    t.classList.remove('hop');
    void t.getBoundingClientRect();
    t.classList.add('hop');
  }
  document.querySelectorAll('#canvas .lb').forEach((e) => e.classList.toggle('here', +e.dataset.li === S.pos));
  if (pathSet.has(S.pos)) {
    const c = $('sd' + S.pos);
    if (c) c.style.fill = L().c;
  }
}
export function applyZoom(center = true) {
  const sv = $('nsvg');
  if (!sv) return;
  sv.style.width = NW * zoom + 'px';
  if (center) setTimeout(centerNet, 270);
}
export function centerNet(smooth = true) {
  const n = $('net'),
    s = L().s[S.pos],
    k = zoom;
  const dockH = $('dock').offsetHeight;
  const visTop = 70,
    visH = Math.max(120, n.clientHeight - dockH - 20 - visTop);
  n.scrollTo({
    left: PADX + s.x * k - n.clientWidth / 2,
    top: PADT + s.y * k - (visTop + visH / 2) + 30,
    behavior: smooth ? 'smooth' : 'auto',
  });
}

export function init() {
  $('lineBtn').addEventListener('click', () => {
    if (busy) return;
    renderLines();
    showSheet('shLine');
  });
  $('lines').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    hideSheet('shLine');
    pickLine(b.dataset.l);
  });
  $('randLine').addEventListener('click', () => {
    if (busy) return;
    set_busy(true);
    let n = 0;
    const total = 12 + Math.floor(Math.random() * LINES.length);
    const t = setInterval(() => {
      const l = LINES[n % LINES.length];
      document.documentElement.style.setProperty('--lc', l.c);
      $('lineSys').textContent = l.sys;
      $('lineName').textContent = l.name;
      $('lineEnds').textContent = 'กำลังสุ่มสาย...';
      beep(380 + n * 18, 0.04, 0.05);
      n++;
      if (n > total) {
        clearInterval(t);
        set_busy(false);
        beep(880, 0.15);
        pickLine(l.id);
      }
    }, 95);
  });
  $('zIn').addEventListener('click', () => {
    set_zoom(Math.min(2, +(zoom + 0.25).toFixed(2)));
    applyZoom();
  });
  $('zOut').addEventListener('click', () => {
    set_zoom(Math.max(0.4, +(zoom - 0.25).toFixed(2)));
    applyZoom();
  });
  $('zMe').addEventListener('click', () => centerNet());
  /* ซูมแผนที่ด้วย 2 นิ้ว: ซูมเฉพาะแผนที่ ไม่ให้เบราว์เซอร์ซูม/ปัดหน้าเว็บ และไม่นับเป็นการแตะสถานี */
  pinchAt = 0;
  (() => {
    const n = $('net'),
      cv = $('canvas');
    let P = null,
      raf = 0;
    const mid = (t) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 }),
      gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY),
      clampZ = (z) => Math.max(0.4, Math.min(2.5, z));
    /* ระหว่างบีบนิ้วใช้ transform (ลื่น ไม่วาดแผนที่ใหม่) แล้วค่อยปรับขนาดจริงตอนปล่อยนิ้ว */
    const draw = () => {
      raf = 0;
      if (!P) return;
      const s = clampZ(P.z * P.r) / P.z;
      cv.style.transformOrigin = `${P.fx}px ${P.fy}px`;
      cv.style.transform = `translate(${P.m.x - P.m0.x}px,${P.m.y - P.m0.y}px) scale(${s})`;
    };
    const commit = (z0, z, fx, fy, sx, sy) => {
      const sv = $('nsvg');
      if (!sv) return;
      const a = sv.getBoundingClientRect(),
        c = cv.getBoundingClientRect(),
        ox = a.left - c.left,
        oy = a.top - c.top,
        ux = (fx - ox) / z0,
        uy = (fy - oy) / z0;
      set_zoom(+z.toFixed(3));
      sv.style.transition = 'none';
      applyZoom(false);
      void sv.getBoundingClientRect();
      n.scrollLeft = ox + ux * zoom - sx;
      n.scrollTop = oy + uy * zoom - sy;
      requestAnimationFrame(() => {
        sv.style.transition = '';
      });
    };
    n.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          const m = mid(e.touches),
            r = n.getBoundingClientRect();
          P = {
            d: gap(e.touches),
            z: zoom,
            r: 1,
            m0: m,
            m,
            px: m.x - r.left,
            py: m.y - r.top,
            fx: n.scrollLeft + m.x - r.left,
            fy: n.scrollTop + m.y - r.top,
          };
          cv.style.willChange = 'transform';
          pinchAt = Date.now();
        }
      },
      { passive: false }
    );
    n.addEventListener(
      'touchmove',
      (e) => {
        if (P && e.touches.length === 2) {
          e.preventDefault();
          P.r = gap(e.touches) / P.d;
          P.m = mid(e.touches);
          pinchAt = Date.now();
          if (!raf) raf = requestAnimationFrame(draw);
        }
      },
      { passive: false }
    );
    n.addEventListener(
      'touchend',
      (e) => {
        if (P && e.touches.length < 2) {
          const p = P;
          P = null;
          if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          }
          cv.style.transform = '';
          cv.style.transformOrigin = '';
          cv.style.willChange = '';
          commit(p.z, clampZ(p.z * p.r), p.fx, p.fy, p.px + (p.m.x - p.m0.x), p.py + (p.m.y - p.m0.y));
          pinchAt = Date.now();
        }
      },
      { passive: true }
    );
    n.addEventListener(
      'touchcancel',
      () => {
        if (P) {
          P = null;
          cv.style.transform = '';
          cv.style.willChange = '';
        }
      },
      { passive: true }
    );
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) =>
      n.addEventListener(t, (e) => e.preventDefault(), { passive: false })
    );
    n.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        const r = n.getBoundingClientRect(),
          px = e.clientX - r.left,
          py = e.clientY - r.top;
        commit(zoom, clampZ(zoom * Math.exp(-e.deltaY * 0.01)), n.scrollLeft + px, n.scrollTop + py, px, py);
      },
      { passive: false }
    );
  })();
  $('canvas').addEventListener('click', (e) => {
    if (busy || Date.now() - pinchAt < 450) return;
    const c = e.target.closest('.hit');
    if (c) {
      openStation(S.line, +c.dataset.i);
      return;
    }
    const ln = e.target.closest('.ln.off');
    if (ln) pickLine(ln.dataset.l);
  });
}
