// v4.1: วันที่/พิกัดจากรูป · ค้นหาสถานที่ · รายงาน/ซ่อนทริป
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { boot, db, noErrors } from '../helpers.js';
import { readExif } from '../../src/thai/exif.js';

const CORS = { 'Access-Control-Allow-Origin': '*' };
const TV = (id, extra = {}) => ({
  id,
  user_id: 'u2',
  from_prov: 'th10',
  to_prov: 'th80',
  transport: 'plane',
  start_date: '2026-11-01',
  end_date: '2026-11-03',
  title: 'ทริปของคนอื่น',
  stops: [{ title: 'วัดพระมหาธาตุวรมหาวิหาร', kind: 'see', day: 1, photos: [] }],
  status: 'public',
  created_at: '2026-11-05T05:00:00Z',
  ...extra,
});
const feat = (text, lng, lat, place) => ({ text, place_name: place || text, center: [lng, lat] });
async function geoRoutes(page, log) {
  await page.route(/api\.maptiler\.com\/geocoding\//, (r) => {
    const u = r.request().url();
    log && log.push(u);
    const rev = /geocoding\/[\d.]+,[\d.]+\.json/.test(u);
    const body = rev
      ? { features: [feat('วัดพระมหาธาตุวรมหาวิหาร', 99.9667, 8.4123)] }
      : {
          features: [
            feat('วัดพระมหาธาตุวรมหาวิหาร', 99.9667, 8.4123, 'วัดพระมหาธาตุวรมหาวิหาร, ในเมือง, นครศรีธรรมราช'),
            feat('วัดพระธาตุดอยสุเทพ', 98.9218, 18.8048, 'วัดพระธาตุดอยสุเทพ, เชียงใหม่'),
          ],
        };
    r.fulfill({ body: JSON.stringify(body), contentType: 'application/json', headers: CORS });
  });
}

test('อ่าน EXIF: วันที่ถ่าย + พิกัด · รูปที่ไม่มีข้อมูลได้ค่าว่าง', async () => {
  const f = (p) => new Blob([fs.readFileSync(p)]);
  const a = await readExif(f('tests/fixtures/exif.jpg'));
  expect(a.date).toBe('2026-11-02');
  expect(a.lat).toBeCloseTo(8.4123, 3);
  expect(a.lng).toBeCloseTo(99.9667, 3);
  const b = await readExif(f('tests/fixtures/exif2.jpg'));
  expect(b).toEqual({ date: '2026-11-04', lat: null, lng: null });
  const c = await readExif(f('tests/fixtures/photo.png'));
  expect(c).toEqual({ date: null, lat: null, lng: null });
});

test('ใส่รูป → ได้วันที่ทริป ลำดับวัน ตำแหน่ง และชื่อสถานที่จากรูปเอง', async ({ page }) => {
  await boot(page, { path: '/#thai' });
  await geoRoutes(page);
  await page.click('#thNew');
  await page.selectOption('#edTo', 'th80');
  const s1 = page.locator('#edStops .eds').first();
  await s1.locator('[data-k=file]').setInputFiles('tests/fixtures/exif.jpg');
  await expect(page.locator('#edD0')).toHaveValue('2026-11-02');
  await expect(page.locator('#edD1')).toHaveValue('2026-11-02');
  await expect(s1.locator('.edpin')).toContainText('ปักตำแหน่งจากรูป', { timeout: 10_000 });
  await expect(s1.locator('[data-k=title]')).toHaveValue('วัดพระมหาธาตุวรมหาวิหาร', { timeout: 10_000 });
  await page.click('#edAdd');
  const s2 = page.locator('#edStops .eds').nth(1);
  await s2.locator('[data-k=title]').fill('ร้านอาหารริมทะเล');
  await s2.locator('[data-k=file]').setInputFiles('tests/fixtures/exif2.jpg');
  await expect(page.locator('#edD1')).toHaveValue('2026-11-04');
  await expect(page.locator('#edDur')).toHaveText('= 3 วัน 2 คืน');
  await expect(page.locator('#edStops .eds').nth(1).locator('[data-k=day]')).toHaveValue('3');
  await page.fill('#edTitleIn', 'ทริปจากรูป');
  await page.click('#edPost');
  await expect
    .poll(async () => (await db(page, 'travels')).find((t) => t.title === 'ทริปจากรูป') || null)
    .toMatchObject({
      start_date: '2026-11-02',
      end_date: '2026-11-04',
    });
  const row = (await db(page, 'travels')).find((t) => t.title === 'ทริปจากรูป');
  expect(row.stops[0]).toMatchObject({ title: 'วัดพระมหาธาตุวรมหาวิหาร', day: 1 });
  expect(row.stops[0].lat).toBeCloseTo(8.4123, 3);
  expect(row.stops[1]).toMatchObject({ title: 'ร้านอาหารริมทะเล', day: 3, lat: null });
  await noErrors(page);
});

test('แก้วันที่เองแล้ว รูปจะไม่เปลี่ยนวันที่ทริปอีก (แต่ยังจัดลำดับวันให้ถ้าอยู่ในช่วง)', async ({ page }) => {
  await boot(page, { path: '/#thai' });
  await geoRoutes(page);
  await page.click('#thNew');
  await page.selectOption('#edTo', 'th80');
  await page.fill('#edD0', '2026-11-01');
  await page.fill('#edD1', '2026-11-03');
  await page.locator('#edStops .eds').first().locator('[data-k=file]').setInputFiles('tests/fixtures/exif.jpg');
  await expect(page.locator('#edStops .eds').first().locator('.edpin')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#edD0')).toHaveValue('2026-11-01');
  await expect(page.locator('#edD1')).toHaveValue('2026-11-03');
  await expect(page.locator('#edStops .eds').first().locator('[data-k=day]')).toHaveValue('2');
  await noErrors(page);
});

test('พิมพ์ชื่อ → เลือกสถานที่จากรายการ → ได้ชื่อ + ตำแหน่ง (ค้นใกล้จังหวัดที่ไป)', async ({ page }) => {
  const log = [];
  await boot(page, { path: '/#thai' });
  await geoRoutes(page, log);
  await page.click('#thNew');
  await page.selectOption('#edTo', 'th80');
  const s1 = page.locator('#edStops .eds').first();
  await s1.locator('[data-k=title]').fill('วัดพระ');
  const sug = s1.locator('[data-sug] [data-act=sug]');
  await expect(sug).toHaveCount(2);
  const u = new URL(log[log.length - 1]);
  expect(u.searchParams.get('language')).toBe('th');
  expect(u.searchParams.get('country')).toBe('th');
  expect(u.searchParams.get('proximity')).toMatch(/^99\.\d+,8\.\d+$/);
  await sug.first().click();
  await expect(page.locator('#edStops .eds').first().locator('[data-k=title]')).toHaveValue('วัดพระมหาธาตุวรมหาวิหาร');
  await expect(page.locator('#edStops .eds').first().locator('.edpin')).toContainText('จากการค้นหา');
  await expect(page.locator('#edStops .eds').first().locator('[data-sug]')).toBeHidden();
  await noErrors(page);
});

test('รายงานทริปของคนอื่น (ทริปตัวเองรายงานไม่ได้)', async ({ page }) => {
  await boot(page, {
    path: '/#tv/tvX',
    seed: { travels: [TV('tvX'), TV('tvMine', { user_id: 'u1', title: 'ของฉัน' })] },
  });
  await page.click('#tvRepOpen');
  await expect(page.locator('#tvRepGo')).toBeDisabled();
  await page.click('#tvRepCat [data-c="spam"]');
  await page.fill('#tvRepWhy', 'โฆษณาขายทัวร์');
  await page.click('#tvRepGo');
  await expect(page.locator('#tvRep')).toContainText('ส่งรายงานแล้ว');
  const rep = await db(page, 'travel_reports');
  expect(rep).toHaveLength(1);
  expect(rep[0]).toMatchObject({ travel_id: 'tvX', category: 'spam', reason: 'โฆษณาขายทัวร์' });
  await page.goto('/#tv/tvMine');
  await expect(page.locator('#tvBody')).toContainText('ของฉัน');
  await expect(page.locator('#tvRepOpen')).toHaveCount(0);
  await noErrors(page);
});

test('แอดมิน: เห็นทริปที่ถูกรายงานในแท็บแอดมิน → ซ่อนทริป → หมุดบนแผนที่หายไป', async ({ page }) => {
  await boot(page, {
    admin: true,
    seed: {
      travels: [TV('tvX')],
      travel_reports: [
        {
          id: 'tvX:u2',
          travel_id: 'tvX',
          reporter_id: 'u2',
          category: 'spam',
          reason: 'ขายทัวร์',
          created_at: '2026-12-01T01:00:00Z',
        },
        { id: 'tvX:u3', travel_id: 'tvX', reporter_id: 'u3', category: 'toxic', created_at: '2026-12-01T02:00:00Z' },
      ],
    },
  });
  await expect(page.locator('#setBadge')).toHaveText(/[1-9]/, { timeout: 10_000 });
  await page.click('#nav button[data-t=admin]');
  const box = page.locator('#admList .adm', { hasText: 'ทริปของคนอื่น' });
  await expect(box).toContainText('2 คนรายงาน');
  await expect(box).toContainText('สแปม');
  await expect(box).toContainText('ขายทัวร์');
  await box.locator('[data-tvst]').click();
  await expect.poll(async () => (await db(page, 'travels'))[0].status).toBe('hidden');
  await page.goto('/#thai');
  await expect(page.locator('#thai')).toBeVisible();
  await page.waitForTimeout(1200);
  await expect(page.locator('.thpin[data-pv="th80"]')).toHaveCount(0);
  // แอดมินเปิดทริปที่ซ่อนได้ และเลิกซ่อนได้
  await page.goto('/#tv/tvX');
  await expect(page.locator('.tvhid')).toBeVisible();
  await page.click('#tvHide');
  await expect.poll(async () => (await db(page, 'travels'))[0].status).toBe('public');
  await noErrors(page);
});
