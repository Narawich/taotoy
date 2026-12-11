import { LBY, LINES } from '../data.js';
import { Store } from '@store';
import { $, PLACES, esc, okUrl, reviews } from '../core.js';
import { groupForPlace, normName, shopAgg, simName } from '../reviews/shops.js';
import { MAPTILER_KEY } from '../clip/map.js';
import { mtPois } from './pois.js';
import { ME, maskName, nameCache } from '../account.js';
import { arPinCancel } from './pin.js';
import { openShopPlace } from '../shop.js';
import { drawAdmin, renderAdmin, toast } from '../admin.js';
import { writeGate } from '../auth.js';

export let SWEET, LFP, STA_DB, STAP, NOM_T, GEOFILL;

export function set_STA_DB(v) {
  return (STA_DB = v);
}

/* area map: ร้านรอบสถานี (OpenStreetMap) */
export const OVP = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
/* Overpass ตอนคนใช้เยอะจะตอบ 200 แต่ข้อมูลว่าง พร้อม remark ว่า timeout/error: ถือว่าล้มเหลว ไม่ใช่ "ไม่มีร้าน" */
export const ovpFailed = (d) => !d || (d.remark && /error|timed? ?out|runtime|out of memory/i.test(d.remark));
export const KIND_TH = {
  restaurant: 'ร้านอาหาร',
  cafe: 'คาเฟ่',
  fast_food: 'ร้านด่วน',
  food_court: 'ศูนย์อาหาร',
  bar: 'บาร์',
  pub: 'ผับ',
  ice_cream: 'ไอศกรีม',
  biergarten: 'ลานเบียร์',
  bakery: 'เบเกอรี่',
  coffee: 'ร้านกาแฟ',
  pastry: 'ขนม',
  deli: 'เดลี',
  tea: 'ร้านชา',
  user: 'ร้านที่ผู้เล่นปัก',
};
export function dist(a, b, c, d) {
  const R = 6371e3,
    r = Math.PI / 180,
    x = (c - a) * r,
    y = (d - b) * r,
    h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const mtxt = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' ม.' : (m / 1000).toFixed(1) + ' กม.');
export function lsGet(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch (e) {
    return null;
  }
}
export function lsSet(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
}
export function loadLeaflet() {
  if (window.L && window.L.map) return Promise.resolve(window.L);
  if (LFP) return LFP;
  LFP = new Promise((res, rej) => {
    const c = document.createElement('link');
    c.rel = 'stylesheet';
    c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
    document.head.appendChild(c);
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
    sc.onload = () => (window.L && window.L.map ? res(window.L) : rej(new Error('leaflet')));
    sc.onerror = () => {
      LFP = null;
      rej(new Error('leaflet'));
    };
    document.head.appendChild(sc);
  });
  return LFP;
}
export async function ovp(q) {
  let err = null;
  for (const u of OVP) {
    try {
      const r = await fetch(u, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(q),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      if (r.ok) {
        const d = await r.json();
        if (!ovpFailed(d)) return d;
        err = new Error('overpass: ' + d.remark);
        continue;
      }
      err = new Error('http ' + r.status);
    } catch (e) {
      err = e;
    }
  }
  throw err || new Error('overpass');
}
export const reEsc = (x) => String(x).replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
export async function allStations() {
  const C = lsGet('bkkrail.sta');
  if (C && C.list && C.list.length && Date.now() - C.ts < 30 * 864e5) return C.list;
  if (STAP) return STAP;
  STAP = (async () => {
    const bb = '(13.3,100.1,14.4,101.1)',
      q = `[out:json][timeout:60];(nwr["railway"~"^(station|halt|stop)$"]${bb};nwr["public_transport"="station"]["train"="yes"]${bb};nwr["public_transport"="station"]["subway"="yes"]${bb};nwr["public_transport"="station"]["light_rail"="yes"]${bb};nwr["public_transport"="station"]["monorail"="yes"]${bb};nwr["station"~"^(subway|light_rail|monorail)$"]${bb};);out center tags;`;
    const d = await ovp(q);
    const list = (d.elements || [])
      .map((e) => {
        const t = e.tags || {},
          la = typeof e.lat === 'number' ? e.lat : e.center && e.center.lat,
          lo = typeof e.lon === 'number' ? e.lon : e.center && e.center.lon;
        if (typeof la !== 'number') return null;
        return [
          +la.toFixed(6),
          +lo.toFixed(6),
          t.name || '',
          t['name:th'] || '',
          t['name:en'] || '',
          [t.ref, t['ref:BTS'], t['ref:MRT'], t['railway:ref'], t.local_ref].filter(Boolean).join(';'),
          [t.network, t.operator, t.subway && 'subway', t.light_rail && 'light_rail', t.monorail && 'monorail']
            .filter(Boolean)
            .join(' '),
        ];
      })
      .filter(Boolean);
    if (list.length) lsSet('bkkrail.sta', { ts: Date.now(), list });
    return list;
  })();
  try {
    return await STAP;
  } finally {
    STAP = null;
  }
}
export function stNorm(x) {
  return normName(
    String(x || '')
      .replace(/\(.*?\)/g, '')
      .replace(/สถานีรถไฟฟ้า|สถานีรถไฟ|สถานี|รถไฟฟ้า|station|\bbts\b|\bmrt\b|\barl\b|\bsrt\b/gi, '')
  );
}
export const SYS_RE = {
  BTS: /bts|skytrain|บีทีเอส|light_rail/i,
  MRT: /mrt|metro|เอ็มอาร์ที|bem|รฟม|subway|monorail/i,
  ARL: /airport|แอร์พอร์ต|arl/i,
  SRT: /srt|red line|สายสีแดง|รฟท/i,
};
export function stCands(list, l, x) {
  const nt = stNorm(x.t),
    ne = stNorm(x.e),
    code = String(x.c).toUpperCase(),
    sre = SYS_RE[l.sys],
    out = [];
  for (const c of list) {
    const refs = c[5]
      .toUpperCase()
      .split(/[;,\s]+/)
      .filter(Boolean);
    let sc = Math.max(
      simName(nt, stNorm(c[2])),
      simName(nt, stNorm(c[3])),
      simName(ne, stNorm(c[4])),
      simName(ne, stNorm(c[2]))
    );
    if (refs.includes(code)) sc = Math.max(sc, 1) + 1;
    if (sc < 0.8) continue;
    if (sre && sre.test(c[6] + ' ' + c[2] + ' ' + c[4])) sc += 0.3;
    out.push({ c, sc });
  }
  return out.sort((a, b) => b.sc - a.sc);
}
export async function stationGeo(l, s) {
  const k = l.id + ':' + s.c;
  if (STA_DB[k]) return { g: STA_DB[k], src: 'db' };
  const G = lsGet('bkkrail.geo2') || {};
  if (G[k]) return { g: G[k], src: 'osm' };
  let list = [];
  try {
    list = await allStations();
  } catch (e) {}
  const i = l.s.indexOf(s);
  const top = (x) => {
    const kk = l.id + ':' + x.c;
    if (STA_DB[kk]) return STA_DB[kk];
    if (G[kk]) return G[kk];
    const c = stCands(list, l, x)[0];
    return c ? [c.c[0], c.c[1]] : null;
  };
  const near = [];
  for (const d of [-1, 1, -2, 2, -3, 3]) {
    const x = l.s[i + d];
    if (!x) continue;
    const g = top(x);
    if (g) near.push({ g, d });
  }
  let est = null;
  const pv = near.find((n) => n.d < 0),
    nx = near.find((n) => n.d > 0);
  if (pv && nx) {
    const t = -pv.d / (nx.d - pv.d);
    est = [pv.g[0] + (nx.g[0] - pv.g[0]) * t, pv.g[1] + (nx.g[1] - pv.g[1]) * t];
  }
  const cs = stCands(list, l, s);
  let g = null;
  if (cs.length) {
    const best = cs[0].sc;
    const pool = cs.filter((x) => x.sc >= best - 0.35);
    if (est) pool.sort((a, b) => dist(a.c[0], a.c[1], est[0], est[1]) - dist(b.c[0], b.c[1], est[0], est[1]));
    const b0 = pool[0];
    if (!est || dist(b0.c[0], b0.c[1], est[0], est[1]) < 5000) {
      const same = pool.filter((x) => dist(x.c[0], x.c[1], b0.c[0], b0.c[1]) < 400);
      g = [same.reduce((a, x) => a + x.c[0], 0) / same.length, same.reduce((a, x) => a + x.c[1], 0) / same.length];
    }
  }
  if (g) {
    G[k] = g;
    lsSet('bkkrail.geo2', G);
    return { g, src: 'osm' };
  }
  try {
    const n = await nomStation(l, s, est);
    if (n) {
      G[k] = n;
      lsSet('bkkrail.geo2', G);
      return { g: n, src: 'nom' };
    }
  } catch (e) {}
  if (est) return { g: est, src: 'est' };
  if (near[0]) return { g: near[0].g, src: 'est' };
  return null;
}
export async function nomStation(l, s, est) {
  const wait = Math.max(0, NOM_T + 1100 - Date.now());
  if (wait) await new Promise((r) => setTimeout(r, wait));
  NOM_T = Date.now();
  const qs = [`${s.e} station`, `สถานี${s.t}`];
  let best = null;
  for (const q of qs) {
    const u =
      'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=th&bounded=1&viewbox=100.1,14.4,101.1,13.3&accept-language=th&q=' +
      encodeURIComponent(q);
    const r = await fetch(u, { headers: { Accept: 'application/json' } });
    if (!r.ok) continue;
    const arr = await r.json();
    const ok = (arr || [])
      .filter(
        (x) =>
          /railway|public_transport|building/.test(x.category || x.class || '') &&
          /station|halt|stop|train_station|platform/.test(x.type || '')
      )
      .map((x) => ({ g: [+x.lat, +x.lon], nm: String(x.name || x.display_name || '') }));
    const pool = ok.filter(
      (x) => simName(stNorm(x.nm), stNorm(s.t)) >= 0.75 || simName(stNorm(x.nm), stNorm(s.e)) >= 0.75
    );
    if (!pool.length) continue;
    if (est) pool.sort((a, b) => dist(a.g[0], a.g[1], est[0], est[1]) - dist(b.g[0], b.g[1], est[0], est[1]));
    const c = pool[0];
    if (est && dist(c.g[0], c.g[1], est[0], est[1]) > 5000) continue;
    best = c.g;
    break;
  }
  return best;
}
export function geoFillHTML() {
  const all = LINES.flatMap((l) => l.s.map((x) => ({ l, x }))),
    have = all.filter((o) => STA_DB[o.l.id + ':' + o.x.c]).length,
    miss = (GEOFILL && GEOFILL.miss) || [];
  return `<div class="adm"><div class="admh"><span class="chip-cat">พิกัดสถานี</span><span class="small">ตั้งไว้แล้ว ${have}/${all.length} สถานี</span></div><p class="admr" style="margin:6px 0">ระบบจะหาตำแหน่งทุกสถานีจาก OpenStreetMap แล้วบันทึกในฐานข้อมูล ทุกคนเปิดแผนที่ร้านได้ทันทีไม่ต้องค้นเอง (ใช้เวลาไม่กี่นาที ปล่อยหน้านี้เปิดไว้)</p>
  ${GEOFILL && GEOFILL.run ? `<p style="margin:6px 0;font-weight:500">${esc(GEOFILL.msg)}</p><button type="button" id="gfStop">หยุด</button>` : `<button type="button" class="primary" id="gfGo" style="width:100%">${have < all.length ? 'หาพิกัดสถานีที่ยังไม่มี' : 'ตรวจหาพิกัดใหม่ทั้งหมด'}</button>`}
  ${miss.length ? `<p class="small" style="margin:10px 0 4px">หาไม่เจอ ${miss.length} สถานี กดเพื่อไปตั้งหมุดเอง:</p><div style="display:flex;flex-wrap:wrap;gap:6px">${miss.map((o) => `<button type="button" data-gfo="${esc(o.l.id)}|${o.i}" style="min-height:34px;font-size:13px">${esc(o.x.c)} ${esc(o.x.t)}</button>`).join('')}</div>` : ''}</div>`;
}
export async function geoFillRun() {
  if (!ME.admin || !Store.setStationGeo) return;
  const all = LINES.flatMap((l) => l.s.map((x, i) => ({ l, x, i }))),
    redo = !all.some((o) => !STA_DB[o.l.id + ':' + o.x.c]);
  GEOFILL = { run: true, msg: 'กำลังโหลดข้อมูลสถานี...', miss: [] };
  renderAdmin();
  const G = lsGet('bkkrail.geo2') || {};
  let n = 0,
    ok = 0;
  for (const o of all) {
    if (!GEOFILL.run) break;
    const k = o.l.id + ':' + o.x.c;
    n++;
    if (STA_DB[k] && !redo) continue;
    GEOFILL.msg = `${n}/${all.length} · ${o.x.c} ${o.x.t}`;
    renderAdmin();
    if (redo) (delete G[k], lsSet('bkkrail.geo2', G));
    let r = null;
    try {
      r = await stationGeo(o.l, o.x);
    } catch (e) {}
    if (r && (r.src === 'osm' || r.src === 'nom' || r.src === 'db')) {
      try {
        if (r.src !== 'db') await Store.setStationGeo(o.l.id, o.x.c, +r.g[0].toFixed(6), +r.g[1].toFixed(6));
        STA_DB[k] = r.g;
        ok++;
      } catch (e) {
        GEOFILL.miss.push(o);
      }
    } else GEOFILL.miss.push(o);
  }
  GEOFILL.run = false;
  GEOFILL.msg = '';
  renderAdmin();
  toast(`บันทึกพิกัดเพิ่ม ${ok} สถานี${GEOFILL.miss.length ? ` · ยังไม่เจอ ${GEOFILL.miss.length}` : ''}`);
}
/* รัศมีรายชื่อร้านรอบสถานี (v3.6: 800 → 1200 ม. ให้เห็นร้านที่อยู่ระหว่างสองสถานี) */
export const AREA_R = 1200;
/* สถานีใกล้จุดหนึ่ง (ทุกสาย · สถานีร่วมนับครั้งเดียว) ใช้บอก "ใกล้สถานีไหนกว่า" */
export function nearStations(lat, lng, max = 1500, n = 3) {
  const ls = lsGet('bkkrail.geo2') || {},
    best = new Map();
  for (const l of LINES)
    for (const x of l.s) {
      const k = l.id + ':' + x.c,
        g = STA_DB[k] || ls[k];
      if (!g) continue;
      const d = dist(lat, lng, g[0], g[1]);
      if (d > max) continue;
      const b = best.get(x.t);
      if (!b || b.d > d) best.set(x.t, { t: x.t, d, line: l.id, code: x.c });
    }
  return [...best.values()].sort((a, b) => a.d - b.d).slice(0, n);
}
export function geoKnown(line, code) {
  const k = line + ':' + code;
  return STA_DB[k] || (lsGet('bkkrail.geo2') || {})[k] || null;
}
/* รายชื่อร้านผ่านเซิร์ฟเวอร์เรา (api/places.js บน Vercel) ซึ่งแคชผลไว้ที่ CDN 14 วัน:
   คนต่อไปที่เปิดสถานีเดิมได้ทันที และไม่ขึ้น "0" ตอน Overpass ล่ม · ไม่มี /api (เช่นเปิดในเครื่อง) จะข้ามไปถาม Overpass ตรง */
export async function viaApi(lat, lng) {
  if (!/^https?:$/.test(location.protocol)) return null;
  const ac = new AbortController(),
    t = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(`/api/places?v=3&lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`, { signal: ac.signal });
    if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return null;
    const d = await r.json();
    return d && Array.isArray(d.elements) ? d : null;
  } finally {
    clearTimeout(t);
  }
}
export async function areaOsm(k, lat, lng) {
  const C = lsGet('bkkrail.osm3') || {};
  if (C[k] && C[k].list.length && Date.now() - C[k].ts < 6 * 3600e3) return C[k].list;
  // 1) ข้อมูลแผนที่ MapTiler (เร็ว เสถียร มีร้านชุดเดียวกับที่เห็นบนแผนที่)
  let mt = null;
  try {
    mt = await mtPois(lat, lng, AREA_R);
  } catch (e) {}
  if (mt && mt.length) {
    const N = {};
    Object.keys(C)
      .sort((x, y) => C[y].ts - C[x].ts)
      .slice(0, 5)
      .forEach((x) => (N[x] = C[x]));
    N[k] = { ts: Date.now(), list: mt };
    lsSet('bkkrail.osm3', N);
    return mt;
  }
  // 2) เซิร์ฟเวอร์เรา (Overpass + แคช) 3) Overpass ตรง
  const a = `(around:${AREA_R},${lat.toFixed(6)},${lng.toFixed(6)})`,
    q = `[out:json][timeout:25];(nwr${a}["amenity"~"^(restaurant|cafe|fast_food|food_court|bar|pub|ice_cream|biergarten)$"]["name"];nwr${a}["shop"~"^(bakery|coffee|pastry|deli|tea)$"]["name"];);out center 500;`;
  let d = null;
  try {
    d = await viaApi(lat, lng);
  } catch (e) {}
  // ได้รายชื่อว่างจากเซิร์ฟเวอร์เรา: ถาม Overpass ตรงอีกรอบให้แน่ใจ
  if (!d || !(d.elements || []).length) d = await ovp(q);
  const list = (d.elements || [])
    .map((e) => {
      const t = e.tags || {},
        la = typeof e.lat === 'number' ? e.lat : e.center && e.center.lat,
        lo = typeof e.lon === 'number' ? e.lon : e.center && e.center.lon;
      if (typeof la !== 'number' || !/^(node|way|relation)$/.test(e.type)) return null;
      return {
        id: 'osm:' + e.type[0] + e.id,
        name: String(t['name:th'] || t.name || '').slice(0, 80),
        en: String(t['name:en'] || '').slice(0, 80),
        kind: t.amenity || t.shop || '',
        lat: la,
        lng: lo,
        src: 'osm',
      };
    })
    .filter((x) => x && x.name.trim());
  const keys = Object.keys(C)
      .sort((x, y) => C[y].ts - C[x].ts)
      .slice(0, 5),
    N = {};
  keys.forEach((x) => (N[x] = C[x]));
  if (list.length) N[k] = { ts: Date.now(), list }; // ไม่จำผลว่าง (อาจเป็นเพราะเซิร์ฟเวอร์ไม่ว่าง)
  lsSet('bkkrail.osm3', N);
  return list;
}
export const AR = {
  lid: null,
  i: 0,
  geo: null,
  osm: [],
  map: null,
  lay: null,
  me: null,
  sel: null,
  filter: 'all',
  pin: null,
  pinMk: null,
  photo: null,
  dupOk: false,
  busy: false,
  pick: false,
  q: '',
  _show: [],
};
const AR_TINT = ['#fde3c8', '#fff1b8', '#dcebff', '#e2f5d8', '#ffd9e2', '#ece6ff'];
/* รายชื่อร้านใต้แผนที่: เรียงจากใกล้ไปไกล ค้นหาได้ ร้านที่มีรีวิวโชว์ดาว */
export function arRenderList() {
  const box = $('arRows');
  if (!box || !AR.lid) return;
  const l = LBY[AR.lid],
    s = l.s[AR.i],
    c = AR.geo || AR.me,
    q = AR.q.trim().toLowerCase();
  const rows = AR._show
    .map((p) => ({ p, d: c ? dist(c[0], c[1], p.lat, p.lng) : 0 }))
    .filter(({ p }) => !q || (p.name + ' ' + (p.en || '')).toLowerCase().includes(q))
    .sort((a, b) => a.d - b.d);
  $('arCount').textContent = (AR.pick ? 'เลือกร้านที่จะรีวิว · ' : `ร้านรอบสถานี${s.t} · `) + rows.length + ' ร้าน';
  if (!rows.length) {
    box.innerHTML = `<div class="arempty">${q ? 'ไม่เจอร้านชื่อนี้แถวนี้' : AR.osm.length || AR.loaded ? 'ยังไม่มีร้านในรายชื่อ' : 'กำลังโหลดรายชื่อร้าน...'}<br>ปักร้านเพิ่มได้ที่ปุ่มด้านล่าง</div>`;
    return;
  }
  const hint = (p, d) => {
    if (!c || d < 500) return '';
    const o = nearStations(+p.lat, +p.lng, d - 100, 1)[0];
    return o && o.t !== s.t ? ` · ใกล้${o.t}กว่า (${mtxt(o.d)})` : '';
  };
  box.innerHTML = rows
    .slice(0, 150)
    .map(({ p, d }, k) => {
      const st = pStats(p.id),
        pend = p.src === 'user' && p.status === 'pending',
        ini = [...String(p.name).replace(/^ร้าน\s*/, '')][0] || '?';
      return `<button type="button" class="arrow" role="listitem" data-pid="${esc(p.id)}"><span class="ic" style="background:${AR_TINT[k % AR_TINT.length]}" aria-hidden="true">${esc(ini)}</span><span class="tx"><b>${esc(p.name)}</b><span>${esc(KIND_TH[p.kind] || 'ร้าน')}${c ? ' · ' + mtxt(d) + hint(p, d) : ''}</span></span><span class="rt">${pend ? '<span class="pd">รอตรวจ</span>' : st.n ? `<b>${st.avg ? '★ ' + st.avg.toFixed(1) : 'รีวิว'}</b>${st.n} รีวิว` : 'ยังไม่มีรีวิว'}</span></button>`;
    })
    .join('');
}
/* เลื่อนแผนที่ให้จุดอยู่ครึ่งบน (ครึ่งล่างเป็นรายชื่อ) */
export function arCenter(c, z) {
  if (!AR.map) return;
  AR.map.setView(c, z || 17, { animate: false });
  const h = $('area').classList.contains('lmin') ? 0 : ($('arList').offsetHeight || 0) / 2;
  if (h) AR.map.panBy([0, h], { animate: false });
}
export function areaOpen() {
  return $('area').classList.contains('show');
}
export function closeArea() {
  $('area').classList.remove('show');
  arPinCancel(true);
  $('arCard').hidden = true;
  AR.sel = null;
}
export function arMsg(h) {
  $('arMsg').innerHTML = h || '';
}
export function pendPlaces() {
  return ME.admin ? PLACES.filter((p) => p.status === 'pending') : [];
}
export function admPlaceHTML(p) {
  const l = LBY[p.line],
    s = l && l.s.find((x) => x.c === p.code),
    g = geoKnown(p.line, p.code),
    d = new Date(p.ts || Date.now());
  return `<div class="adm"><div class="admh"><span class="chip-cat">ร้านใหม่</span><span class="small">${s ? esc('สถานี' + s.t) : ''} · ${d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span></div>${okUrl(p.photo) ? `<img src="${esc(p.photo)}" alt="รูปหน้าร้าน" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px">` : '<p class="admr">ไม่มีรูปหน้าร้าน</p>'}<p style="margin:8px 0 4px;font:500 18px Mitr,sans-serif">${esc(p.name)}</p><p class="small" style="margin:0 0 8px">${g ? 'ห่างสถานี ' + mtxt(dist(g[0], g[1], p.lat, p.lng)) + ' · ' : ''}<b class="who" data-uid="${esc(p.by || '')}">โดย ${esc(maskName(nameCache[p.by]))}</b> · <a href="https://www.openstreetmap.org/?mlat=${+p.lat}&mlon=${+p.lng}#map=19/${+p.lat}/${+p.lng}" target="_blank" rel="noopener">ดูตำแหน่งบนแผนที่</a></p><div class="admact"><button type="button" data-pa="${esc(p.id)}" data-st="approved" class="primary">อนุมัติ ขึ้นแผนที่</button><button type="button" class="danger" data-pa="${esc(p.id)}" data-st="rejected">ไม่อนุมัติ</button></div></div>`;
}
export function arAll() {
  const l = LBY[AR.lid],
    s = l.s[AR.i],
    c0 = AR.geo,
    near = (p) => !!c0 && typeof +p.lat === 'number' && dist(c0[0], c0[1], +p.lat, +p.lng) <= AREA_R,
    // ร้านที่ปักไว้กับสถานีอื่นแต่อยู่ในรัศมีนี้ก็แสดงด้วย (ร้านอยู่ระหว่างสองสถานี)
    u = PLACES.filter(
      (p) =>
        p.status !== 'rejected' &&
        ((p.line === AR.lid && p.code === s.c) || ((p.status === 'approved' || p.by === ME.id) && near(p)))
    ).map((p) => ({
      ...p,
      kind: 'user',
      src: 'user',
    }));
  const have = new Set([...AR.osm.map((p) => p.id), ...u.map((p) => p.id)]);
  const extra = {};
  reviews.forEach((r) => {
    if (
      r.place &&
      !have.has(r.place) &&
      typeof r.plat === 'number' &&
      ((r.line === AR.lid && r.code === s.c) || near({ lat: r.plat, lng: r.plng })) &&
      !extra[r.place]
    )
      extra[r.place] = { id: r.place, name: r.shop, lat: r.plat, lng: r.plng, kind: '', src: 'rv' };
  });
  AR._all = [...AR.osm, ...u, ...Object.values(extra)];
  return AR._all;
}
export function pStats(id) {
  const p = (AR._all || []).find((x) => x.id === id);
  const g = p ? groupForPlace(p, AR.lid, LBY[AR.lid].s[AR.i].c) : null;
  if (!g) return { n: 0, avg: 0 };
  const a = shopAgg(g);
  return { n: a.n, avg: a.avg };
}
export function arChips(all) {
  const c = {
    all: all.length,
    food: all.filter((p) => !SWEET.has(p.kind)).length,
    sweet: all.filter((p) => SWEET.has(p.kind)).length,
    rv: all.filter((p) => pStats(p.id).n).length,
  };
  $('arChips').innerHTML =
    [
      ['all', 'ทั้งหมด'],
      ['food', 'ร้านอาหาร'],
      ['sweet', 'คาเฟ่ ขนม'],
      ['rv', 'รีวิวแล้ว'],
    ]
      .map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${AR.filter === k}">${t} ${c[k]}</button>`)
      .join('') + (ME.admin ? `<button type="button" data-f="_mv">ย้ายหมุดสถานี</button>` : '');
}
export function arRender() {
  const LF = window.L;
  if (!AR.map || !LF) return;
  AR.lay.clearLayers();
  const l = LBY[AR.lid],
    s = l.s[AR.i],
    all = arAll();
  arChips(all);
  const show = all.filter(
    (p) =>
      AR.filter === 'all' ||
      (AR.filter === 'rv' ? pStats(p.id).n > 0 : AR.filter === 'sweet' ? SWEET.has(p.kind) : !SWEET.has(p.kind))
  );
  AR._show = show;
  arRenderList();
  show.forEach((p) => {
    const st = pStats(p.id);
    let m;
    if (p.src === 'user' && p.status === 'pending')
      m = LF.marker([p.lat, p.lng], {
        icon: LF.divIcon({ className: '', html: `<span class="pmk pd">รอตรวจ</span>`, iconSize: [0, 0] }),
      });
    else if (st.n)
      m = LF.marker([p.lat, p.lng], {
        icon: LF.divIcon({
          className: '',
          html: `<span class="pmk">${st.avg ? '★' + st.avg.toFixed(1) : 'รีวิว'} · ${st.n}</span>`,
          iconSize: [0, 0],
        }),
        zIndexOffset: 500,
      });
    else
      m = LF.circleMarker([p.lat, p.lng], {
        radius: p.src === 'user' ? 8 : 7,
        color: '#fff',
        weight: 2,
        fillColor: p.src === 'user' ? '#7c3aed' : SWEET.has(p.kind) ? '#8d6e63' : '#e4572e',
        fillOpacity: 0.95,
        bubblingMouseEvents: false,
      });
    m.bindTooltip(p.name, {
      permanent: true,
      direction: 'right',
      offset: [st.n || p.status === 'pending' ? 14 : 8, 0],
      className: 'plab',
      interactive: false,
    });
    m.on('click', () => arSelect(p.id));
    m.addTo(AR.lay);
  });
  if (AR.geo)
    LF.marker(AR.geo, {
      icon: LF.divIcon({
        className: '',
        html: `<span class="stmk" style="--c:${l.c}">${esc(s.c)} ${esc(s.t)}</span>`,
        iconSize: [0, 0],
      }),
      zIndexOffset: 1000,
      interactive: false,
    }).addTo(AR.lay);
  if (AR.me)
    LF.circleMarker(AR.me, {
      radius: 8,
      color: '#fff',
      weight: 3,
      fillColor: '#1a73e8',
      fillOpacity: 1,
      interactive: false,
    }).addTo(AR.lay);
  if (AR.sel && !AR.pin) arSelect(AR.sel, true);
}
export function arSelect(id, quiet) {
  const p = arAll().find((x) => x.id === id);
  if (!p) return;
  AR.sel = id;
  const st = pStats(id),
    l = LBY[AR.lid],
    dS = AR.geo ? dist(AR.geo[0], AR.geo[1], p.lat, p.lng) : null,
    pend = p.src === 'user' && p.status === 'pending';
  const c = $('arCard');
  c.hidden = false;
  c.innerHTML = `<button class="x" type="button" id="acX" aria-label="ปิด"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h3>${esc(p.name)}</h3><div class="meta">${esc(KIND_TH[p.kind] || 'ร้าน')}${p.en && p.en !== p.name ? ' · ' + esc(p.en) : ''}${dS != null ? ' · ห่างสถานี ' + mtxt(dS) : ''}</div>${pend ? `<div class="pend">รอแอดมินตรวจ · ตอนนี้เห็นเฉพาะคุณและเพื่อนในทริป รีวิวได้ตามปกติ</div>` : ''}${okUrl(p.photo) ? `<img class="pph" src="${esc(p.photo)}" alt="">` : ''}<div class="gst">${st.n ? `<b>${st.avg ? '★ ' + st.avg.toFixed(1) : ''}</b> รีวิวในเกม ${st.n} รายการ` : 'ยังไม่มีใครรีวิวในเกม เป็นคนแรกเลย'}</div>
  <div class="row"><button type="button" class="primary" id="acRv">รีวิวร้านนี้</button>${st.n ? `<button type="button" id="acSee">ดูรีวิว ${st.n}</button>` : ''}<a class="btnlike" href="https://www.google.com/maps/search/?api=1&query=${+p.lat},${+p.lng}" target="_blank" rel="noopener" style="display:grid;place-items:center;min-height:44px;border:1.5px solid var(--line);border-radius:12px;font-size:14px;text-decoration:none;color:inherit">เปิดใน Google Maps</a></div>
  ${ME.admin && p.src === 'user' ? `<div class="row" style="margin-top:8px">${p.status !== 'approved' ? `<button type="button" data-ap="approved">อนุมัติ</button>` : ''}<button type="button" class="danger" data-ap="rejected">ไม่อนุมัติ/ซ่อน</button></div>` : ''}`;
  $('acX').onclick = () => {
    c.hidden = true;
    AR.sel = null;
  };
  $('acRv').onclick = () => writeGate(AR.lid, AR.i, { id: p.id, name: p.name, lat: +p.lat, lng: +p.lng, kind: p.kind });
  const se = $('acSee');
  if (se) se.onclick = () => openShopPlace(p, AR.lid, LBY[AR.lid].s[AR.i].c);
  c.querySelectorAll('[data-ap]').forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          await Store.setPlaceStatus(p.id, b.dataset.ap);
          const x = PLACES.find((q) => q.id === p.id);
          if (x) x.status = b.dataset.ap;
          drawAdmin();
          arRender();
          toast('อัปเดตร้านแล้ว');
        } catch (e) {
          toast('ทำรายการไม่สำเร็จ');
        }
      })
  );
  if (!quiet && AR.map) AR.map.panTo([p.lat, p.lng]);
}
export function arRefresh(pid) {
  if (pid) AR.sel = pid;
  arRender();
}
export async function openArea(lid, i, opt = {}) {
  const l = LBY[lid],
    s = l.s[i];
  AR.lid = lid;
  AR.i = i;
  AR.pick = !!opt.pick;
  AR.q = '';
  AR.loaded = false;
  AR._show = [];
  $('arQ').value = '';
  $('arManual').hidden = !AR.pick;
  $('area').classList.remove('lmin');
  $('arHd').setAttribute('aria-expanded', 'true');
  AR.sel = null;
  AR.filter = 'all';
  AR.osm = [];
  AR.geo = null;
  arPinCancel(true);
  $('arCard').hidden = true;
  $('arCode').textContent = s.c;
  $('arCode').style.background = l.c;
  $('arCode').style.color = l.id === 'yellow' ? '#141414' : '#fff';
  $('arTitle').textContent = (AR.pick ? 'เลือกร้านที่จะรีวิว · ' : 'ร้านรอบสถานี') + s.t;
  arRenderList();
  $('arSub').textContent = `${s.e} · ${l.name}`;
  $('arChips').innerHTML = '';
  $('area').classList.add('show');
  arMsg('กำลังโหลดแผนที่...');
  let LF;
  try {
    LF = await loadLeaflet();
  } catch (e) {
    arMsg('โหลดแผนที่ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองใหม่<br><button type="button" id="arRetry">ลองใหม่</button>');
    $('arRetry').onclick = () => openArea(lid, i);
    return;
  }
  if (!AR.map) {
    AR.map = LF.map('arMap', { zoomControl: false, attributionControl: true }).setView([13.7466, 100.5393], 16);
    (MAPTILER_KEY
      ? LF.tileLayer(`https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}{r}.png?key=${MAPTILER_KEY}`, {
          maxZoom: 19,
          crossOrigin: true,
          attribution:
            '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">&copy; OpenStreetMap</a>',
        })
      : LF.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          crossOrigin: true,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        })
    ).addTo(AR.map);
    AR.lay = LF.layerGroup().addTo(AR.map);
    const zc = () => $('area').classList.toggle('zlo', AR.map.getZoom() < 17);
    AR.map.on('zoomend', zc);
    zc();
    AR.map.on('click', () => {
      if (!AR.pin) {
        $('arCard').hidden = true;
        AR.sel = null;
      }
    });
  }
  setTimeout(() => AR.map.invalidateSize(), 50);
  arMsg('กำลังหาพิกัดสถานี...');
  let rs = null;
  try {
    rs = await stationGeo(l, s);
  } catch (e) {}
  if (AR.lid !== lid || AR.i !== i) return;
  const g = rs && rs.g;
  AR.geoSrc = rs && rs.src;
  if (!g) {
    arMsg(
      `หาพิกัดสถานี${esc(s.t)}ไม่เจอ<br><button type="button" id="arUseMe">ใช้ตำแหน่งของฉันแทน</button>${ME.admin ? '<br><button type="button" id="arSetHere">แอดมิน: ตั้งหมุดสถานีเอง</button>' : ''}`
    );
    const sh = $('arSetHere');
    if (sh)
      sh.onclick = () => {
        arMsg('');
        AR.geo = null;
        stMoveStart();
      };
    $('arUseMe').onclick = async () => {
      try {
        const p = await gps();
        AR.me = p;
        await arLoadAround(p, lid, i, false);
      } catch (e) {
        arMsg('เปิดตำแหน่ง (GPS) ไม่ได้ อนุญาตตำแหน่งในเบราว์เซอร์แล้วลองใหม่');
      }
    };
    return;
  }
  AR.geo = g;
  await arLoadAround(g, lid, i, true);
  if (AR.geoSrc === 'est' && AR.lid === lid)
    toast(ME.admin ? 'ตำแหน่งสถานีนี้เป็นค่าประมาณ แอดมินกด "ย้ายหมุดสถานี" เพื่อแก้ได้' : 'ตำแหน่งสถานีนี้เป็นค่าประมาณจากสถานีข้าง ๆ');
}
export async function arLoadAround(c, lid, i, isSt) {
  const l = LBY[lid],
    s = l.s[i];
  arCenter(c, 17);
  arRender();
  arMsg('กำลังโหลดร้านจาก OpenStreetMap...');
  try {
    AR.osm = await areaOsm(lid + ':' + s.c + (isSt ? '' : ':me'), c[0], c[1]);
    if (AR.lid !== lid) return;
    AR.loaded = true;
    arMsg(AR.osm.length ? '' : 'แถวนี้ยังไม่มีร้านใน OpenStreetMap<br>ปักร้านที่คุณกินได้ที่ปุ่มด้านล่าง');
    if (!AR.osm.length)
      setTimeout(() => {
        if ($('arMsg').textContent.startsWith('แถวนี้')) arMsg('');
      }, 3500);
  } catch (e) {
    arMsg('โหลดรายชื่อร้านไม่สำเร็จ (เซิร์ฟเวอร์แผนที่ไม่ว่าง)<br><button type="button" id="arRetry">ลองใหม่</button>');
    const b = $('arRetry');
    if (b) b.onclick = () => arLoadAround(c, lid, i, isSt);
  }
  arRender();
}
export function gps() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('nogeo'));
    navigator.geolocation.getCurrentPosition((p) => res([p.coords.latitude, p.coords.longitude]), rej, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 20000,
    });
  });
}
export function stMoveStart() {
  if (!ME.admin || !AR.map || AR.pin) return;
  const LF = window.L,
    l = LBY[AR.lid],
    s = l.s[AR.i],
    c = AR.geo || [AR.map.getCenter().lat, AR.map.getCenter().lng];
  AR.pin = { station: true };
  $('arAdd').hidden = true;
  AR.pinMk = LF.marker(c, {
    draggable: true,
    zIndexOffset: 3000,
    icon: LF.divIcon({
      className: '',
      iconSize: [0, 0],
      html: `<span class="stmk" style="--c:${l.c};outline:3px dashed #141414;outline-offset:2px">${esc(s.c)} ${esc(s.t)}</span>`,
    }),
  }).addTo(AR.map);
  const card = $('arCard');
  card.hidden = false;
  card.innerHTML = `<h3>ย้ายหมุดสถานี${esc(s.t)}</h3><div class="meta">ลากป้ายสถานีไปวางตรงตัวสถานีจริง แล้วกดบันทึก ทุกคนจะใช้ตำแหน่งนี้</div><p class="tmsg" id="smMsg"></p><div class="row"><button type="button" id="smCancel">ยกเลิก</button><button type="button" class="primary" id="smSave">บันทึกตำแหน่ง</button></div>`;
  $('smCancel').onclick = () => arPinCancel();
  $('smSave').onclick = async () => {
    const p = AR.pinMk.getLatLng(),
      g = [+p.lat.toFixed(6), +p.lng.toFixed(6)];
    $('smSave').disabled = true;
    try {
      if (Store.setStationGeo) await Store.setStationGeo(AR.lid, s.c, g[0], g[1]);
      STA_DB[AR.lid + ':' + s.c] = g;
      const G = lsGet('bkkrail.geo2') || {};
      G[AR.lid + ':' + s.c] = g;
      lsSet('bkkrail.geo2', G);
      const C = lsGet('bkkrail.osm') || {};
      delete C[AR.lid + ':' + s.c];
      lsSet('bkkrail.osm', C);
      arPinCancel();
      AR.geo = g;
      AR.geoSrc = 'db';
      toast('บันทึกตำแหน่งสถานีแล้ว');
      await arLoadAround(g, AR.lid, AR.i, true);
    } catch (e) {
      $('smMsg').textContent = 'บันทึกไม่สำเร็จ';
      $('smSave').disabled = false;
    }
  };
}

export function init() {
  SWEET = new Set(['cafe', 'ice_cream', 'bakery', 'coffee', 'pastry', 'tea']);
  LFP = null;
  /* พิกัดสถานี: 1) ที่แอดมินตั้งไว้ในฐานข้อมูล 2) จับคู่กับสถานีทั้งหมดใน OpenStreetMap (โหลดครั้งเดียว จำ 30 วัน) ด้วยรหัสสถานี+ชื่อ 3) ประมาณจากสถานีข้าง ๆ */
  STA_DB = {};
  STAP = null;
  /* สำรอง: ค้นชื่อสถานีด้วย Nominatim (ตัวค้นหาของ OpenStreetMap) */
  NOM_T = 0;
  /* แอดมิน: หาพิกัดทุกสถานีครั้งเดียว แล้วบันทึกให้ทุกคนใช้ */
  GEOFILL = null;
  $('arBack').addEventListener('click', closeArea);
  $('arHd').addEventListener('click', () => {
    const min = $('area').classList.toggle('lmin');
    $('arHd').setAttribute('aria-expanded', String(!min));
  });
  $('arQ').addEventListener('input', (e) => {
    AR.q = e.target.value;
    arRenderList();
  });
  $('arQ').addEventListener('focus', () => {
    $('area').classList.remove('lmin');
    $('arHd').setAttribute('aria-expanded', 'true');
  });
  $('arRows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pid]');
    if (!b) return;
    const p = (AR._all || []).find((x) => x.id === b.dataset.pid);
    if (!p) return;
    if (AR.pick) writeGate(AR.lid, AR.i, { id: p.id, name: p.name, lat: +p.lat, lng: +p.lng, kind: p.kind });
    else arSelect(p.id);
  });
  $('arManual').addEventListener('click', () => writeGate(AR.lid, AR.i, null, { manual: true }));
  $('arChips').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.f === '_mv') {
      stMoveStart();
      return;
    }
    AR.filter = b.dataset.f;
    arRender();
  });
  $('arMe').addEventListener('click', async () => {
    try {
      AR.me = await gps();
      arRender();
      AR.map && AR.map.setView(AR.me, 17);
    } catch (e) {
      toast('เปิดตำแหน่ง (GPS) ไม่ได้ อนุญาตตำแหน่งในเบราว์เซอร์ก่อน');
    }
  });
}
