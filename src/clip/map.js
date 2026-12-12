import { LBY } from '../data.js';
import { $, S, beep, okUrl, reviews, saveLocal, trips } from '../core.js';
import { isoDay } from '../rail/dock.js';
import { ppOf } from '../reviews/form.js';
import { catOf } from '../reviews/wall.js';
import { groupShops, revsAll } from '../reviews/shops.js';
import { isBack, parseMenus } from '../reviews/menu.js';
import { likeInfo } from '../shop.js';
import {
  CH,
  CW,
  ENC,
  buildEnd,
  buildSeg,
  clamp,
  cover,
  drawDie,
  loadImg,
  loadVid,
  recBlob,
  recBusy,
  rnd,
  rr,
  set_recBlob,
  set_stRaf,
  set_story,
  stRaf,
  story,
  tripPath,
  tx,
  walletFor,
  wrap,
  wtx,
} from './story.js';
import { seekV } from './export.js';
import { ME, faceOK, maskName, nameCache, resolveNames } from '../account.js';
import { castImgs, charImg, gMember, groupOfTrip, groupWallets } from '../trip.js';
import { dist, geoKnown, mtxt, stationGeo } from '../area/map.js';
import { toast } from '../admin.js';

export let TILEC, MCY, mapFail, curSel;

/* ---------- คลิปแบบแผนที่ (สไตล์ Strava): แผนที่จริง + เส้นทางรถไฟ + เดินไปร้าน + การ์ดรีวิว ----------
   เปลี่ยนผู้ให้บริการแผนที่ได้ที่ MAP_TILES (ต้องเป็นเจ้าที่เปิด CORS ไม่งั้นอัดวิดีโอไม่ได้) */
export const MAPTILER_KEY = __MAPTILER_KEY__;
/* ใส่ผ่าน Vercel env MAPTILER_KEY (จำกัดโดเมนใน MapTiler) */
export const MAP_TILES = MAPTILER_KEY
  ? {
      url: (z, x, y) => `https://api.maptiler.com/maps/streets-v2/${z}/${x}/${y}@2x.png?key=${MAPTILER_KEY}`,
      attr: '© MapTiler © OpenStreetMap contributors',
      max: 19,
      px: 512,
    }
  : {
      url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
      attr: '© OpenStreetMap contributors',
      max: 19,
      px: 256,
    };
/* แบบคลิป: ตั้ง vip:true เมื่อพร้อมเปิดระบบ VIP (ดู canStyle) */
export const CLIP_STYLES = [
  { id: 'classic', t: 'แบบการ์ตูน', vip: false },
  { id: 'map', t: 'แบบแผนที่', vip: false },
];
export const canStyle = (s) => !!s && (!s.vip || !!ME.vip || !!ME.admin);
export function wpt(g) {
  const s = Math.sin((g[0] * Math.PI) / 180);
  return [((g[1] + 180) / 360) * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256];
}
export const MZ = (z) => Math.max(3, Math.min(MAP_TILES.max, Math.round(z - 0.15)));
export function camView(cm) {
  const k = 2 * Math.pow(2, cm.z);
  return { k, x0: cm.x - CW / 2 / k, y0: cm.y - MCY / k, x1: cm.x + CW / 2 / k, y1: cm.y + (CH - MCY) / k };
}
export function tilesFor(cm) {
  const zi = MZ(cm.z),
    v = camView(cm),
    s = 256 / (1 << zi),
    out = [];
  for (let ty = Math.floor(v.y0 / s); ty <= Math.floor(v.y1 / s); ty++)
    for (let tx = Math.floor(v.x0 / s); tx <= Math.floor(v.x1 / s); tx++) out.push([zi, tx, ty]);
  return out;
}
export function tileKey(z, x, y) {
  const n = 1 << z;
  if (z < 0 || y < 0 || y >= n) return null;
  x = ((x % n) + n) % n;
  return [z + '/' + x + '/' + y, x];
}
export function tileGet(z, x, y) {
  const k = tileKey(z, x, y);
  if (!k) return null;
  const e = TILEC.get(k[0]);
  return e && e.im;
}
export function tileLoad(z, x, y) {
  const k = tileKey(z, x, y);
  if (!k) return Promise.resolve(null);
  let e = TILEC.get(k[0]);
  if (e) return e.p;
  e = { im: null };
  e.p = new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    const to = setTimeout(() => {
      TILEC.delete(k[0]);
      res(null);
    }, 10000);
    im.onload = () => {
      clearTimeout(to);
      e.im = im;
      res(im);
    };
    im.onerror = () => {
      clearTimeout(to);
      TILEC.delete(k[0]);
      res(null);
    };
    im.src = MAP_TILES.url(z, k[1], y);
  });
  TILEC.set(k[0], e);
  return e.p;
}
export async function preloadTiles(cams, onProg) {
  const need = new Map();
  cams.forEach((cm) =>
    tilesFor(cm).forEach((t) => {
      const k = t.join('/');
      if (!need.has(k)) need.set(k, t);
    })
  );
  const list = [...need.values()].slice(0, 600);
  let i = 0,
    done = 0;
  const work = async () => {
    while (i < list.length) {
      const t = list[i++];
      await tileLoad(...t);
      done++;
      if (done % 4 === 0) onProg && onProg(done / list.length);
    }
  };
  await Promise.all(Array.from({ length: 8 }, work));
  return { n: list.length, ok: list.filter((t) => tileGet(...t)).length };
}
export function drawTiles(c, cm) {
  c.fillStyle = '#f2efe9';
  c.fillRect(0, 0, CW, CH);
  const zi = MZ(cm.z),
    v = camView(cm),
    s = 256 / (1 << zi),
    sz = s * v.k;
  for (const [z, tx, ty] of tilesFor(cm)) {
    const px = (tx * s - v.x0) * v.k,
      py = (ty * s - v.y0) * v.k,
      im = tileGet(z, tx, ty);
    if (im) {
      c.drawImage(im, px, py, sz + 0.7, sz + 0.7);
      continue;
    }
    const pe = tileGet(z - 1, tx >> 1, ty >> 1);
    if (pe) {
      const hw = pe.width / 2;
      c.drawImage(pe, (tx & 1) * hw, (ty & 1) * hw, hw, hw, px, py, sz + 0.7, sz + 0.7);
    }
  }
}
export const easeIO = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export async function buildMapSeg(trip, revs, opt) {
  const l = LBY[trip.line];
  if (!l) return null;
  const path = tripPath(trip),
    steps = path.length - 1,
    to = l.s[path[steps]],
    isPin = trip.kind === 'pin' || steps < 1,
    vals = trip.vals && trip.vals.length ? trip.vals : [trip.roll];
  const G = path.map((i) => geoKnown(l.id, l.s[i].c));
  for (const j of [0, steps])
    if (!G[j]) {
      try {
        const r = await stationGeo(l, l.s[path[j]]);
        G[j] = r && r.g;
      } catch (e) {}
    }
  if (!G[steps] || (!isPin && !G[0])) return null;
  for (let j = 1; j < steps; j++)
    if (!G[j]) {
      let b = j + 1;
      while (!G[b]) b++;
      const f = 1 / (b - j + 1);
      G[j] = [G[j - 1][0] + (G[b][0] - G[j - 1][0]) * f, G[j - 1][1] + (G[b][1] - G[j - 1][1]) * f];
    }
  const WP = G.map((g) => (g ? wpt(g) : null)),
    dst = WP[steps],
    gd = G[steps];
  const shopG = revs.map((r) =>
      r.plat != null &&
      r.plng != null &&
      isFinite(+r.plat) &&
      isFinite(+r.plng) &&
      dist(gd[0], gd[1], +r.plat, +r.plng) < 3000
        ? [+r.plat, +r.plng]
        : null
    ),
    SP = shopG.map((g) => (g ? wpt(g) : null)),
    SD = shopG.map((g) => (g ? dist(gd[0], gd[1], g[0], g[1]) : 0));
  const FP = [],
    FG = [];
  {
    let lp = null,
      lg = gd;
    revs.forEach((r, i) => {
      FP.push(lp);
      FG.push(lg);
      if (shopG[i]) {
        lp = i;
        lg = shopG[i];
      }
    });
  }
  const WD = shopG.map((g, i) => (g ? dist(FG[i][0], FG[i][1], g[0], g[1]) : 0));
  const imgs = await Promise.all(revs.map((r) => loadImg((r.photos || [])[0])));
  const catIm = await Promise.all(
    revs.map((r) => {
      const c = catOf(r);
      return loadImg(
        'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84" width="240" height="168">${c.svg}</svg>`
          )
      );
    })
  );
  const vids = await Promise.all(revs.map((r, i) => (i < 3 && okUrl(r.video) ? loadVid(r.video) : null)));
  await resolveNames(revs.map((r) => r.by));
  const grp = groupOfTrip(trip),
    cast = grp ? await castImgs(grp) : [await charImg(S.ch, faceOK())];
  const whoName = (r) => {
    const m = grp && gMember(grp, r.by);
    return m ? m.nick : maskName(nameCache[r.by]);
  };
  const light = l.id === 'yellow',
    onC = light ? '#141414' : '#fff';
  /* เวลา */
  const T0 = opt.first ? 2.3 : 1.5,
    tB = T0 + 1,
    Tt = isPin ? 0 : Math.min(7, 1 + steps * 0.6),
    tC = tB + Tt,
    tD = tC + 1.7,
    RS = [];
  let tt = tD;
  revs.forEach((r, i) => {
    /* เดินไกล = ใช้เวลาเดินนานขึ้นนิด (2.2–3.4 วิ) */
    const w = SP[i] ? clamp(2 + WD[i] / 1500, 2.2, 3.4) : 0.5,
      md = vids[i] ? clamp(vids[i].dur - 0.1, 1.5, 4.5) : i < 3 && imgs[i] ? 2.6 : 0,
      m = md ? md + 1 : 0;
    RS.push({ s: tt, w, m, md, e: tt + w + m + 3.1 });
    tt += w + m + 3.1;
  });
  const dur = tt + 0.3;
  /* กล้อง */
  const pts = [...WP.filter(Boolean), ...SP.filter(Boolean)],
    xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    bw = Math.max(1e-9, Math.max(...xs) - Math.min(...xs)),
    bh = Math.max(1e-9, Math.max(...ys) - Math.min(...ys));
  const ov = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2],
    zOv = clamp(Math.log2(Math.min((CW - 180) / (2 * bw), (CH - 760) / (2 * bh))), 11, 15),
    zT = 15.3,
    zA = 17.3;
  const fpt = (i) => (FP[i] == null ? dst : SP[FP[i]]);
  const keys = [],
    K = (t, p, z, dy = 0) => keys.push({ t, x: p[0], y: p[1] + dy / (2 * Math.pow(2, z)), z });
  K(0, ov, zOv - 0.15);
  K(T0, ov, zOv);
  K(tB, WP[isPin ? steps : 0], isPin ? zA - 0.6 : zT);
  if (!isPin) K(tC, dst, zT);
  K(tC + 1.1, dst, zA, 40);
  RS.forEach((R, i) => {
    const prev = keys[keys.length - 1],
      F = fpt(i);
    keys.push({ ...prev, t: R.s });
    if (SP[i]) {
      const m = [(F[0] + SP[i][0]) / 2, (F[1] + SP[i][1]) / 2],
        dx = Math.abs(F[0] - SP[i][0]),
        dy = Math.abs(F[1] - SP[i][1]),
        /* ซูมให้เห็นทั้งจุดเริ่มและร้านในจอ: ใกล้ = ซูมเข้า, ไกล = ซูมออก (ไม่ให้เส้นเดินทะลุขอบจอ) */
        z = clamp(
          Math.log2(Math.min((CW - 260) / (2 * Math.max(dx, 1e-9)), 300 / (2 * Math.max(dy, 1e-9)))),
          12.5,
          18.6
        );
      K(R.s + 1.3, m, z, MCY - 470);
      /* ร้านไกล: ซูมออกให้เห็นเส้นทาง แล้วพอถึงร้านค่อยซูมเข้าหาร้าน */
      if (z < 16.6) {
        keys.push({ ...keys[keys.length - 1], t: R.s + R.w });
        K(R.s + R.w + 0.7, SP[i], 17.3, MCY - 470);
      }
    } else K(R.s + 0.5, F, zA + 0.4, MCY - 470);
  });
  const headU = (t) => (isPin ? steps : steps * easeIO((t - tB) / Math.max(Tt, 0.01)));
  const headP = (u) => {
    if (isPin) return dst;
    const i = Math.min(Math.floor(u), steps - 1),
      f = u - i;
    return [WP[i][0] + (WP[i + 1][0] - WP[i][0]) * f, WP[i][1] + (WP[i + 1][1] - WP[i][1]) * f];
  };
  function camAt(t) {
    if (!isPin && t >= tB && t < tC) {
      const p = headP(headU(t));
      return { x: p[0], y: p[1], z: zT };
    }
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i],
      b = keys[i + 1] || a,
      f = easeIO((t - a.t) / Math.max(1e-6, b.t - a.t));
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
  }
  const cams = [];
  for (let t = 0; t <= dur; t += 1 / 12) cams.push(camAt(t));
  const pr = await preloadTiles(cams, (p) => {
    const m = $('stMsg');
    if (m) m.textContent = `กำลังโหลดแผนที่ ${Math.round(p * 100)}%`;
  });
  if (!pr.n || pr.ok / pr.n < 0.5) {
    mapFail = true;
    return null;
  }
  const cues = [];
  if (isPin) cues.push({ t: 0.4, f: 500, d: 0.12 }, { t: 1, f: 1320, d: 0.12 });
  else for (let t = 0.1; t < 1.2; t += 0.08) cues.push({ t, f: 300 + ((t * 977) % 300), d: 0.03, v: 0.04 });
  cues.push({ t: 1.25, f: 880, d: 0.15 });
  for (let i = 1; i <= steps && !isPin; i++) cues.push({ t: tB + Tt * (i / steps), f: 520 + i * 25, d: 0.05, v: 0.06 });
  cues.push({ t: tC + 0.15, f: 880, d: 0.12 }, { t: tC + 0.28, f: 1175, d: 0.2 });
  RS.forEach((R, i) => {
    if (SP[i]) cues.push({ t: R.s + R.w - 0.2, f: 990, d: 0.08 });
    if (R.m)
      cues.push(
        { t: R.s + R.w + 0.05, f: 520, d: 0.18, v: 0.05 },
        { t: R.s + R.w + R.m - 0.45, f: 420, d: 0.15, v: 0.05 }
      );
    cues.push({ t: R.s + R.w + R.m + 0.1, f: 660, d: 0.08 }, { t: R.s + R.w + R.m + 0.25, f: 880, d: 0.1 });
  });
  let cm = null,
    v = null;
  const S2 = (p) => [CW / 2 + (p[0] - cm.x) * v.k, MCY + (p[1] - cm.y) * v.k];
  function poly(c, ps, w, col) {
    c.beginPath();
    ps.forEach((p, i) => {
      const q = S2(p);
      i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]);
    });
    c.lineWidth = w;
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  }
  function label(c, s, x, y, size, col, align = 'left') {
    c.font = `600 ${size}px Mitr,"IBM Plex Sans Thai",sans-serif`;
    c.textAlign = align;
    c.lineWidth = 7;
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.lineJoin = 'round';
    c.strokeText(s, x, y);
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  function pin(c, p, col, pop, txt) {
    if (pop <= 0) return;
    const [x, y] = S2(p);
    c.save();
    c.translate(x, y);
    c.scale(pop, pop);
    c.fillStyle = 'rgba(0,0,0,.2)';
    c.beginPath();
    c.ellipse(0, 4, 15, 5, 0, 0, 7);
    c.fill();
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-28, -36, -28, -70, 0, -70);
    c.bezierCurveTo(28, -70, 28, -36, 0, 0);
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = '#fff';
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, -46, 10, 0, 7);
    c.fill();
    c.restore();
    if (txt && pop > 0.85) {
      c.font = '600 28px Mitr,"IBM Plex Sans Thai",sans-serif';
      const w = c.measureText(txt).width;
      rr(c, x - w / 2 - 18, y - 130, w + 36, 48, 24);
      c.fillStyle = 'rgba(20,20,20,.88)';
      c.fill();
      tx(c, txt, x, y - 96, 28, '#fff', 'center', 600);
    }
  }
  function hud(c, t1, t2) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.18)';
    c.shadowBlur = 18;
    rr(c, 28, 46, CW - 56, 118, 26);
    c.fillStyle = 'rgba(255,255,255,.95)';
    c.fill();
    c.restore();
    rr(c, 48, 70, 86, 70, 16);
    c.fillStyle = l.c;
    c.fill();
    tx(c, l.sys, 91, 116, l.sys.length > 3 ? 24 : 28, onC, 'center', 600);
    tx(c, t1, 154, 104, 38, '#141414', 'left', 600);
    c.font = '400 24px "IBM Plex Sans Thai",sans-serif';
    const s2 = wrap(c, t2, CW - 210, 1)[0] || '';
    tx(c, s2, 154, 140, 24, '#666', 'left', 400, 'IBM Plex Sans Thai');
  }
  function stat(c, x, y, a, b) {
    tx(c, a, x, y, 38, '#141414', 'center', 600);
    tx(c, b, x, y + 32, 21, '#777', 'center', 400, 'IBM Plex Sans Thai');
  }
  /* ข้อมูลของร้าน (ไม่ใช่ของคนรีวิว): คะแนนเฉลี่ยจากทุกรีวิวในแอป + ยอดถูกใจร้าน */
  const shopInfo = revs.map((r) => {
    try {
      const g = groupShops(reviews.filter((x) => x.line === r.line && x.code === r.code)).find((gg) =>
        gg.revs.some((x) => x.id === r.id)
      );
      if (!g) return { avg: +r.stars || 0, n: 1, likes: 0 };
      const all = revsAll(g),
        st = all.map((x) => +x.stars || 0).filter(Boolean);
      return { avg: st.length ? st.reduce((a, b) => a + b, 0) / st.length : 0, n: all.length, likes: likeInfo(g).n };
    } catch (e) {
      return { avg: +r.stars || 0, n: 1, likes: 0 };
    }
  });
  /* ชิป: เมนูที่สั่ง (เขียว 🍴 + คะแนนถ้ามี) + แท็ก (ส้ม) ตัดให้พอดีความกว้าง สูงสุด 2 แถว
     "มัทฉะลาเต้ 10/10 อร่อยเว่อๆ" → ชิป "🍴 มัทฉะลาเต้ · 10/10" ส่วนคำติชมไปอยู่ในคำรีวิว (ถ้าไม่ได้เขียนรีวิวสั้น) */
  function chipRows(c, r, maxW) {
    const menus = parseMenus(r.menu)
      .slice(0, 3)
      .map((m) => {
        const nm = [...m.name].length > 18 ? [...m.name].slice(0, 17).join('') + '…' : m.name;
        return { t: '🍴 ' + nm + (m.score ? ' · ' + m.score : ''), menu: true };
      });
    const tags = (r.tags || []).slice(0, 3).map((t) => ({ t, menu: false }));
    c.font = '500 22px "IBM Plex Sans Thai",sans-serif';
    const rows = [[]];
    let w = 0;
    for (const ch of [...menus, ...tags]) {
      const cw = c.measureText(ch.t).width + 36;
      if (w && w + cw > maxW) {
        if (rows.length === 2) break;
        rows.push([]);
        w = 0;
      }
      rows[rows.length - 1].push({ ...ch, w: cw });
      w += cw + 10;
    }
    return rows[0].length ? rows : [];
  }
  function card(c, i, f) {
    const r = revs[i],
      info = shopInfo[i],
      ct = catOf(r),
      X = 52,
      W = CW - 104;
    // วัดความสูงจริงก่อนวาด: ชื่อ 1-2 บรรทัด · ชิป 0-2 แถว · คำรีวิว 0-2 บรรทัด
    c.font = '600 34px Mitr,"IBM Plex Sans Thai",sans-serif';
    const nameLines = wrap(c, r.shop, CW - 300, 2).length;
    const q =
      String(r.note || '').trim() ||
      parseMenus(r.menu)
        .filter((m) => m.note)
        .map((m) => m.note)
        .slice(0, 2)
        .join(' · ');
    c.font = '400 26px "IBM Plex Sans Thai",sans-serif';
    const qLines = q ? wrap(c, '“' + q + '”', W, 2).length : 0;
    const chips = chipRows(c, r, W);
    const headH = Math.max(160, nameLines * 39 + 34 + 52);
    const H =
      28 +
      headH +
      (chips.length ? 18 + chips.length * 46 + (chips.length - 1) * 10 : 0) +
      (qLines ? 20 + qLines * 34 : 0) +
      24 +
      96;
    const y = CH - 22 - H + (1 - easeIO(f)) * (H + 60);
    c.save();
    c.shadowColor = 'rgba(0,0,0,.25)';
    c.shadowBlur = 30;
    rr(c, 28, y, CW - 56, H, 30);
    c.fillStyle = '#fff';
    c.fill();
    c.restore();
    // รูปร้าน
    const im = imgs[i];
    c.save();
    rr(c, X, y + 28, 160, 160, 22);
    c.clip();
    if (im) cover(c, im, X, y + 28, 160, 160);
    else {
      const g = c.createLinearGradient(X, y + 28, X + 160, y + 188);
      g.addColorStop(0, ct.g[0]);
      g.addColorStop(1, ct.g[1]);
      c.fillStyle = g;
      c.fillRect(X, y + 28, 160, 160);
      if (catIm[i]) c.drawImage(catIm[i], X + 10, y + 52, 140, 98);
    }
    c.restore();
    // ชื่อ → ประเภท/ระยะ → ดาว + ไปจริง (เรียงต่อกันตามความสูงจริง)
    let ty = y + 28 + 34;
    const nh = wtx(c, r.shop, 234, ty, 34, '#141414', CW - 300, 2, 1.15, 'left', 600);
    ty += nh - 8;
    tx(
      c,
      `${ct.th} · ${SP[i] ? 'ห่างสถานี' + to.t + ' ' + mtxt(SD[i]) : 'สถานี' + to.t}`,
      234,
      ty + 4,
      22,
      '#777',
      'left',
      400,
      'IBM Plex Sans Thai'
    );
    ty += 46;
    const sf = clamp((f - 0.3) / 0.6, 0, 1),
      ns = clamp(Math.round(+r.stars || 0), 0, 5);
    for (let k = 0; k < 5; k++) {
      c.globalAlpha = k < ns ? clamp(sf * 5 - k, 0, 1) : 0.25;
      tx(c, '★', 234 + k * 34, ty, 32, k < ns ? '#f59e0b' : '#c9c9c9', 'left', 400, 'sans-serif');
    }
    c.globalAlpha = 1;
    if (r.here) {
      const bx = 234 + 5 * 34 + 8;
      rr(c, bx, ty - 28, 120, 36, 18);
      c.fillStyle = '#e7f6e9';
      c.fill();
      tx(c, '✓ ไปจริง', bx + 60, ty - 3, 20, '#1b5e20', 'center', 600, 'IBM Plex Sans Thai');
    } else if (isBack(r)) {
      const bx = 234 + 5 * 34 + 8;
      rr(c, bx, ty - 28, 150, 36, 18);
      c.fillStyle = '#f1f0ed';
      c.fill();
      tx(c, 'รีวิวย้อนหลัง', bx + 75, ty - 3, 20, '#6b6b6b', 'center', 600, 'IBM Plex Sans Thai');
    }
    let yy = y + 28 + headH;
    // ชิปเมนู/แท็ก
    if (chips.length) {
      yy += 18;
      for (const row of chips) {
        let cx = X;
        for (const ch of row) {
          rr(c, cx, yy, ch.w, 46, 23);
          c.fillStyle = ch.menu ? '#e6f4ea' : '#fff1e6';
          c.fill();
          tx(c, ch.t, cx + ch.w / 2, yy + 31, 22, ch.menu ? '#1e6b34' : '#9a3412', 'center', 500, 'IBM Plex Sans Thai');
          cx += ch.w + 10;
        }
        yy += 56;
      }
      yy -= 10;
    }
    // คำรีวิว
    if (qLines) {
      yy += 20;
      wtx(c, '“' + q + '”', X, yy + 26, 26, '#141414', W, 2, 1.3, 'left', 400, 'IBM Plex Sans Thai');
      yy += qLines * 34;
    }
    // ตัวเลขของร้าน
    yy += 24;
    c.strokeStyle = '#eee';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X, yy);
    c.lineTo(CW - X, yy);
    c.stroke();
    const pp = r.price != null ? ppOf(r) : null;
    const sy = yy + 50;
    stat(c, 150, sy, pp != null ? `~${pp.toLocaleString('th-TH')} ฿` : '—', 'ต่อคน');
    statC(c, CW / 2, sy, info.avg ? '★ ' + info.avg.toFixed(1) : '—', `คะแนนร้าน · ${info.n} รีวิว`, '#b45309');
    statC(c, CW - 150, sy, '♥ ' + info.likes, 'คนถูกใจ', '#c2410c');
  }
  function statC(c, x, y, a, b, col) {
    tx(c, a, x, y, 38, col, 'center', 600);
    tx(c, b, x, y + 32, 21, '#777', 'center', 400, 'IBM Plex Sans Thai');
  }
  function media(c, i, mu) {
    const r = revs[i],
      V = vids[i],
      R = RS[i];
    c.fillStyle = '#111';
    c.fillRect(0, 0, CW, CH);
    if (V) {
      const v = V.v;
      if (!ENC) {
        if (Math.abs(v.currentTime - mu) > 0.35) {
          try {
            v.currentTime = mu;
          } catch (e) {}
        }
        if (v.paused) v.play().catch(() => {});
      }
      if (v.videoWidth) {
        const k = Math.max(CW / v.videoWidth, CH / v.videoHeight),
          w = v.videoWidth * k,
          h = v.videoHeight * k;
        c.drawImage(v, (CW - w) / 2, (CH - h) / 2, w, h);
      }
    } else if (imgs[i]) {
      const p = mu / Math.max(R.md, 0.1),
        k = 1.04 + 0.16 * p;
      c.save();
      c.translate(CW / 2 - 30 * (p - 0.5), CH / 2);
      c.scale(k, k);
      c.translate(-CW / 2, -CH / 2);
      cover(c, imgs[i], 0, 0, CW, CH);
      c.restore();
    }
    c.fillStyle = 'rgba(255,255,255,.35)';
    rr(c, 28, 40, CW - 56, 6, 3);
    c.fill();
    c.fillStyle = '#fff';
    rr(c, 28, 40, Math.max(6, (CW - 56) * Math.min(1, mu / Math.max(R.md, 0.1))), 6, 3);
    c.fill();
    const who = r.by ? whoName(r) : 'นักชิม',
      lab = (V ? 'วิดีโอจากรีวิว · ' : 'รูปจากรีวิว · ') + who;
    c.font = '500 25px "IBM Plex Sans Thai",sans-serif';
    const lw = Math.min(CW - 80, c.measureText(lab).width + 64);
    rr(c, 28, 66, lw, 50, 25);
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fill();
    c.fillStyle = V ? '#ff3b30' : '#ffd84a';
    c.beginPath();
    c.arc(56, 91, 9, 0, 7);
    c.fill();
    tx(c, wrap(c, lab, lw - 60, 1)[0] || '', 76, 100, 25, '#fff', 'left', 500, 'IBM Plex Sans Thai');
    const g = c.createLinearGradient(0, CH - 430, 0, CH);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.82)');
    c.fillStyle = g;
    c.fillRect(0, CH - 430, CW, 430);
    const ta = clamp(mu / 0.5, 0, 1);
    c.globalAlpha = ta;
    const nh = wtx(c, r.shop, 40, CH - 200, 46, '#fff', CW - 80, 2, 1.1, 'left', 600);
    const ns = clamp(+r.stars || 0, 0, 5);
    tx(
      c,
      '★'.repeat(ns) + '☆'.repeat(5 - ns),
      40,
      CH - 150 + Math.max(0, nh - 50),
      40,
      '#f5b50a',
      'left',
      400,
      'sans-serif'
    );
    tx(
      c,
      SP[i] ? `${to.t} · ห่างสถานี ${mtxt(SD[i])}` : 'สถานี' + to.t,
      40,
      CH - 100 + Math.max(0, nh - 50),
      26,
      'rgba(255,255,255,.88)',
      'left',
      400,
      'IBM Plex Sans Thai'
    );
    c.globalAlpha = 1;
  }
  async function prep(t) {
    for (let i = 0; i < RS.length; i++) {
      const R = RS[i],
        V = vids[i];
      if (!V || !R.m) continue;
      const u = t - R.s - R.w;
      if (u < 0 || u >= R.m) continue;
      await seekV(V.v, clamp(u - 0.5, 0, Math.min(R.md, V.dur - 0.04)));
      return;
    }
  }
  const aud = RS.map((R, i) => (vids[i] && R.m ? { t: R.s + R.w + 0.5, src: vids[i].src, dur: R.md } : null)).filter(
    Boolean
  );
  function draw(c, t) {
    c.save();
    c.clearRect(0, 0, CW, CH);
    cm = camAt(t);
    v = camView(cm);
    drawTiles(c, cm);
    const u = t < tB ? 0 : headU(t),
      hp = headP(u);
    if (!isPin) {
      const all = WP;
      poly(c, all, 22, 'rgba(255,255,255,.95)');
      poly(c, all, 13, l.c + '66');
      const done = [];
      for (let i = 0; i <= Math.floor(u) && i <= steps; i++) done.push(WP[i]);
      if (u < steps) done.push(hp);
      if (done.length > 1) {
        poly(c, done, 26, l.c + '40');
        poly(c, done, 13, l.c);
      }
    }
    const zNow = cm.z;
    path.forEach((si, j) => {
      if (isPin && j < steps) return;
      const p = WP[j],
        [x, y] = S2(p),
        on = u >= j - 0.001,
        end = j === 0 || j === steps;
      c.beginPath();
      c.arc(x, y, end ? 11 : 8, 0, 7);
      c.fillStyle = '#fff';
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = l.c;
      c.stroke();
      if (on) {
        c.beginPath();
        c.arc(x, y, end ? 6 : 4, 0, 7);
        c.fillStyle = l.c;
        c.fill();
      }
      if (end || zNow < 16) label(c, l.s[si].t, x + 18, y - 14, end ? 28 : 22, on ? '#141414' : '#6b6b6b');
    });
    RS.forEach((R, i) => {
      if (!SP[i] || t < R.s) return;
      const F = fpt(i),
        f = easeIO((t - R.s - 0.2) / (R.w - 0.4)),
        e = [F[0] + (SP[i][0] - F[0]) * f, F[1] + (SP[i][1] - F[1]) * f];
      c.setLineDash([2, 18]);
      poly(c, [F, e], 11, '#1a73e8');
      c.setLineDash([]);
      pin(
        c,
        SP[i],
        '#e4572e',
        t < R.s + R.w - 0.25
          ? 0
          : Math.min(1, (t - R.s - R.w + 0.25) * 4) *
              (1 + 0.18 * Math.sin(clamp((t - R.s - R.w + 0.25) * 3, 0, 1) * Math.PI)),
        null
      );
    });
    const ap = t < tC ? 0 : Math.min(1, (t - tC) * 4) * (1 + 0.15 * Math.sin(clamp(t - tC, 0, 1) * Math.PI));
    pin(c, dst, l.c, ap, t > tC + 0.25 && t < tD + 0.2 ? `ถึง${to.t}แล้ว!` : null);
    /* ตัวละคร: นั่งรถไฟไปกับหัวเส้น แล้วเดินไปร้าน */
    let who = t < tC ? hp : dst;
    const Rn =
      RS.find((R) => t >= R.s && t < R.e) || (RS.length && t >= RS[RS.length - 1].s ? RS[RS.length - 1] : null);
    if (Rn) {
      const i = RS.indexOf(Rn),
        F = fpt(i);
      who = F;
      if (SP[i]) {
        const f = easeIO((t - Rn.s - 0.2) / (Rn.w - 0.4));
        who = [F[0] + (SP[i][0] - F[0]) * f, F[1] + (SP[i][1] - F[1]) * f];
      }
    }
    if (t >= T0 && cast[0]) {
      const q0 = S2(who),
        moving = t < tC || !!(Rn && t < Rn.s + Rn.w),
        x = q0[0] - (moving ? 0 : 58),
        y = q0[1] + (moving ? 0 : 8),
        bob = moving ? Math.abs(Math.sin(t * 9)) * 6 : 0,
        w = 74,
        h = (w * 74) / 60;
      for (let j = Math.min(cast.length, 4) - 1; j >= 0; j--) {
        const im = cast[j];
        if (im)
          c.drawImage(
            im,
            x - w / 2 + (j ? (j % 2 ? -1 : 1) * Math.ceil(j / 2) * 34 : 0),
            y - h - 14 - bob + (j ? 6 : 0),
            w * (j ? 0.85 : 1),
            h * (j ? 0.85 : 1)
          );
      }
    }
    if (t < T0 + 0.4) {
      const a = clamp((T0 + 0.4 - t) / 0.4, 0, 1);
      c.globalAlpha = a;
      c.fillStyle = 'rgba(10,12,14,.55)';
      c.fillRect(0, 0, CW, CH);
      const rolling = t < 1.25,
        n = vals.length,
        sz = n > 2 ? 150 : 190,
        gap = sz + 36,
        rg = rnd(Math.floor(t * 12) + 5);
      if (!isPin)
        vals.forEach((vv, i) =>
          drawDie(
            c,
            CW / 2 + (i - (n - 1) / 2) * gap,
            500 + (rolling ? Math.sin(t * 30 + i) * 26 : 0),
            sz,
            rolling ? 1 + Math.floor(rg() * 6) : vv,
            rolling ? Math.sin(t * 25 + i * 2) * 0.5 : 0
          )
        );
      if (opt.count > 1) tx(c, `ตาที่ ${opt.idx + 1}/${opt.count}`, CW / 2, 300, 40, '#fff', 'center', 500);
      tx(
        c,
        isPin ? 'ปักหมุดวาร์ป!' : rolling ? 'ทอยเต๋า...' : `ทอยได้ ${trip.roll}!`,
        CW / 2,
        780,
        72,
        '#fff',
        'center',
        600
      );
      tx(
        c,
        isPin ? 'ไป ' + to.t : `${l.s[path[0]].t} → ${rolling ? '?' : to.t}`,
        CW / 2,
        846,
        34,
        '#fff',
        'center',
        400,
        'IBM Plex Sans Thai'
      );
      c.globalAlpha = 1;
    }
    if (t >= T0) {
      let Ri = RS.findIndex((R) => t >= R.s && t < R.e);
      if (Ri < 0 && RS.length && t >= RS[RS.length - 1].s) Ri = RS.length - 1;
      const R = RS[Ri];
      if (t < tC && !isPin) hud(c, 'กำลังเดินทาง', `สถานีที่ ${Math.min(steps, Math.floor(u + 0.02))}/${steps} · ${l.name}`);
      else if (!R) hud(c, 'ถึงสถานี' + to.t, `${to.e} · ${to.c}`);
      else if (SP[Ri] && t < R.s + R.w)
        hud(
          c,
          FP[Ri] == null ? 'เดินไปร้าน' : 'เดินต่อไปร้านถัดไป',
          `ระยะ ${mtxt(WD[Ri])} · เดิน ~${Math.max(1, Math.round(WD[Ri] / 75))} นาที`
        );
      else
        hud(
          c,
          revs.length > 1 ? `รีวิว ${Ri + 1}/${revs.length}` : 'รีวิวร้าน',
          (SP[Ri] ? 'ห่างสถานี ' + mtxt(SD[Ri]) + ' · ' : '') + 'สถานี' + to.t
        );
    }
    RS.forEach((R, i) => {
      if (!R.m) return;
      const a = R.s + R.w,
        u = t - a;
      const V = vids[i];
      if (u < 0 || u >= R.m) {
        if (V && !ENC && !V.v.paused) V.v.pause();
        return;
      }
      const f = u < 0.5 ? easeIO(u / 0.5) : u > R.m - 0.5 ? easeIO((R.m - u) / 0.5) : 1,
        q = S2(SP[i] || fpt(i)),
        cx = q[0],
        cy = q[1] - 40,
        rad = f * Math.hypot(CW, CH) * 1.05,
        mu = clamp(u - 0.5, 0, R.md);
      c.save();
      if (f < 1) {
        c.beginPath();
        c.arc(cx, cy, Math.max(1, rad), 0, 7);
        c.clip();
      }
      media(c, i, mu);
      c.restore();
      if (f < 1 && f > 0) {
        c.beginPath();
        c.arc(cx, cy, rad, 0, 7);
        c.lineWidth = 8;
        c.strokeStyle = '#fff';
        c.stroke();
      }
    });
    RS.forEach((R, i) => {
      const s0 = R.s + R.w + R.m,
        last = i === RS.length - 1;
      if (t >= s0 && (last || t < R.e + 0.25)) {
        const out = !last && t > R.e - 0.05 ? clamp((t - R.e + 0.05) / 0.3, 0, 1) : 0;
        card(c, i, clamp((t - s0) / 0.55, 0, 1) - out);
      }
    });
    c.font = '400 17px "IBM Plex Sans Thai",sans-serif';
    c.textAlign = 'left';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(255,255,255,.8)';
    c.strokeText(MAP_TILES.attr, 16, CH - 14);
    c.fillStyle = '#555';
    c.fillText(MAP_TILES.attr, 16, CH - 14);
    c.font = '600 24px Mitr';
    c.textAlign = 'right';
    c.strokeText('#เต๋าทอย', CW - 18, CH - 14);
    c.fillStyle = '#141414';
    c.fillText('#เต๋าทอย', CW - 18, CH - 14);
    c.restore();
  }
  const ep = Math.max(
    1,
    trips
      .slice()
      .sort((a, b) => a.ts - b.ts)
      .findIndex((x) => x.id === trip.id) + 1 || trips.length
  );
  return { dur, draw, cues, prep, aud, name: `ep${ep}-map-${to.t.replace(/[^\p{L}\p{N}]+/gu, '-')}` };
}
export async function buildStory(sel) {
  // คลิปแบบอื่น (เช่น คลิปทริปเที่ยวประเทศไทย) ส่งตัวสร้างมาเอง ใช้ตัวเล่น/อัด/แชร์ร่วมกัน
  if (sel.build) return sel.build();
  const n = sel.items.length,
    segs = [];
  mapFail = false;
  const useMap = S.clipSty === 'map' && canStyle(CLIP_STYLES.find((x) => x.id === 'map'));
  for (let i = 0; i < n; i++) {
    const it = sel.items[i],
      o = { first: i === 0, idx: i, count: n };
    let sg = null;
    if (useMap) {
      try {
        sg = await buildMapSeg(it.trip, it.revs.slice(0, 6), o);
      } catch (e) {
        console.warn('mapSeg', (e && e.message) || e);
        sg = null;
      }
    }
    segs.push(sg || (await buildSeg(it.trip, it.revs.slice(0, 6), o)));
  }
  const sg = sel.items.map((it) => groupOfTrip(it.trip)).find(Boolean),
    GW = sg ? await groupWallets(sel.key, sg) : null;
  segs.push(buildEnd(walletFor(sel.key), sel.items[0].trip.ts, sel.items[n - 1].trip, n, GW));
  let off = 0;
  const parts = segs.map((sg) => {
    const p = { sg, off };
    off += sg.dur;
    return p;
  });
  const cues = parts.flatMap((p) => p.sg.cues.map((q) => ({ ...q, t: q.t + p.off })));
  const partAt = (t) => {
    let p = parts[parts.length - 1];
    for (const x of parts) {
      if (t < x.off + x.sg.dur) {
        p = x;
        break;
      }
    }
    return p;
  };
  const lt = (p, t) => Math.max(0, Math.min(t - p.off, p.sg.dur - 1e-3));
  function draw(c, t) {
    const p = partAt(t);
    p.sg.draw(c, lt(p, t));
  }
  async function prep(t) {
    const p = partAt(t);
    if (p.sg.prep) await p.sg.prep(lt(p, t));
  }
  const aud = parts.flatMap((p) => (p.sg.aud || []).map((a) => ({ ...a, t: a.t + p.off })));
  const d = new Date(sel.items[0].trip.ts);
  return { dur: off, draw, cues, prep, aud, name: `thoytao-${isoDay(d)}-${n}st` };
}
export async function openStory(sel) {
  if (!sel || (!sel.build && (!sel.items || !sel.items.length))) return;
  curSel = sel;
  drawSty();
  $('stSty').hidden = !!sel.build;
  set_recBlob(null);
  $('stSave').hidden = true;
  $('stShare').hidden = true;
  $('stVid').hidden = true;
  $('stCv').hidden = false;
  $('stMsg').textContent = 'กำลังเตรียม...';
  $('story').classList.add('show');
  try {
    await Promise.all([
      document.fonts.load('600 60px Mitr'),
      document.fonts.load('500 60px Mitr'),
      document.fonts.load('400 30px "IBM Plex Sans Thai"'),
    ]);
  } catch (e) {}
  set_story(await buildStory(sel));
  stInfo();
  playStory();
}
export function stInfo() {
  $('stMsg').textContent =
    (mapFail ? 'โหลดแผนที่ไม่ได้บางตอน ใช้แบบการ์ตูนแทน · ' : '') + `ความยาว ${Math.round(story.dur)} วินาที · แนวตั้ง 9:16`;
}
export function drawSty() {
  const cur = S.clipSty === 'map' ? 'map' : 'classic';
  $('stSty').innerHTML = CLIP_STYLES.map(
    (x) =>
      `<button type="button" data-sty="${x.id}" aria-pressed="${x.id === cur}">${x.t}${x.vip ? ' <b class="vip">VIP</b>' : ''}</button>`
  ).join('');
}
export function playStory(onEnd, onTick) {
  cancelAnimationFrame(stRaf);
  const c = $('stCv').getContext('2d');
  const t0 = performance.now();
  let prev = -1;
  const loop = (now) => {
    const t = Math.min((now - t0) / 1000, story.dur);
    story.draw(c, t);
    story.cues.forEach((q) => {
      if (q.t > prev && q.t <= t) beep(q.f, q.d, q.v || 0.08);
    });
    prev = t;
    onTick && onTick(t);
    if (t < story.dur) set_stRaf(requestAnimationFrame(loop));
    else onEnd && onEnd();
  };
  set_stRaf(requestAnimationFrame(loop));
}

export function init() {
  TILEC = new Map();
  MCY = CH * 0.45;
  mapFail = false;
  curSel = null;
  $('stSty').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || recBusy) return;
    const st = CLIP_STYLES.find((x) => x.id === b.dataset.sty);
    if (!canStyle(st)) {
      toast('คลิปแบบนี้สำหรับสมาชิก VIP');
      return;
    }
    if ((S.clipSty || 'classic') === st.id) return;
    S.clipSty = st.id;
    saveLocal();
    drawSty();
    if (!curSel) return;
    cancelAnimationFrame(stRaf);
    set_recBlob(null);
    $('stSave').hidden = true;
    $('stShare').hidden = true;
    $('stVid').hidden = true;
    $('stCv').hidden = false;
    $('stMsg').textContent = 'กำลังเตรียม...';
    set_story(await buildStory(curSel));
    stInfo();
    playStory();
  });
  $('stPlay').addEventListener('click', async () => {
    if (recBusy) return;
    if (!curSel) return;
    $('stVid').hidden = true;
    $('stCv').hidden = false;
    set_story(await buildStory(curSel));
    stInfo();
    playStory();
  });
  $('stClose').addEventListener('click', () => {
    if (recBusy) return;
    cancelAnimationFrame(stRaf);
    $('story').classList.remove('show');
    const v = $('stVid');
    if (v.src) {
      URL.revokeObjectURL(v.src);
      v.removeAttribute('src');
    }
  });
}
