import { test, expect } from '@playwright/test';
import { handle } from '../../api/places.js';

// ทดสอบ Vercel Function แบบไม่ต้องเปิดเบราว์เซอร์
function call(url, fetchFn) {
  const res = { statusCode: 0, headers: {}, body: '' };
  res.setHeader = (k, v) => (res.headers[k.toLowerCase()] = v);
  res.end = (b) => (res.body = b);
  return handle({ url }, res, fetchFn).then(() => res);
}
const OK = async () => ({
  ok: true,
  json: async () => ({
    elements: [
      { type: 'node', id: 1, lat: 13.74, lon: 100.54, tags: { name: 'ร้าน A', amenity: 'cafe', phone: '000' } },
      { type: 'way', id: 2, center: { lat: 13.75, lon: 100.55 }, tags: { name: 'ร้าน B', amenity: 'restaurant' } },
      { type: 'node', id: 3, lat: 1, lon: 1, tags: {} },
    ],
  }),
});

test('api/places: คืนรายชื่อร้านแบบย่อ + ให้ CDN แคช', async () => {
  const r = await call('/api/places?lat=13.74410&lng=100.54300', OK);
  expect(r.statusCode).toBe(200);
  expect(r.headers['cache-control']).toContain('s-maxage=');
  const d = JSON.parse(r.body);
  expect(d.elements).toHaveLength(2);
  expect(d.elements[0].tags).toEqual({ name: 'ร้าน A', amenity: 'cafe' });
  expect(d.elements[1].center).toEqual({ lat: 13.75, lon: 100.55 });
});

test('api/places: พิกัดนอกประเทศไทย = 400', async () => {
  const r = await call('/api/places?lat=48.85&lng=2.35', OK);
  expect(r.statusCode).toBe(400);
});

test('api/places: Overpass ล่มทุกตัว = 502 และไม่แคช', async () => {
  const r = await call('/api/places?lat=13.74&lng=100.54', async () => ({ ok: false, status: 504 }));
  expect(r.statusCode).toBe(502);
  expect(r.headers['cache-control']).toBe('no-store');
});
