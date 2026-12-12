// ตัวช่วยเทสต์: เปิดแอปพร้อม Supabase จำลอง + ตัดการเรียกเว็บภายนอกทั้งหมด
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';
import { STATIONS, FOOD } from './fixtures/overpass.js';

const root = path.dirname(fileURLToPath(import.meta.url));
export const fx = (p) => path.join(root, 'fixtures', p);
const nm = (p) => path.join(root, '..', 'node_modules', p);
const MOCK = fs.readFileSync(fx('mock-supabase.js'), 'utf8');
const TILE = fs.readFileSync(fx('tile.png'));
const CORS = { 'Access-Control-Allow-Origin': '*' };

export const ME = { id: 'u1', name: 'ต้น ใจดี' };

/** เปิดแอป · user=null คือยังไม่ล็อกอิน · seed = ข้อมูลตั้งต้นในฐานข้อมูลจำลอง */
export async function boot(page, { user = ME, admin = false, seed = {}, local = null, path = '/#station' } = {}) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.errors = errors;
  if (admin && user)
    seed = { ...seed, profiles: [...(seed.profiles || []), { id: user.id, role: 'admin', full_name: user.name }] };
  await page.addInitScript(
    ([u, s, l]) => {
      window.__user = u;
      window.__seed = s;
      if (l) localStorage.setItem('bkkrail.v1', JSON.stringify(l));
      // เมนูแชร์จำลอง
      navigator.canShare = (d) => !!(d && d.files && d.files.length);
      navigator.share = async (d) => {
        window.__shared = { name: d.files[0].name, type: d.files[0].type, size: d.files[0].size };
      };
    },
    [user, seed, local]
  );
  await page.route('**/supabase-js@*/**', (r) => r.fulfill({ body: MOCK, contentType: 'application/javascript' }));
  await page.route('**/leaflet.min.js', (r) =>
    r.fulfill({ path: nm('leaflet/dist/leaflet.js'), contentType: 'application/javascript' })
  );
  await page.route('**/leaflet.min.css', (r) =>
    r.fulfill({ path: nm('leaflet/dist/leaflet.css'), contentType: 'text/css' })
  );
  await page.route('**/mp4-muxer@*/**', (r) =>
    r.fulfill({ path: nm('mp4-muxer/build/mp4-muxer.js'), contentType: 'application/javascript' })
  );
  await page.route('**/fonts.googleapis.com/**', (r) => r.abort());
  await page.route('**/fonts.gstatic.com/**', (r) => r.abort());
  await page.route(/tile\.openstreetmap\.org|api\.maptiler\.com/, (r) =>
    r.fulfill({ body: TILE, contentType: 'image/png', headers: CORS })
  );
  await page.route(/\/api\/interpreter/, (r) => {
    const body = r.request().postData() || '';
    r.fulfill({
      body: JSON.stringify(body.includes('railway') ? STATIONS : FOOD),
      contentType: 'application/json',
      headers: CORS,
    });
  });
  await page.route(/nominatim/, (r) => r.fulfill({ body: '[]', contentType: 'application/json', headers: CORS }));
  // ไฟล์ที่อัปโหลดเข้า Storage จำลอง: ส่งกลับจากหน่วยความจำของหน้าเว็บ
  await page.route(/demo\.supabase\.co\/storage\/v1\/object\/public\//, async (r) => {
    // ไฟล์อาจถูกขอตอนเทสต์กำลังจบ (เช่น คลิปโหลดรูป): ถ้าหน้าปิดไปแล้วก็ข้ามเงียบ ๆ
    try {
      const key = decodeURIComponent(r.request().url().split('/object/public/')[1]);
      const b64 = await page.evaluate(async (k) => {
        const b = window.__files[k];
        if (!b) return null;
        const a = new Uint8Array(await b.arrayBuffer());
        let s = '';
        for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768));
        return btoa(s);
      }, key);
      if (!b64) return await r.fulfill({ status: 404, body: '', headers: CORS });
      await r.fulfill({
        body: Buffer.from(b64, 'base64'),
        contentType: key.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg',
        headers: CORS,
      });
    } catch (e) {}
  });
  await page.goto(path);
  if (path.includes('#station')) await expect(page.locator('#rollBtn')).toBeVisible();
  else await expect(page.locator(path.includes('#thai') || path.includes('#tv/') ? '#thai' : '#hub')).toBeVisible();
  await page.waitForTimeout(600);
  return page;
}

export const db = (page, table) => page.evaluate((t) => window.__db[t], table);

/** แตะสถานีบนแผนที่รถไฟตามชื่อ */
export async function tapStation(page, name) {
  const i = await page.evaluate(
    (n) => [...document.querySelectorAll('#canvas text.lb')].find((t) => t.textContent === n)?.dataset.li,
    name
  );
  if (i == null) throw new Error('ไม่พบสถานี ' + name);
  await page.dispatchEvent(`#canvas .hit[data-i="${i}"]`, 'click');
  await expect(page.locator('#shSt')).toHaveClass(/show/);
}

/** ทอยเต๋า แล้วรอจนเดินถึง */
export async function roll(page) {
  await page.click('#rollBtn');
  await page.waitForTimeout(6500);
  await expect(page.locator('#aWrite')).toBeVisible({ timeout: 20_000 });
}

export const R = (id, shop, by, stars, extra = {}) => ({
  id,
  line_id: 'suk',
  station_code: 'E1',
  station_name: 'ชิดลม',
  shop,
  stars,
  price: 80,
  user_id: by,
  created_at: new Date(Date.now() - 3600e3).toISOString(),
  photos: [],
  tags: [],
  ...extra,
});

export async function noErrors(page) {
  expect(page.errors, 'JS errors: ' + page.errors.join(' | ')).toEqual([]);
}
