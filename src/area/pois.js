/* รายชื่อร้านจากข้อมูลแผนที่ของ MapTiler (vector tiles, ข้อมูลชุดเดียวกับ OpenStreetMap)
   ใช้แทน Overpass ซึ่งเซิร์ฟเวอร์สาธารณะตอนนี้มักตอบ 406/ว่าง · ใช้โควตา MapTiler แค่ 1-4 ไทล์ต่อการเปิดสถานี */
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { MAPTILER_KEY } from '../clip/map.js';
import { dist } from './map.js';

export const MT_TILES = (z, x, y) => `https://api.maptiler.com/tiles/v3/${z}/${x}/${y}.pbf?key=${MAPTILER_KEY}`;
const FOOD = new Set([
  'restaurant',
  'cafe',
  'fast_food',
  'food_court',
  'bar',
  'pub',
  'beer',
  'biergarten',
  'ice_cream',
  'bakery',
  'coffee',
  'pastry',
  'deli',
  'tea',
]);

export function tilesAround(lat, lng, r, z = 14) {
  const n = 2 ** z,
    dLat = r / 111320,
    dLng = r / (111320 * Math.cos((lat * Math.PI) / 180));
  const tx = (lo) => Math.floor(((lo + 180) / 360) * n);
  const ty = (la) => {
    const s = Math.sin((la * Math.PI) / 180);
    return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  };
  const out = [];
  for (let x = tx(lng - dLng); x <= tx(lng + dLng); x++)
    for (let y = ty(lat + dLat); y <= ty(lat - dLat); y++) out.push([z, x, y]);
  return out.slice(0, 9);
}

/* แปลงไทล์ (ArrayBuffer) เป็นรายการร้าน */
export function poisFromTile(buf, z, x, y) {
  const vt = new VectorTile(new PbfReader(new Uint8Array(buf)));
  const L = vt.layers.poi;
  const out = [];
  if (!L) return out;
  for (let i = 0; i < L.length; i++) {
    const f = L.feature(i),
      p = f.properties || {},
      kind = FOOD.has(p.subclass) ? p.subclass : FOOD.has(p.class) ? p.class : null;
    if (!kind) continue;
    const name = String(p['name:th'] || p.name || p['name:latin'] || '').trim();
    if (!name) continue;
    const g = f.toGeoJSON(x, y, z).geometry;
    const c = g.type === 'Point' ? g.coordinates : g.type === 'MultiPoint' ? g.coordinates[0] : null;
    if (!c) continue;
    const lat = +c[1].toFixed(6),
      lng = +c[0].toFixed(6);
    const id =
      f.id != null && /^\d{1,19}$/.test(String(f.id))
        ? String(f.id)
        : '9' + Math.round(lat * 1e5) + Math.round(lng * 1e5);
    out.push({
      id: 'mt:' + id,
      name: name.slice(0, 80),
      en: String(p['name:en'] || p.name_en || '').slice(0, 80),
      kind: kind === 'coffee' ? 'cafe' : kind === 'beer' ? 'bar' : kind,
      lat,
      lng,
      src: 'osm',
    });
  }
  return out;
}

export async function mtPois(lat, lng, r = 800, fetchFn = fetch) {
  if (!MAPTILER_KEY) return null;
  const tiles = tilesAround(lat, lng, r);
  const got = await Promise.all(
    tiles.map(async ([z, x, y]) => {
      const ac = new AbortController(),
        t = setTimeout(() => ac.abort(), 10000);
      try {
        const res = await fetchFn(MT_TILES(z, x, y), { signal: ac.signal });
        if (!res.ok) return null;
        return poisFromTile(await res.arrayBuffer(), z, x, y);
      } catch (e) {
        return null;
      } finally {
        clearTimeout(t);
      }
    })
  );
  if (got.every((g) => g === null)) return null; // โหลดไม่ได้เลย (คีย์ผิด/เน็ตหลุด) → ให้ไปใช้ทางอื่น
  const seen = new Map();
  for (const p of got.flat().filter(Boolean))
    if (dist(lat, lng, p.lat, p.lng) <= r && !seen.has(p.id)) seen.set(p.id, p);
  return [...seen.values()];
}
