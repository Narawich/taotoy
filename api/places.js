// Vercel Function: รายชื่อร้านรอบพิกัด (จาก OpenStreetMap ผ่าน Overpass) แล้วให้ CDN ของ Vercel แคชไว้
// เรียกจากแอป: /api/places?lat=13.73704&lng=100.56041
// คนแรกที่เปิดสถานีจะรอ Overpass, คนต่อ ๆ ไปได้ผลจากแคชทันที (14 วัน, หลังจากนั้นอัปเดตเบื้องหลัง)
const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
// Overpass ตอนคนใช้เยอะจะตอบ 200 แต่ elements ว่าง พร้อม remark บอก error: ถือว่าล้มเหลว
export const failed = (d) => !d || (d.remark && /error|timed? ?out|runtime|out of memory/i.test(d.remark));
const KEEP = ['name', 'name:th', 'name:en', 'amenity', 'shop', 'cuisine'];

export const config = { maxDuration: 30 };

export function buildQuery(lat, lng, r = 1200) {
  const a = `(around:${r},${lat},${lng})`;
  return `[out:json][timeout:20];(nwr${a}["amenity"~"^(restaurant|cafe|fast_food|food_court|bar|pub|ice_cream|biergarten)$"]["name"];nwr${a}["shop"~"^(bakery|coffee|pastry|deli|tea)$"]["name"];);out center 500;`;
}

export function slim(elements) {
  return (elements || [])
    .filter((e) => e && /^(node|way|relation)$/.test(e.type) && e.tags && e.tags.name)
    .map((e) => {
      const tags = {};
      for (const k of KEEP) if (e.tags[k]) tags[k] = String(e.tags[k]).slice(0, 120);
      const o = { type: e.type, id: e.id, tags };
      if (typeof e.lat === 'number') Object.assign(o, { lat: e.lat, lon: e.lon });
      else if (e.center) o.center = { lat: e.center.lat, lon: e.center.lon };
      return o;
    });
}

async function ask(fetchFn, url, q, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetchFn(url, {
      method: 'POST',
      body: 'data=' + encodeURIComponent(q),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'taotoy (https://taotoy.vercel.app)',
      },
      signal: ac.signal,
    });
    if (!r.ok) throw new Error('overpass ' + r.status);
    const d = await r.json();
    if (failed(d)) throw new Error('overpass: ' + d.remark);
    return d;
  } finally {
    clearTimeout(t);
  }
}

export async function handle(req, res, fetchFn) {
  const u = new URL(req.url, 'http://x');
  const lat = Number(u.searchParams.get('lat'));
  const lng = Number(u.searchParams.get('lng'));
  // รับเฉพาะพิกัดในประเทศไทย กันคนเอาไปใช้ค้นที่อื่น
  if (!(lat > 5 && lat < 21 && lng > 97 && lng < 106)) {
    res.statusCode = 400;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify({ error: 'bad coords' }));
  }
  const q = buildQuery(lat.toFixed(5), lng.toFixed(5));
  let data = null;
  for (const m of MIRRORS) {
    try {
      data = await ask(fetchFn, m, q, 12000);
      break;
    } catch (e) {}
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!data) {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify({ error: 'overpass unavailable' }));
  }
  const elements = slim(data.elements);
  res.statusCode = 200;
  // มีร้าน: แคช 14 วัน · ไม่มีร้านเลย: แคชแค่ 1 ชั่วโมง เผื่อเป็นความผิดพลาดชั่วคราว
  res.setHeader(
    'Cache-Control',
    elements.length
      ? 'public, max-age=3600, s-maxage=1209600, stale-while-revalidate=2592000'
      : 'public, max-age=300, s-maxage=3600'
  );
  res.end(JSON.stringify({ elements }));
}

export default function handler(req, res) {
  return handle(req, res, fetch);
}
