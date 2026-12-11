// v3.6: ร้านเดียวใช้ร่วมหลายสถานี · ชิปเมนู (แยกคะแนน/คำติชม) · ป้ายรีวิวย้อนหลัง
import { test, expect } from '@playwright/test';
import { boot, tapStation, db, noErrors, R } from '../helpers.js';
import { parseMenu } from '../../src/reviews/menu.js';

const GEO = [
  { line_id: 'suk', station_code: 'E1', lat: 13.7441, lng: 100.543 }, // ชิดลม
  { line_id: 'suk', station_code: 'CEN', lat: 13.7456, lng: 100.5341 }, // สยาม (ห่างชิดลม ~1 กม.)
];
// ร้านข้าวมันไก่ (osm:n101) อยู่ใกล้ชิดลม 140 ม. แต่มีคนรีวิวไว้ตอนทอยไปสยาม
const FROM_SIAM = R('s1', 'ข้าวมันไก่ประตูน้ำ', 'u2', 4, {
  station_code: 'CEN',
  station_name: 'สยาม',
  place_id: 'osm:n101',
  place_lat: 13.745,
  place_lng: 100.542,
});

test('แยกบรรทัดเมนู: ชื่อ / คะแนน / คำติชม / จำนวน', () => {
  expect(parseMenu('มัทฉะลาเต้ 10/10 อร่อยเว่อๆ')).toMatchObject({
    name: 'มัทฉะลาเต้',
    score: '10/10',
    note: 'อร่อยเว่อๆ',
  });
  expect(parseMenu('มัทฉะลาเต้ 10 /10 อร่อยเว่อๆ')).toMatchObject({ name: 'มัทฉะลาเต้', score: '10/10' });
  expect(parseMenu('ข้าวมันไก่ - หนังกรอบมาก')).toMatchObject({ name: 'ข้าวมันไก่', score: null, note: 'หนังกรอบมาก' });
  expect(parseMenu('ซุปฟัก x2')).toMatchObject({ name: 'ซุปฟัก', qty: 2, note: '' });
  expect(parseMenu('ข้าวผัด 4.5/5')).toMatchObject({ name: 'ข้าวผัด', score: '4.5/5' });
  expect(parseMenu('เซเว่น 7-11')).toMatchObject({ name: 'เซเว่น 7-11', score: null });
  expect(parseMenu('   ')).toBeNull();
});

test('ร้านที่รีวิวจากสถานีอื่น: ขึ้นในรายชื่อสถานีนี้พร้อมดาว และหน้าร้านรวมรีวิวทุกสถานี', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO, reviews: [FROM_SIAM] } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stArea');
  await expect(page.locator('#arRows .arrow')).toHaveCount(3, { timeout: 15_000 });
  const row = page.locator('#arRows .arrow', { hasText: 'ข้าวมันไก่ประตูน้ำ' });
  await expect(row).toContainText('★ 4.0');
  await row.click();
  await page.click('#acSee');
  await expect(page.locator('#shShop')).toHaveClass(/show/);
  await expect(page.locator('#shpSub')).toContainText('ชิดลม');
  await expect(page.locator('#shpWall')).toContainText('จากสถานีสยาม');
  await expect(page.locator('#shpBody')).toContainText('ใกล้สถานี: ชิดลม');
  // รีวิวใหม่จากหน้าร้านนี้ยังนับเป็นสถานีที่ไปจริง (ชิดลม) และใช้รหัสร้านเดียวกัน
  await page.click('#shpRv');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await page.click('#fStars button[data-v="5"]');
  await page.click('#fSave');
  await expect
    .poll(async () => (await db(page, 'reviews')).find((r) => r.id !== 's1') || null)
    .toMatchObject({ station_code: 'E1', place_id: 'osm:n101' });
  await noErrors(page);
});

test('ร้านไกลจากสถานีนี้แต่ใกล้อีกสถานี: บอกว่าใกล้สถานีไหนกว่า', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO } });
  await page.unroute(/\/api\/interpreter/);
  await page.route(/\/api\/interpreter/, (r) =>
    r.fulfill({
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({
        elements: [
          { type: 'node', id: 201, lat: 13.7455, lon: 100.535, tags: { amenity: 'cafe', name: 'คาเฟ่ข้างสยาม' } },
        ],
      }),
    })
  );
  await tapStation(page, 'ชิดลม');
  await page.click('#stArea');
  const row = page.locator('#arRows .arrow', { hasText: 'คาเฟ่ข้างสยาม' });
  await expect(row).toContainText('ใกล้สยามกว่า', { timeout: 15_000 });
  await noErrors(page);
});

test('ปักร้านใหม่ชื่อซ้ำกับร้านที่มีอยู่ใกล้ ๆ → ถามว่าใช่ร้านนี้ไหม', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO } });
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: 13.7446, longitude: 100.5424 }); // ห่างข้าวมันไก่ ~70 ม.
  await tapStation(page, 'ชิดลม');
  await page.click('#stArea');
  await expect(page.locator('#arRows .arrow')).toHaveCount(3, { timeout: 15_000 });
  await page.click('#arAdd');
  await page.fill('#apName', 'ข้าวมันไก่ ประตูน้ำ');
  await page.click('#apGo');
  await expect(page.locator('#arCard')).toContainText('ใช่ร้านนี้ไหม');
  await expect(page.locator('#arCard')).toContainText('ข้าวมันไก่ประตูน้ำ');
  expect(await db(page, 'places')).toEqual([]);
  await noErrors(page);
});

test('ป้าย: ✓ ไปจริง / รีวิวย้อนหลัง · เมนูแยกคะแนนบนบอร์ด', async ({ page }) => {
  const now = new Date().toISOString();
  await boot(page, {
    seed: {
      station_geo: GEO,
      reviews: [
        R('h1', 'ร้านที่ไปจริง', 'u2', 5, { here: true, created_at: now }),
        R('b1', 'ร้านที่เขียนทีหลัง', 'u3', 4, { created_at: now, menu: 'มัทฉะลาเต้ 10/10 อร่อยเว่อๆ' }),
        R('o1', 'ร้านรีวิวเก่า', 'u3', 4, { created_at: '2026-10-01T05:00:00Z' }),
      ],
    },
  });
  const shop = async (n) => {
    await tapStation(page, 'ชิดลม');
    await page.locator('#stWall .rvt', { hasText: n }).click();
    await expect(page.locator('#shShop')).toHaveClass(/show/);
  };
  await shop('ร้านที่เขียนทีหลัง');
  await expect(page.locator('#shpWall .rvm2')).toContainText('รีวิวย้อนหลัง');
  await expect(page.locator('#shpBody .shpmenu')).toContainText('มัทฉะลาเต้');
  await expect(page.locator('#shpBody .shpmenu')).not.toContainText('อร่อยเว่อ');
  await page.locator('#shpWall .rvm2').first().click();
  const one = page.locator('#oneBody');
  await expect(one).toContainText('รีวิวย้อนหลัง');
  await expect(one.locator('.items li')).toContainText('🍴 มัทฉะลาเต้');
  await expect(one.locator('.items li b')).toHaveText('10/10');
  await expect(one.locator('.items li i')).toHaveText('อร่อยเว่อๆ');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.querySelectorAll('.sheet.show').forEach((e) => e.classList.remove('show')));
  await shop('ร้านที่ไปจริง');
  await expect(page.locator('#shpWall .rvm2')).toContainText('✓ ไปจริง');
  await page.evaluate(() => document.querySelectorAll('.sheet.show').forEach((e) => e.classList.remove('show')));
  await shop('ร้านรีวิวเก่า');
  await expect(page.locator('#shpWall .rvm2')).not.toContainText('ย้อนหลัง');
  await noErrors(page);
});

test('บันทึกรีวิวใหม่: อนุญาตตำแหน่งไว้แล้ว + อยู่รอบสถานี → ได้ ✓ ไปจริงเอง / อยู่ไกล → รีวิวย้อนหลัง', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO } });
  await page.context().grantPermissions(['geolocation']);
  const write = async (lat, lng, name) => {
    await page.context().setGeolocation({ latitude: lat, longitude: lng });
    await tapStation(page, 'ชิดลม');
    await page.click('#stWrite');
    await expect(page.locator('#arRows .arrow')).toHaveCount(3, { timeout: 15_000 });
    await page.click('#arManual');
    await expect(page.locator('#shForm')).toHaveClass(/show/);
    await page.fill('#fShop', name);
    await page.click('#fStars button[data-v="4"]');
    await page.click('#fSave');
    await expect(page.locator('#shForm')).not.toHaveClass(/show/);
  };
  await write(13.7445, 100.5428, 'ร้านหน้าสถานี');
  await page.evaluate(() => document.querySelectorAll('.sheet.show').forEach((e) => e.classList.remove('show')));
  await write(13.7278, 100.7749, 'ร้านที่กินเมื่อวาน'); // ลาดกระบัง
  await expect.poll(async () => (await db(page, 'reviews')).length).toBe(2);
  const rows = await db(page, 'reviews');
  expect(rows.find((r) => r.shop === 'ร้านหน้าสถานี').here).toBe(true);
  expect(rows.find((r) => r.shop === 'ร้านที่กินเมื่อวาน').here).toBe(false);
  await noErrors(page);
});
