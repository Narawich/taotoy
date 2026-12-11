import { LBY, LINES } from '../data.js';
import { S, dayKey, isToday, mid, mine, okUrl, reviews, trips } from '../core.js';
import { PIPS, baht, wallet } from '../rail/dock.js';
import { ppOf, priceTxt } from '../reviews/form.js';
import { parseMenus } from '../reviews/menu.js';
import { faceOK, maskName, nameCache, resolveNames } from '../account.js';
import { castImgs, charImg, gMember, groupOfTrip } from '../trip.js';

export let ENC, story, stRaf, recDest, recBlob, recExt, recBusy, thSeg;

export function set_ENC(v) {
  return (ENC = v);
}
export function set_story(v) {
  return (story = v);
}
export function set_stRaf(v) {
  return (stRaf = v);
}
export function set_recDest(v) {
  return (recDest = v);
}
export function set_recBlob(v) {
  return (recBlob = v);
}
export function set_recExt(v) {
  return (recExt = v);
}
export function set_recBusy(v) {
  return (recBusy = v);
}

/* story video (9:16) */
export const CW = 720,
  CH = 1280;
export const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3));
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function tx(c, s, x, y, size, col, align = 'center', w = 500, font = 'Mitr') {
  c.font = `${w} ${size}px ${font},"IBM Plex Sans Thai",sans-serif`;
  c.fillStyle = col;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.fillText(s, x, y);
}
export function wrap(c, s, maxW, maxL) {
  const words = thSeg ? [...thSeg.segment(String(s))].map((x) => x.segment) : String(s).split(/(\s+)/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (w === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    const t = cur + w;
    if (c.measureText(t).width > maxW && cur) {
      lines.push(cur.trim());
      cur = w.trimStart();
    } else cur = t;
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > maxL) {
    lines.length = maxL;
    lines[maxL - 1] = lines[maxL - 1].replace(/.{0,2}$/, '') + '…';
  }
  return lines;
}
export function wtx(c, s, x, y, size, col, maxW, maxL, lh = 1.25, align = 'center', w = 500, font = 'Mitr') {
  c.font = `${w} ${size}px ${font},"IBM Plex Sans Thai",sans-serif`;
  const ls = wrap(c, s, maxW, maxL);
  ls.forEach((l, i) => tx(c, l, x, y + i * size * lh, size, col, align, w, font));
  return ls.length * size * lh;
}
export function rnd(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export function drawDie(c, x, y, sz, v, rot) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.shadowColor = 'rgba(0,0,0,.25)';
  c.shadowBlur = 24;
  c.shadowOffsetY = 10;
  rr(c, -sz / 2, -sz / 2, sz, sz, sz * 0.18);
  c.fillStyle = '#fff';
  c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = v === 1 ? '#e4002b' : '#141414';
  const g = sz * 0.27,
    r = sz * 0.09;
  PIPS[v].forEach((i) => {
    const cx = ((i % 3) - 1) * g,
      cy = (Math.floor(i / 3) - 1) * g;
    c.beginPath();
    c.arc(cx, cy, v === 1 ? r * 1.5 : r, 0, 7);
    c.fill();
  });
  c.restore();
}
export function stars(n) {
  n = clamp(+n || 0, 0, 5);
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}
export function loadImg(src) {
  return new Promise((res) => {
    if (!okUrl(src)) return res(null);
    const im = new Image();
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
export function loadVid(src) {
  return new Promise((res) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) v.crossOrigin = 'anonymous';
    let ok = false;
    const to = setTimeout(() => res(null), 12000);
    v.onloadeddata = async () => {
      if (ok) return;
      ok = true;
      clearTimeout(to);
      try {
        await v.play();
        v.pause();
        v.currentTime = 0;
      } catch (e) {}
      try {
        const t = document.createElement('canvas');
        t.width = t.height = 8;
        const g = t.getContext('2d');
        g.drawImage(v, 0, 0, 8, 8);
        g.getImageData(0, 0, 1, 1);
      } catch (e) {
        return res(null);
      }
      res({ v, src, dur: isFinite(v.duration) ? v.duration : 4 });
    };
    v.onerror = () => {
      clearTimeout(to);
      res(null);
    };
    v.src = src;
    v.load();
  });
}
export function cover(c, im, x, y, w, h) {
  const k = Math.max(w / im.width, h / im.height),
    iw = im.width * k,
    ih = im.height * k;
  c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
export function tripPath(t) {
  const l = LBY[t.line];
  if (t.path && t.path.length) return t.path;
  let a = l.s.findIndex((x) => x.t === t.from),
    b = l.s.findIndex((x) => x.c === t.code);
  if (a < 0) a = mid(l);
  if (b < 0) b = a;
  const p = [];
  const d = b >= a ? 1 : -1;
  for (let i = a; i !== b + d; i += d) p.push(i);
  return p;
}
export async function buildSeg(trip, revs, opt) {
  const l = LBY[trip.line],
    path = tripPath(trip),
    vals = trip.vals && trip.vals.length ? trip.vals : [trip.roll],
    to = l.s[path[path.length - 1]],
    steps = path.length - 1;
  const ep = Math.max(
    1,
    trips
      .slice()
      .sort((a, b) => a.ts - b.ts)
      .findIndex((x) => x.id === trip.id) + 1 || trips.length
  );
  const imgs = await Promise.all(revs.map((r) => loadImg((r.photos || [])[0])));
  await resolveNames(revs.map((r) => r.by));
  const grp = groupOfTrip(trip),
    cast = grp ? await castImgs(grp) : [await charImg(S.ch, faceOK())],
    ch = cast[0];
  function drawCast(c, x, y, w, h, t) {
    for (let j = Math.min(cast.length, 6) - 1; j >= 1; j--) {
      const im = cast[j];
      if (!im) continue;
      const side = j % 2 ? -1 : 1,
        row = Math.ceil(j / 2),
        s = 0.78,
        dx = side * row * w * 0.46,
        dy = -row * h * 0.07 + Math.sin(t * 11 + j * 1.7) * 5;
      c.drawImage(im, x + dx + (w * (1 - s)) / 2, y + dy + h * (1 - s), w * s, h * s);
    }
    if (ch) c.drawImage(ch, x, y, w, h);
  }
  const whoName = (r) => {
    const m = grp && gMember(grp, r.by);
    return m ? m.nick : maskName(nameCache[r.by]);
  };
  const light = l.id === 'yellow';
  const onC = light ? '#141414' : '#fff';
  const isPin = trip.kind === 'pin';
  const T = {
    intro: opt.first ? 1.6 : 0,
    dice: isPin ? 0 : 2.2,
    walk: isPin ? 2.6 : 1 + steps * 0.42,
    arrive: 2.6,
    rv: 3.4,
    out: 2.2,
  };
  const W = null;
  T.sum = 0;
  T.out = 0;
  const t1 = T.intro,
    t2 = t1 + T.dice,
    t3 = t2 + T.walk,
    t4 = t3 + T.arrive,
    t5 = t4 + revs.length * T.rv,
    tS = t5 + T.sum,
    dur = tS + T.out;
  const vis = [
    ...new Set(path.flatMap((i) => [i - 2, i - 1, i, i + 1, i + 2]).filter((i) => i >= 0 && i < l.s.length)),
  ];
  const xs = vis.map((i) => l.s[i].x),
    ys = vis.map((i) => l.s[i].y),
    bx0 = Math.min(...xs),
    bx1 = Math.max(...xs),
    by0 = Math.min(...ys),
    by1 = Math.max(...ys);
  let dsum = 0;
  for (let i = 1; i < l.s.length; i++) dsum += Math.hypot(l.s[i].x - l.s[i - 1].x, l.s[i].y - l.s[i - 1].y);
  const k = clamp(78 / (dsum / Math.max(1, l.s.length - 1)), 0.8, 6);
  let ox = 0,
    oy = 0;
  const P = (i) => [ox + l.s[i].x * k, oy + l.s[i].y * k];
  const cues = [];
  if (isPin) {
    cues.push(
      { t: t2 + 0.15, f: 500, d: 0.12 },
      { t: t2 + 0.75, f: 880, d: 0.08 },
      { t: t2 + 1.3, f: 1320, d: 0.1 },
      { t: t2 + 1.45, f: 1760, d: 0.18 }
    );
  } else
    for (let t = t1 + 0.1; t < t1 + 1.3; t += 0.08) cues.push({ t, f: 300 + Math.random() * 300, d: 0.03, v: 0.04 });
  cues.push({ t: t1 + 1.3, f: 880, d: 0.15 });
  for (let i = 1; i <= steps; i++) cues.push({ t: t2 + 0.4 + i * 0.42, f: 520 + i * 25, d: 0.05, v: 0.06 });
  cues.push({ t: t3, f: 880, d: 0.12 }, { t: t3 + 0.13, f: 1175, d: 0.2 });
  revs.forEach((r, i) => cues.push({ t: t4 + i * T.rv + 0.1, f: 660, d: 0.08 }));
  if (W) {
    cues.push({ t: t5 + 0.25, f: 600, d: 0.06 }, { t: t5 + 0.5, f: 600, d: 0.06 });
    if (W.rem < 0) cues.push({ t: t5 + 0.85, f: 330, d: 0.25, v: 0.12 }, { t: t5 + 1.1, f: 220, d: 0.4, v: 0.12 });
    else cues.push({ t: t5 + 0.85, f: 880, d: 0.12 }, { t: t5 + 1, f: 1320, d: 0.2 });
  }
  const mis = trip.mission || (S.last && S.last.id === trip.id && S.mission ? S.mission.m : ''),
    bud = trip.budget != null ? trip.budget : S.last && S.last.id === trip.id && S.mission ? S.mission.b : null;
  function foot(c, col) {
    tx(c, '#เต๋าทอย', CW / 2, CH - 48, 26, col, 'center', 500);
  }
  function draw(c, t) {
    c.save();
    c.clearRect(0, 0, CW, CH);
    if (t < t1) {
      const u = t / T.intro;
      c.fillStyle = l.c;
      c.fillRect(0, 0, CW, CH);
      c.globalAlpha = 0.18;
      c.fillStyle = onC;
      for (let i = 0; i < 9; i++) {
        c.fillRect(0, 180 + i * 130, CW, 10);
        for (let j = 0; j < 7; j++) {
          c.beginPath();
          c.arc(((j * 120 + t * 260 + i * 60) % (CW + 120)) - 60, 185 + i * 130, 16, 0, 7);
          c.fill();
        }
      }
      c.globalAlpha = 1;
      const s = 0.6 + 0.4 * ease(u * 2);
      c.translate(CW / 2, 600);
      c.scale(s, s);
      tx(c, 'ทอยเต๋า', 0, -60, 120, onC, 'center', 600);
      tx(c, 'ตะลุยกิน', 0, 80, 130, onC, 'center', 600);
      rr(c, -110, 130, 220, 70, 35);
      c.fillStyle = onC;
      c.fill();
      tx(c, 'EP.' + ep, 0, 180, 46, l.c, 'center', 600);
      tx(
        c,
        new Date(trip.ts).toLocaleDateString('th-TH', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        0,
        270,
        32,
        onC,
        'center',
        400,
        'IBM Plex Sans Thai'
      );
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = ease((u - 0.4) * 3);
      rr(c, CW / 2 - 260, 880, 520, 90, 45);
      c.fillStyle = light ? '#fff' : 'rgba(0,0,0,.25)';
      c.fill();
      tx(
        c,
        grp ? 'ทริป ' + grp.name : opt.count > 1 ? `${opt.count} สถานีในวันเดียว` : l.name,
        CW / 2,
        940,
        44,
        onC,
        'center',
        500
      );
      if (grp && cast.length > 1) {
        const n = Math.min(cast.length, 6),
          w = 96,
          gap = 104;
        cast.slice(0, n).forEach((im, j) => {
          if (im)
            c.drawImage(im, CW / 2 + (j - (n - 1) / 2) * gap - w / 2, 1000 + Math.sin(t * 8 + j) * 6, w, (w * 74) / 60);
        });
      }
      c.globalAlpha = 1;
      foot(c, onC);
    } else if (t < t2) {
      const u = t - t1;
      c.fillStyle = '#f4f4f1';
      c.fillRect(0, 0, CW, CH);
      tx(c, opt.count > 1 ? `ตาที่ ${opt.idx + 1} · ทอยเต๋า!` : 'ทอยลูกเต๋า!', CW / 2, 240, 68, '#141414', 'center', 600);
      if (opt.count > 1) {
        rr(c, CW / 2 - 230, 300, 460, 64, 32);
        c.fillStyle = l.c;
        c.fill();
        tx(c, l.name, CW / 2, 344, 32, onC, 'center', 500);
      }
      const rolling = u < 1.3,
        n = vals.length,
        sz = n > 2 ? 170 : 210,
        gap = sz + 40;
      const r = rnd(Math.floor(u * 12) + 7);
      vals.forEach((v, i) => {
        const x = CW / 2 + (i - (n - 1) / 2) * gap,
          y = 560 + (rolling ? Math.sin(u * 30 + i) * 30 : 0);
        drawDie(c, x, y, sz, rolling ? 1 + Math.floor(r() * 6) : v, rolling ? Math.sin(u * 25 + i * 2) * 0.5 : 0);
      });
      if (!rolling) {
        const p = ease((u - 1.3) * 4);
        c.save();
        c.translate(CW / 2, 880);
        c.scale(0.5 + 0.5 * p, 0.5 + 0.5 * p);
        tx(c, `ได้ ${trip.roll} แต้ม!`, 0, 0, 110, l.id === 'yellow' ? '#b38600' : l.c, 'center', 600);
        c.restore();
        c.globalAlpha = p;
        const dirTo = path.length > 1 ? (path[1] < path[0] ? l.s[0].t : l.s[l.s.length - 1].t) : to.t;
        wtx(c, 'ไปทาง ' + dirTo, CW / 2, 990, 44, '#141414', 620, 2);
        c.globalAlpha = 1;
      }
      foot(c, '#62656b');
    } else if (t < t3 && isPin) {
      const u = t - t2;
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, CW, CH);
      rr(c, 40, 60, CW - 80, 96, 48);
      c.fillStyle = l.c;
      c.fill();
      tx(c, l.name, CW / 2, 124, 44, onC, 'center', 500);
      ox = CW / 2 - to.x * k;
      oy = 600 - to.y * k;
      c.save();
      c.beginPath();
      c.rect(0, 180, CW, 810);
      c.clip();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = l.c;
      c.lineWidth = 18;
      c.beginPath();
      l.s.forEach((s, i) => {
        const [x, y] = P(i);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
      const di = path[0];
      l.s.forEach((s2, i) => {
        const [x, y] = P(i);
        c.beginPath();
        c.arc(x, y, i === di ? 14 : 10, 0, 7);
        c.fillStyle = i === di && u > 0.8 ? l.c : '#fff';
        c.fill();
        c.lineWidth = 6;
        c.strokeStyle = l.c;
        c.stroke();
        if (i !== di) {
          c.font = '500 22px "IBM Plex Sans Thai"';
          c.lineWidth = 6;
          c.strokeStyle = '#fff';
          c.textAlign = 'left';
          c.strokeText(s2.t, x + 20, y + 8);
          tx(c, s2.t, x + 20, y + 8, 22, '#8a8d92', 'left', 500, 'IBM Plex Sans Thai');
        }
      });
      const [px, py] = P(di);
      for (let r2 = 0; r2 < 3; r2++) {
        const q = clamp((u - 0.75 - r2 * 0.18) / 0.9, 0, 1);
        if (q > 0 && q < 1) {
          c.beginPath();
          c.arc(px, py, 20 + q * 150, 0, 7);
          c.lineWidth = 8 * (1 - q);
          c.strokeStyle = l.c;
          c.globalAlpha = 1 - q;
          c.stroke();
          c.globalAlpha = 1;
        }
      }
      const dp = clamp(u / 0.75, 0, 1),
        bo = dp < 1 ? (1 - ease(dp)) * -520 : Math.sin(clamp((u - 0.75) / 0.3, 0, 1) * Math.PI) * -26;
      c.save();
      c.translate(px, py + bo);
      c.fillStyle = '#e4002b';
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-34, -46, -34, -92, 0, -92);
      c.bezierCurveTo(34, -92, 34, -46, 0, 0);
      c.fill();
      c.beginPath();
      c.arc(0, -62, 13, 0, 7);
      c.fillStyle = '#fff';
      c.fill();
      c.restore();
      const cq = clamp((u - 1.2) / 0.5, 0, 1);
      if (cq > 0 && ch) {
        c.save();
        c.translate(px - 80, py - 40);
        c.rotate((1 - ease(cq)) * -6);
        const sc = ease(cq) * (1 + Math.sin(cq * Math.PI) * 0.25);
        c.scale(sc, sc);
        drawCast(c, -60, -140, 120, 148, u);
        c.restore();
        const rs = rnd(7);
        for (let i = 0; i < 14; i++) {
          const a = rs() * 7,
            dd = 40 + cq * 120 * rs();
          c.globalAlpha = 1 - cq;
          c.fillStyle = ['#ffd84a', l.c, '#ff5c8a'][i % 3];
          c.beginPath();
          c.arc(px - 80 + Math.cos(a) * dd, py - 90 + Math.sin(a) * dd, 6, 0, 7);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      c.restore();
      rr(c, 40, 1010, CW - 80, 200, 32);
      c.fillStyle = '#141414';
      c.fill();
      tx(c, 'ปักหมุด · วาร์ปมาที่', CW / 2, 1070, 32, '#ffd84a', 'center', 500);
      wtx(c, to.t, CW / 2, 1150, 62, '#fff', CW - 140, 1);
    } else if (t < t3) {
      const u = t - t2;
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, CW, CH);
      rr(c, 40, 60, CW - 80, 96, 48);
      c.fillStyle = l.c;
      c.fill();
      tx(c, l.name, CW / 2, 124, 44, onC, 'center', 500);
      {
        const p0 = clamp((u - 0.4) / 0.42, 0, steps),
          i0 = Math.floor(p0),
          f0 = ease((p0 - i0) * 1.4),
          A = l.s[path[i0]],
          B = l.s[path[Math.min(i0 + 1, steps)]];
        ox = CW / 2 - (A.x + (B.x - A.x) * f0) * k;
        oy = 600 - (A.y + (B.y - A.y) * f0) * k;
      }
      c.save();
      c.beginPath();
      c.rect(0, 180, CW, 810);
      c.clip();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = l.c;
      c.lineWidth = 18;
      c.beginPath();
      l.s.forEach((s, i) => {
        const [x, y] = P(i);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
      const p = clamp((u - 0.4) / 0.42, 0, steps),
        pi = Math.floor(p),
        pf = ease((p - pi) * 1.4);
      const done = new Set(path.slice(0, pi + 1));
      l.s.forEach((s, i) => {
        const [x, y] = P(i);
        c.beginPath();
        c.arc(x, y, i === path[0] || i === path[path.length - 1] ? 14 : 10, 0, 7);
        c.fillStyle = done.has(i) ? l.c : '#fff';
        c.fill();
        c.lineWidth = 6;
        c.strokeStyle = l.c;
        c.stroke();
      });
      const [ax, ay] = P(path[pi]),
        [bx, by] = P(path[Math.min(pi + 1, steps)]),
        hx = ax + (bx - ax) * pf,
        hy = ay + (by - ay) * pf - Math.sin(pf * Math.PI) * 28;
      [path[0], path[path.length - 1]].forEach((i, j) => {
        const [x, y] = P(i);
        c.font = '600 26px Mitr';
        const w = c.measureText(l.s[i].t).width + 28;
        rr(c, x - w / 2, y + 24, w, 46, 23);
        c.fillStyle = j ? '#ffd84a' : '#141414';
        c.fill();
        tx(c, l.s[i].t, x, y + 56, 26, j ? '#141414' : '#fff', 'center', 600);
      });
      l.s.forEach((s2, i) => {
        if (i === path[0] || i === path[path.length - 1]) return;
        const [x, y] = P(i);
        c.font = '500 22px "IBM Plex Sans Thai"';
        c.lineWidth = 6;
        c.strokeStyle = '#fff';
        c.textAlign = 'left';
        c.strokeText(s2.t, x + 20, y + 8);
        tx(c, s2.t, x + 20, y + 8, 22, done.has(i) ? '#141414' : '#8a8d92', 'left', 500, 'IBM Plex Sans Thai');
      });
      drawCast(c, hx - 60, hy - 150, 120, 148, u);
      c.restore();
      const cur = l.s[path[Math.min(pi + (pf > 0.5 ? 1 : 0), steps)]];
      rr(c, 40, 1010, CW - 80, 200, 32);
      c.fillStyle = '#141414';
      c.fill();
      tx(c, `ก้าวที่ ${Math.min(steps, pi + (pf > 0.5 ? 1 : 0))} / ${steps}`, CW / 2, 1070, 32, '#bbbbbb', 'center', 500);
      wtx(c, cur.t, CW / 2, 1150, 62, '#fff', CW - 140, 1);
    } else if (t < t4) {
      const u = t - t3;
      c.fillStyle = l.c;
      c.fillRect(0, 0, CW, CH);
      const r = rnd(42);
      for (let i = 0; i < 70; i++) {
        const x = r() * CW,
          sp = 200 + r() * 400,
          y = (r() * -400 + u * sp) % (CH + 100);
        c.save();
        c.translate(x, y);
        c.rotate(u * 3 + i);
        c.fillStyle = ['#ffd84a', '#fff', '#ff5c8a', '#4fc3f7'][i % 4];
        c.fillRect(-8, -4, 16, 8);
        c.restore();
      }
      const p = ease(u * 2.5);
      tx(c, 'ถึงแล้ว!', CW / 2, 250, 64, onC, 'center', 500);
      c.save();
      c.translate(CW / 2, 0);
      c.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
      const h = wtx(c, to.t, 0, 430, to.t.length > 10 ? 96 : 130, onC, 600, 2, 1.1, 'center', 600);
      c.restore();
      tx(c, `${to.e} · ${to.c}`, CW / 2, 430 + Math.max(130, h) + 20, 34, onC, 'center', 400, 'IBM Plex Sans Thai');
      if (mis || bud != null) {
        c.globalAlpha = ease((u - 0.6) * 3);
        rr(c, 50, 800, CW - 100, 300, 32);
        c.fillStyle = '#fff';
        c.fill();
        let y = 870;
        if (bud != null) {
          tx(c, 'งบต่อคน', CW / 2, y, 30, '#62656b', 'center', 400, 'IBM Plex Sans Thai');
          tx(c, bud + ' ฿', CW / 2, y + 80, 86, '#141414', 'center', 600);
          y += 150;
        }
        if (mis)
          wtx(
            c,
            'ภารกิจ: ' + mis,
            CW / 2,
            y + (bud != null ? 0 : 40),
            34,
            '#141414',
            CW - 160,
            bud != null ? 2 : 5,
            1.3,
            'center',
            400,
            'IBM Plex Sans Thai'
          );
        c.globalAlpha = 1;
      }
      foot(c, onC);
    } else if (t < t5) {
      const i = Math.floor((t - t4) / T.rv),
        u = t - t4 - i * T.rv,
        r = revs[i],
        im = imgs[i];
      c.fillStyle = '#e9e1d3';
      c.fillRect(0, 0, CW, CH);
      c.fillStyle = 'rgba(0,0,0,.05)';
      for (let j = 0; j < 160; j++) {
        const rr2 = rnd(j + 9);
        c.fillRect(rr2() * CW, rr2() * CH, 3, 3);
      }
      tx(c, `รีวิว ${i + 1}/${revs.length} · สถานี${to.t}`, CW / 2, 120, 36, '#141414', 'center', 500);
      const chH = im ? 920 : 600,
        p = ease(u * 2.2),
        cw = 600,
        cx = 60,
        cy = (im ? 200 : 330) + (1 - p) * 900;
      c.save();
      c.translate(CW / 2, cy + 460);
      c.rotate((((+r.r || 0) * Math.PI) / 180) * (0.4 + 0.6 * p));
      c.translate(-CW / 2, -(cy + 460));
      c.shadowColor = 'rgba(0,0,0,.28)';
      c.shadowBlur = 30;
      c.shadowOffsetY = 16;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + cw, cy);
      c.lineTo(cx + cw, cy + chH);
      for (let zx = cx + cw; zx > cx; zx -= 30) {
        c.lineTo(zx - 15, cy + chH - 15);
        c.lineTo(zx - 30, cy + chH);
      }
      c.closePath();
      c.fillStyle = '#fffdf6';
      c.fill();
      c.shadowColor = 'transparent';
      let y = cy + 40;
      if (im) {
        c.save();
        rr(c, cx + 30, y, cw - 60, 400, 16);
        c.clip();
        cover(c, im, cx + 30, y, cw - 60, 400);
        c.restore();
        y += 440;
      } else y += 20;
      y += wtx(c, r.shop, cx + 40, y + 50, 54, '#1a1a1a', cw - (im ? 80 : 170), 2, 1.15, 'left', 600) + 10;
      tx(c, stars(r.stars), cx + 40, y + 40, 40, '#c2410c', 'left', 400, 'sans-serif');
      if (r.by) tx(c, 'โดย ' + whoName(r), cx + cw - 40, y + 36, 26, '#6b6b6b', 'right', 500, 'IBM Plex Sans Thai');
      y += 60;
      c.setLineDash([12, 10]);
      c.strokeStyle = '#d3cdc1';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(cx + 30, y);
      c.lineTo(cx + cw - 30, y);
      c.stroke();
      c.setLineDash([]);
      y += 24;
      if (r.price != null) {
        tx(c, priceTxt(r), cx + 40, y + 24, 32, '#1a1a1a', 'left', 500);
        y += 56;
      }
      if (r.menu) {
        y +=
          wtx(
            c,
            parseMenus(r.menu)
              .slice(0, 3)
              .map((m) => m.name + (m.score ? ' ' + m.score : ''))
              .join(' · '),
            cx + 40,
            y + 20,
            30,
            '#333',
            cw - 80,
            2,
            1.3,
            'left',
            400,
            'IBM Plex Sans Thai'
          ) + 6;
      }
      if (r.note && y < cy + chH - 60)
        wtx(
          c,
          '“' + r.note + '”',
          cx + 40,
          y + 24,
          30,
          '#1a1a1a',
          cw - 80,
          Math.max(1, Math.floor((cy + chH - 30 - y) / 40)),
          1.3,
          'left',
          400,
          'IBM Plex Sans Thai'
        );
      c.save();
      c.translate(cx + cw - 80, cy + (im ? 500 : 80));
      c.rotate(0.2);
      c.beginPath();
      c.arc(0, 0, 50, 0, 7);
      c.lineWidth = 6;
      c.strokeStyle = l.c;
      c.globalAlpha = 0.85;
      c.stroke();
      tx(c, to.c, 0, 12, 30, l.c, 'center', 600);
      c.restore();
      c.restore();
      foot(c, '#62656b');
    } else if (t < tS) {
      const u = t - t5,
        neg = W.rem < 0;
      c.fillStyle = neg ? '#e4002b' : '#1d9a4a';
      c.fillRect(0, 0, CW, CH);
      tx(c, 'สรุปงบวันนี้', CW / 2, 230, 56, '#fff', 'center', 500);
      [
        ['งบต่อคน', baht(W.b)],
        ['ใช้ไป', baht(W.spent)],
      ].forEach(([a, b2], i) => {
        c.globalAlpha = clamp((u - 0.2 - i * 0.25) * 4, 0, 1);
        rr(c, 80, 300 + i * 120, CW - 160, 96, 24);
        c.fillStyle = 'rgba(255,255,255,.18)';
        c.fill();
        tx(c, a, 120, 362 + i * 120, 38, '#fff', 'left', 400, 'IBM Plex Sans Thai');
        tx(c, b2, CW - 120, 362 + i * 120, 46, '#fff', 'right', 600);
      });
      c.globalAlpha = 1;
      const q = ease((u - 0.8) * 3);
      if (q > 0) {
        c.save();
        c.translate(CW / 2 + (neg && u < 1.6 ? Math.sin(u * 40) * 10 : 0), 780);
        c.rotate(neg ? -0.08 : 0);
        c.scale(0.4 + 0.6 * q, 0.4 + 0.6 * q);
        rr(c, -280, -150, 560, 300, 36);
        c.fillStyle = '#fff';
        c.fill();
        c.lineWidth = 10;
        c.strokeStyle = neg ? '#7a0018' : '#0d5c2b';
        rr(c, -260, -130, 520, 260, 28);
        c.stroke();
        tx(c, neg ? 'ภารกิจติดลบ!' : 'ผ่านงบ!', 0, -35, 64, neg ? '#e4002b' : '#1d9a4a', 'center', 600);
        tx(c, neg ? baht(W.rem) : 'เหลือ ' + baht(W.rem), 0, 75, 84, neg ? '#e4002b' : '#1d9a4a', 'center', 600);
        c.restore();
      }
      if (neg) {
        c.globalAlpha = clamp((u - 1.6) * 3, 0, 1);
        wtx(c, 'ใช้เกินงบไป ' + baht(-W.rem) + ' ต่อคน', CW / 2, 1040, 38, '#fff', CW - 120, 2, 1.3, 'center', 500);
        c.globalAlpha = 1;
      }
      foot(c, '#fff');
    } else {
      const u = t - tS;
      c.fillStyle = '#141414';
      c.fillRect(0, 0, CW, CH);
      const p = ease(u * 2);
      drawDie(c, CW / 2 - 70, 420, 150, 6, -0.2 + (1 - p) * 2);
      drawDie(c, CW / 2 + 90, 450, 150, trip.roll % 6 || 3, 0.25 - (1 - p) * 2);
      c.globalAlpha = p;
      tx(c, 'ตอนหน้า', CW / 2, 700, 60, '#fff', 'center', 500);
      tx(c, 'จะสุ่มไปสถานีไหน?', CW / 2, 790, 64, '#ffd84a', 'center', 600);
      tx(c, `#เต๋าทอย #รีวิวร้านอาหาร`, CW / 2, 960, 32, '#bbb', 'center', 400, 'IBM Plex Sans Thai');
      tx(c, `#${l.sys} #สถานี${to.t.replace(/\s/g, '')}`, CW / 2, 1010, 32, '#bbb', 'center', 400, 'IBM Plex Sans Thai');
      c.globalAlpha = 1;
    }
    c.restore();
  }
  return { dur, draw, cues, name: `ep${ep}-${to.t.replace(/[^\p{L}\p{N}]+/gu, '-')}` };
}
export function walletFor(key) {
  if (key === dayKey(Date.now())) {
    const w = wallet();
    if (w) return w;
  }
  let b = null;
  if (b == null) {
    const t = trips.filter((x) => dayKey(x.ts) === key && mine(x) && x.budget != null).sort((a, c) => a.ts - c.ts)[0];
    b = t ? t.budget : null;
  }
  if (b == null) return null;
  const spent = reviews.filter((r) => dayKey(r.ts) === key && mine(r)).reduce((a, r) => a + (ppOf(r) || 0), 0);
  return { b, spent, rem: b - spent };
}
export function footG(c, col) {
  tx(c, '#เต๋าทอย', CW / 2, CH - 48, 26, col, 'center', 500);
}
export const BRAND = {};
export function buildEnd(W, dayTs, trip, count, GW) {
  if (GW && GW.length) W = null;
  const negN = GW ? GW.filter((x) => x.rem < 0).length : 0;
  const l = LBY[trip.line] || LINES[0],
    to = l.s.find((x) => x.c === trip.code) || l.s[0],
    Ts = GW && GW.length ? 3.2 + GW.length * 0.18 : W ? 3 : 0,
    dur = Ts + 3,
    cues = [
      { t: Ts + 0.35, f: 520, d: 0.08 },
      { t: Ts + 0.55, f: 780, d: 0.08 },
      { t: Ts + 0.9, f: 1040, d: 0.18 },
    ];
  const ttl = isToday(dayTs)
    ? 'สรุปงบวันนี้'
    : 'สรุปงบวันที่ ' + new Date(dayTs).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  if (GW && GW.length) {
    GW.forEach((m, i) => cues.push({ t: 0.25 + i * 0.18, f: 600 + i * 40, d: 0.06 }));
    const tq = 0.5 + GW.length * 0.18;
    if (negN) cues.push({ t: tq, f: 330, d: 0.25, v: 0.12 }, { t: tq + 0.25, f: 220, d: 0.4, v: 0.12 });
    else cues.push({ t: tq, f: 880, d: 0.12 }, { t: tq + 0.15, f: 1320, d: 0.2 });
  }
  if (W) {
    cues.push({ t: 0.25, f: 600, d: 0.06 }, { t: 0.5, f: 600, d: 0.06 });
    if (W.rem < 0) cues.push({ t: 0.85, f: 330, d: 0.25, v: 0.12 }, { t: 1.1, f: 220, d: 0.4, v: 0.12 });
    else cues.push({ t: 0.85, f: 880, d: 0.12 }, { t: 1, f: 1320, d: 0.2 });
  }
  function draw(c, t) {
    c.save();
    c.clearRect(0, 0, CW, CH);
    if (t < Ts && GW && GW.length) {
      c.fillStyle = negN ? '#c8001f' : '#1d9a4a';
      c.fillRect(0, 0, CW, CH);
      tx(c, isToday(dayTs) ? 'สรุปงบทริปวันนี้' : 'สรุปงบทริป', CW / 2, 190, 56, '#fff', 'center', 500);
      tx(c, 'งบคนละ ' + baht(GW[0].b), CW / 2, 250, 32, 'rgba(255,255,255,.88)', 'center', 400, 'IBM Plex Sans Thai');
      const rowH = Math.min(112, 660 / GW.length);
      GW.forEach((m, i) => {
        const y = 290 + i * rowH,
          h = rowH - 14;
        c.globalAlpha = clamp((t - 0.2 - i * 0.18) * 4, 0, 1);
        rr(c, 56, y, CW - 112, h, 22);
        c.fillStyle = m.rem < 0 ? '#fff' : 'rgba(255,255,255,.18)';
        c.fill();
        const ah = h - 12,
          aw = (ah * 60) / 74;
        if (m.im) c.drawImage(m.im, 72, y + 6, aw, ah);
        const col = m.rem < 0 ? '#e4002b' : '#fff',
          fs = Math.min(36, h * 0.42);
        tx(c, m.nick, 72 + aw + 14, y + h / 2 + fs * 0.36, fs, col, 'left', 500);
        tx(c, (m.rem < 0 ? '' : 'เหลือ ') + baht(m.rem), CW - 80, y + h / 2 + fs * 0.4, fs * 1.1, col, 'right', 600);
      });
      c.globalAlpha = 1;
      const q = ease((t - 0.5 - GW.length * 0.18) * 3);
      if (q > 0) {
        c.save();
        c.translate(CW / 2 + (negN && q < 1 ? Math.sin(t * 40) * 8 : 0), 1060);
        c.rotate(negN ? -0.06 : 0);
        c.scale(0.5 + 0.5 * q, 0.5 + 0.5 * q);
        rr(c, -270, -72, 540, 144, 30);
        c.fillStyle = '#fff';
        c.fill();
        tx(c, negN ? `ติดลบ ${negN} คน!` : 'ผ่านงบทั้งทริป!', 0, 22, 58, negN ? '#e4002b' : '#1d9a4a', 'center', 600);
        c.restore();
      }
      footG(c, '#fff');
    } else if (t < Ts) {
      const u = t,
        neg = W.rem < 0;
      c.fillStyle = neg ? '#e4002b' : '#1d9a4a';
      c.fillRect(0, 0, CW, CH);
      tx(c, ttl, CW / 2, 230, 56, '#fff', 'center', 500);
      [
        ['งบต่อคน', baht(W.b)],
        ['ใช้ไป' + (count > 1 ? ` (${count} สถานี)` : ''), baht(W.spent)],
      ].forEach(([a, b2], i) => {
        c.globalAlpha = clamp((u - 0.2 - i * 0.25) * 4, 0, 1);
        rr(c, 80, 300 + i * 120, CW - 160, 96, 24);
        c.fillStyle = 'rgba(255,255,255,.18)';
        c.fill();
        tx(c, a, 120, 362 + i * 120, 36, '#fff', 'left', 400, 'IBM Plex Sans Thai');
        tx(c, b2, CW - 120, 362 + i * 120, 46, '#fff', 'right', 600);
      });
      c.globalAlpha = 1;
      const q = ease((u - 0.8) * 3);
      if (q > 0) {
        c.save();
        c.translate(CW / 2 + (neg && u < 1.6 ? Math.sin(u * 40) * 10 : 0), 780);
        c.rotate(neg ? -0.08 : 0);
        c.scale(0.4 + 0.6 * q, 0.4 + 0.6 * q);
        rr(c, -280, -150, 560, 300, 36);
        c.fillStyle = '#fff';
        c.fill();
        c.lineWidth = 10;
        c.strokeStyle = neg ? '#7a0018' : '#0d5c2b';
        rr(c, -260, -130, 520, 260, 28);
        c.stroke();
        tx(c, neg ? 'ภารกิจติดลบ!' : 'ผ่านงบ!', 0, -35, 64, neg ? '#e4002b' : '#1d9a4a', 'center', 600);
        tx(c, neg ? baht(W.rem) : 'เหลือ ' + baht(W.rem), 0, 75, 84, neg ? '#e4002b' : '#1d9a4a', 'center', 600);
        c.restore();
      }
      if (neg) {
        c.globalAlpha = clamp((u - 1.6) * 3, 0, 1);
        wtx(c, 'ใช้เกินงบไป ' + baht(-W.rem) + ' ต่อคน', CW / 2, 1040, 38, '#fff', CW - 120, 2, 1.3, 'center', 500);
        c.globalAlpha = 1;
      }
      footG(c, '#fff');
    } else {
      const u = t - Ts;
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, CW, CH);
      const p = clamp(u / 0.6, 0, 1),
        bounce = p < 1 ? (1 - ease(p)) * -760 : Math.sin(clamp((u - 0.6) / 0.35, 0, 1) * Math.PI) * -34,
        rot = p < 1 ? (1 - p) * 1.6 : 0;
      if (BRAND.die) {
        const w = 420,
          h = (w * BRAND.die.height) / BRAND.die.width;
        c.save();
        c.translate(CW / 2, 520 + bounce);
        c.rotate(rot);
        c.drawImage(BRAND.die, -w / 2, -h / 2, w, h);
        c.restore();
      } else drawDie(c, CW / 2, 520 + bounce, 260, 3, rot - 0.17);
      const q = ease((u - 0.7) * 2.5);
      c.globalAlpha = q;
      if (BRAND.word) {
        const w = 540,
          h = (w * BRAND.word.height) / BRAND.word.width;
        c.drawImage(BRAND.word, CW / 2 - w / 2, 830 + (1 - q) * 40, w, h);
      } else tx(c, 'เต๋าทอย', CW / 2, 940 + (1 - q) * 40, 130, '#2a2d31', 'center', 600);
      c.globalAlpha = ease((u - 1.2) * 3);
      tx(c, 'ทอยเต๋า ตะลุยกินรอบสถานี', CW / 2, 1100, 34, '#2a2d31', 'center', 400, 'IBM Plex Sans Thai');
      tx(c, '#เต๋าทอย', CW / 2, 1160, 32, '#0b5a5f', 'center', 600);
      c.globalAlpha = 1;
    }
    c.restore();
  }
  return { dur, draw, cues };
}

export function init() {
  ENC = false;
  story = null;
  stRaf = 0;
  recDest = null;
  recBlob = null;
  recExt = 'webm';
  recBusy = false;
  thSeg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  ['die', 'word'].forEach((n) => {
    const im = new Image();
    im.onload = () => {
      BRAND[n] = im;
    };
    im.src = 'brand/' + n + '.png';
  });
}
