/* ค้นหาสถานที่ด้วยชื่อ / หาชื่อสถานที่จากพิกัด (MapTiler Geocoding · ใช้คีย์เดียวกับแผนที่) */
import { MAPTILER_KEY } from '../clip/map.js';

export const canGeo = () => !!MAPTILER_KEY;
const BASE = 'https://api.maptiler.com/geocoding/';

function pick(f) {
  const c = f.center || (f.geometry && f.geometry.coordinates) || [];
  if (typeof c[0] !== 'number' || typeof c[1] !== 'number') return null;
  const name = String(f.text || f.place_name || '').trim();
  const full = String(f.place_name || '').trim();
  return {
    name: name.slice(0, 80),
    sub: full && full !== name ? full.replace(name + ', ', '').slice(0, 120) : '',
    lat: +c[1].toFixed(6),
    lng: +c[0].toFixed(6),
  };
}

/* near = [lat, lng] ให้ผลใกล้จังหวัดที่ไปขึ้นก่อน */
export async function searchPlaces(q, near, signal) {
  if (!canGeo() || String(q).trim().length < 2) return [];
  const u = new URL(BASE + encodeURIComponent(String(q).trim().slice(0, 80)) + '.json');
  u.searchParams.set('key', MAPTILER_KEY);
  u.searchParams.set('language', 'th');
  u.searchParams.set('country', 'th');
  u.searchParams.set('limit', '6');
  if (near) u.searchParams.set('proximity', `${near[1]},${near[0]}`);
  const r = await fetch(u, { signal });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.features || []).map(pick).filter(Boolean);
}

export async function reverseName(lat, lng) {
  if (!canGeo()) return null;
  try {
    const u = new URL(`${BASE}${lng},${lat}.json`);
    u.searchParams.set('key', MAPTILER_KEY);
    u.searchParams.set('language', 'th');
    u.searchParams.set('limit', '1');
    u.searchParams.set('types', 'poi');
    const r = await fetch(u);
    if (!r.ok) return null;
    const f = ((await r.json()).features || [])[0];
    const p = f && pick(f);
    return p && p.name ? p.name : null;
  } catch (e) {
    return null;
  }
}
