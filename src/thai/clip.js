/* เที่ยวประเทศไทย: คลิปทริปแนวตั้ง 9:16 บนแผนที่จริง (MapTiler)
   ออกเดินทาง (ยานพาหนะวิ่งจากจังหวัดต้นทางไปปลายทาง) → ถึงจังหวัด → ทีละที่ พร้อมรูป → สรุปทริป + ค่าใช้จ่าย */
import { okUrl } from '../core.js';
import { CH, CW, clamp, cover, ease, loadImg, rr, tx, wtx } from '../clip/story.js';
import { MAP_TILES, MCY, camView, drawTiles, easeIO, openStory, preloadTiles, wpt } from '../clip/map.js';
import { KIND, PBY, TR, baht, costParts, costTotal, dayCount, durTxt, pShort } from './data.js';

const TEAL = '#0B5559',
  CORAL = '#E8603F',
  INK = '#1F2528';
const P2D = {};
const pathOf = (k) => P2D[k] || (P2D[k] = new Path2D((TR[k] || TR.car).d));

function fitZoom(a, b, w, h) {
  const dx = Math.abs(a[0] - b[0]) || 1e-6,
    dy = Math.abs(a[1] - b[1]) || 1e-6;
  return clamp(Math.log2(Math.min(w / dx, h / dy) / 2), 4.6, 10);
}
const lerp = (a, b, u) => a + (b - a) * u;
const camLerp = (A, B, u) => {
  const e = easeIO(u);
  return { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e), z: lerp(A.z, B.z, e) };
};
function toScr(cm, w) {
  const v = camView(cm);
  return [(w[0] - v.x0) * v.k, (w[1] - v.y0) * v.k];
}
/* เส้นทาง: เครื่องบินโค้งมาก รถ/รถไฟโค้งน้อย */
function curve(A, B, tr) {
  const mx = (A[0] + B[0]) / 2,
    my = (A[1] + B[1]) / 2,
    dx = B[0] - A[0],
    dy = B[1] - A[1],
    k = tr === 'plane' ? 0.28 : 0.08;
  const C = [mx - dy * k, my + dx * k];
  const at = (u) => [
    (1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * C[0] + u * u * B[0],
    (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * C[1] + u * u * B[1],
  ];
  return at;
}
function vehicle(c, x, y, tr, ang) {
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(0,0,0,.25)';
  c.shadowBlur = 18;
  c.shadowOffsetY = 6;
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(0, 0, 40, 0, Math.PI * 2);
  c.fill();
  c.shadowColor = 'transparent';
  if (tr === 'plane') c.rotate(ang + Math.PI / 2);
  c.scale(2.3, 2.3);
  c.translate(-12, -12);
  const p = pathOf(tr);
  if ((TR[tr] || {}).fill) {
    c.fillStyle = TEAL;
    c.fill(p);
  } else {
    c.strokeStyle = TEAL;
    c.lineWidth = 1.9;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke(p);
  }
  c.restore();
}
function dot(c, x, y, col, r = 13) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = col;
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = '#fff';
  c.stroke();
}
function label(c, s, x, y, size = 30) {
  c.font = `600 ${size}px "IBM Plex Sans Thai",Mitr,sans-serif`;
  c.lineWidth = 8;
  c.strokeStyle = 'rgba(250,248,244,.95)';
  c.textAlign = 'center';
  c.strokeText(s, x, y);
  c.fillStyle = INK;
  c.fillText(s, x, y);
}
function topCard(c, title, sub, tr, a) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  c.translate(0, (1 - a) * -30);
  c.shadowColor = 'rgba(0,0,0,.14)';
  c.shadowBlur = 24;
  c.fillStyle = '#fff';
  rr(c, 36, 56, CW - 72, 132, 30);
  c.fill();
  c.shadowColor = 'transparent';
  c.fillStyle = '#E5F1F0';
  rr(c, 60, 80, 84, 84, 22);
  c.fill();
  c.save();
  c.translate(102, 122);
  c.scale(2.1, 2.1);
  c.translate(-12, -12);
  if ((TR[tr] || {}).fill) {
    c.fillStyle = TEAL;
    c.fill(pathOf(tr));
  } else {
    c.strokeStyle = TEAL;
    c.lineWidth = 1.9;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke(pathOf(tr));
  }
  c.restore();
  tx(c, title, 166, 118, 38, INK, 'left', 500);
  tx(c, sub, 166, 160, 26, '#5C5F61', 'left', 400, '"IBM Plex Sans Thai"');
  c.restore();
}

export async function buildTravelStory(t) {
  const A0 = PBY[t.from] || PBY.th10,
    B0 = PBY[t.to] || PBY.th10;
  const A = wpt([A0.lat, A0.lng]),
    B = wpt([B0.lat, B0.lng]);
  const tr = TR[t.tr] ? t.tr : 'car';
  const path = curve(A, B, tr);
  const stops = (t.stops || []).slice(0, 8);
  // จุดของแต่ละที่: ใช้พิกัดจริงถ้ามี ไม่งั้นวางรอบกลางจังหวัด
  const SP = stops.map((p, i) =>
    typeof p.lat === 'number' && typeof p.lng === 'number'
      ? { w: wpt([p.lat, p.lng]), real: true }
      : { w: wpt([B0.lat + Math.cos(i * 2.1) * 0.06, B0.lng + Math.sin(i * 2.1) * 0.06]), real: false }
  );
  const imgs = await Promise.all(
    stops.map((p) =>
      Promise.all(
        (p.photos || [])
          .filter(okUrl)
          .slice(0, 4)
          .map((u) => loadImg(u))
      )
    )
  ).then((l) => l.map((x) => x.filter(Boolean)));
  const die = await new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = 'brand/die.png';
  });

  // กล้อง
  // เส้นทางทั้งเส้นอยู่ใต้การ์ดด้านบน (y 230–1150) จุดกึ่งกลางที่ y ≈ 690
  const zFit = fitZoom(A, B, CW - 240, CH * 0.62);
  const camFit = { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2 - (690 - MCY) / (2 * Math.pow(2, zFit)), z: zFit };
  const camB = { x: B[0], y: B[1], z: 9.3 };
  const stopCam = (i) => ({
    x: SP[i].w[0],
    y: SP[i].w[1] + 330 / (2 * Math.pow(2, SP[i].real ? 13 : 10)),
    z: SP[i].real ? 13 : 10,
  });
  // ช่วงเวลา
  const T_IN = 1.8,
    T_GO = 4.2,
    T_ARR = 1.6,
    T_ST = 3.2,
    T_END = 4;
  const t1 = T_IN,
    t2 = t1 + T_GO,
    t3 = t2 + T_ARR,
    t4 = t3 + stops.length * T_ST,
    dur = t4 + T_END;
  function camAt(tt) {
    if (tt < t1) return camLerp({ ...camFit, z: camFit.z - 0.6 }, camFit, tt / t1);
    if (tt < t2) return camFit;
    if (tt < t3) return camLerp(camFit, stops.length ? stopCam(0) : camB, (tt - t2) / T_ARR);
    if (tt < t4) {
      const i = Math.min(stops.length - 1, Math.floor((tt - t3) / T_ST)),
        u = (tt - t3 - i * T_ST) / T_ST;
      const cur = stopCam(i);
      if (i + 1 < stops.length && u > 0.82) return camLerp(cur, stopCam(i + 1), (u - 0.82) / 0.18);
      return cur;
    }
    return camLerp(stops.length ? stopCam(stops.length - 1) : camB, { ...camB, z: 8 }, Math.min(1, (tt - t4) / 1.2));
  }
  const cams = [];
  for (let k = 0; k <= dur; k += 0.25) cams.push(camAt(k));
  await preloadTiles(cams);

  const { days } = dayCount(t.d0, t.d1),
    total = costTotal(t),
    cp = costParts(t);
  const goTxt = `${(TR[tr] || TR.car).v} ${pShort(t.to)}`;
  const cues = [
    { t: 0.2, f: 660, d: 0.08 },
    { t: t1, f: 520, d: 0.18 },
    { t: t2, f: 880, d: 0.12 },
    ...stops.map((_, i) => ({ t: t3 + i * T_ST + 0.2, f: 740, d: 0.07 })),
    { t: t4 + 0.3, f: 990, d: 0.14 },
  ];

  function drawRoute(c, cm, u) {
    const a = toScr(cm, A),
      b = toScr(cm, B);
    c.save();
    c.setLineDash([3, 18]);
    c.lineCap = 'round';
    c.lineWidth = 8;
    c.strokeStyle = 'rgba(11,85,89,.45)';
    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const s = toScr(cm, path(k / 40));
      k ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]);
    }
    c.stroke();
    c.setLineDash([]);
    c.lineWidth = 9;
    c.strokeStyle = TEAL;
    c.beginPath();
    const n = Math.max(1, Math.round(60 * u));
    for (let k = 0; k <= n; k++) {
      const s = toScr(cm, path((k / n) * u));
      k ? c.lineTo(s[0], s[1]) : c.moveTo(s[0], s[1]);
    }
    if (u > 0) c.stroke();
    c.restore();
    dot(c, a[0], a[1], TEAL);
    dot(c, b[0], b[1], CORAL, 15);
    label(c, pShort(t.from), a[0], a[1] - 58, 28);
    label(c, pShort(t.to), b[0], b[1] + 52, 30);
  }

  function drawStop(c, cm, i, u) {
    const p = stops[i],
      ims = imgs[i];
    // หมุดทุกที่ (ที่ผ่านมาแล้วจาง)
    for (let k = 0; k < SP.length; k++) {
      const s = toScr(cm, SP[k].w);
      if (s[0] < -40 || s[0] > CW + 40 || s[1] < -40 || s[1] > CH + 40) continue;
      dot(c, s[0], s[1], k === i ? CORAL : k < i ? '#9AA5A6' : TEAL, k === i ? 16 : 11);
      if (k === i) tx(c, String(k + 1), s[0], s[1] + 8, 22, '#fff', 'center', 600);
    }
    const a = ease(Math.min(1, u / 0.18)) * (u > 0.86 ? Math.max(0, 1 - (u - 0.86) / 0.14) : 1);
    if (a <= 0) return;
    c.save();
    c.globalAlpha = a;
    c.translate(0, (1 - a) * 60);
    const x = 40,
      w = CW - 80,
      ph = ims.length ? 520 : 0,
      y = CH - 140 - ph - 230;
    c.shadowColor = 'rgba(0,0,0,.18)';
    c.shadowBlur = 30;
    c.fillStyle = '#fff';
    rr(c, x, y, w, ph + 230, 34);
    c.fill();
    c.shadowColor = 'transparent';
    if (ims.length) {
      const per = 0.86 / ims.length,
        j = Math.min(ims.length - 1, Math.floor(u / per)),
        v = (u - j * per) / per;
      c.save();
      rr(c, x + 16, y + 16, w - 32, ph - 16, 24);
      c.clip();
      const im = ims[j],
        z = 1 + 0.06 * v;
      c.translate(x + w / 2, y + 16 + (ph - 16) / 2);
      c.scale(z, z);
      cover(c, im, -(w - 32) / 2, -(ph - 16) / 2, w - 32, ph - 16);
      c.restore();
      if (ims.length > 1)
        for (let k = 0; k < ims.length; k++) {
          c.fillStyle = k === j ? '#fff' : 'rgba(255,255,255,.5)';
          c.beginPath();
          c.arc(x + w / 2 + (k - (ims.length - 1) / 2) * 22, y + ph - 18, 6, 0, Math.PI * 2);
          c.fill();
        }
    }
    const ty = y + ph + 20;
    c.fillStyle = INK;
    rr(c, x + 24, ty + 8, 150, 42, 21);
    c.fill();
    tx(
      c,
      `วันที่ ${+p.day || 1} · ${i + 1}/${stops.length}`,
      x + 99,
      ty + 38,
      22,
      '#fff',
      'center',
      500,
      '"IBM Plex Sans Thai"'
    );
    tx(c, KIND[p.kind] || KIND.see, x + w - 28, ty + 38, 24, '#5C5F61', 'right', 500, '"IBM Plex Sans Thai"');
    wtx(c, p.title || '', x + 28, ty + 104, 44, INK, w - 56, 1, 1.2, 'left', 500);
    const meta = [p.cost ? baht(p.cost) + '/คน' : '', p.dur ? 'อยู่ ' + p.dur : ''].filter(Boolean).join(' · ');
    if (p.note) wtx(c, p.note, x + 28, ty + 152, 26, '#3D4347', w - 56, 1, 1.3, 'left', 400, '"IBM Plex Sans Thai"');
    if (meta) tx(c, meta, x + 28, ty + (p.note ? 196 : 152), 26, TEAL, 'left', 600, '"IBM Plex Sans Thai"');
    c.restore();
  }

  function drawEnd(c, u) {
    const a = ease(Math.min(1, u / 0.25));
    c.fillStyle = `rgba(247,245,240,${0.9 * a})`;
    c.fillRect(0, 0, CW, CH);
    c.save();
    c.globalAlpha = a;
    c.translate(0, (1 - a) * 40);
    tx(c, pShort(t.to), CW / 2, 250, 30, TEAL, 'center', 600, '"IBM Plex Sans Thai"');
    wtx(c, t.title, CW / 2, 320, 54, INK, CW - 120, 2, 1.2, 'center', 500);
    const st = [
      [durTxt(t), 'ทริปนี้'],
      [`${(t.stops || []).length} ที่`, 'ที่เที่ยว + ร้าน'],
      [total ? baht(total) : '–', 'ต่อคน'],
    ];
    st.forEach(([v, l], k) => {
      const cx = 140 + k * 220;
      tx(c, v, cx, 500, 40, INK, 'center', 500);
      tx(c, l, cx, 540, 24, '#5C5F61', 'center', 400, '"IBM Plex Sans Thai"');
    });
    if (total) {
      const rows = [
        ['เดินทาง', cp.tr],
        ['ที่พัก', cp.stay],
        ['กิน', cp.eat],
        ['เที่ยว', cp.see],
      ].filter((r) => r[1] > 0);
      const mx = Math.max(...rows.map((r) => r[1]));
      rows.forEach(([l, v], k) => {
        const y = 640 + k * 84,
          bw = (CW - 340) * (v / mx) * ease(clamp((u - 0.15 - k * 0.08) / 0.4, 0, 1));
        tx(c, l, 70, y + 30, 28, INK, 'left', 500, '"IBM Plex Sans Thai"');
        c.fillStyle = '#E7E3DA';
        rr(c, 200, y + 6, CW - 340, 34, 17);
        c.fill();
        c.fillStyle = k === 0 ? TEAL : CORAL;
        if (bw > 34) {
          rr(c, 200, y + 6, bw, 34, 17);
          c.fill();
        }
        tx(c, baht(v), CW - 60, y + 32, 26, INK, 'right', 600, '"IBM Plex Sans Thai"');
      });
    }
    if (die) c.drawImage(die, CW / 2 - 130, CH - 190, 70, 61);
    tx(c, '#เต๋าทอย', CW / 2 + 40, CH - 145, 40, INK, 'center', 600);
    tx(c, 'taotoy.vercel.app', CW / 2, CH - 90, 24, '#5C5F61', 'center', 400, '"IBM Plex Sans Thai"');
    c.restore();
  }

  function draw(c, tt) {
    const cm = camAt(tt);
    drawTiles(c, cm);
    if (tt < t3) {
      const u = tt < t1 ? 0 : clamp((tt - t1) / T_GO, 0, 1),
        e = easeIO(u);
      drawRoute(c, cm, e);
      if (tt < t2 + 0.4) {
        const w = path(e),
          w2 = path(Math.min(1, e + 0.01)),
          s = toScr(cm, w),
          s2 = toScr(cm, w2);
        vehicle(c, s[0], s[1], tr, Math.atan2(s2[1] - s[1], s2[0] - s[0]));
      }
      const head = tt < t2 ? goTxt : `ถึงแล้ว! ${pShort(t.to)}`,
        sub =
          tt < t2 ? `${durTxt(t)} · จาก${pShort(t.from)}` : `${days > 1 ? `${days} วัน` : '1 วัน'} · ${stops.length} ที่`;
      topCard(c, head, sub, tr, ease(Math.min(1, tt / 0.6)));
    } else if (tt < t4) {
      const i = Math.min(stops.length - 1, Math.floor((tt - t3) / T_ST));
      drawStop(c, cm, i, (tt - t3 - i * T_ST) / T_ST);
    } else drawEnd(c, (tt - t4) / T_END);
    c.font = '400 18px "IBM Plex Sans Thai",sans-serif';
    c.fillStyle = 'rgba(31,37,40,.7)';
    c.textAlign = 'left';
    c.fillText(MAP_TILES.attr, 24, CH - 24);
  }
  const safe = String(t.title || 'trip')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .slice(0, 40);
  return { dur, draw, cues, name: `taotoy-trip-${safe}` };
}

export function openTravelClip(t) {
  openStory({ build: () => buildTravelStory(t), travel: t });
}
