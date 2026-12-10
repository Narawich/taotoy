import { test, expect } from '@playwright/test';
import { boot, tapStation, db, noErrors, R, ME } from '../helpers.js';

const GEO = [{ line_id: 'suk', station_code: 'E1', lat: 13.7441, lng: 100.543 }];

async function openPicker(page, seed = {}) {
  await boot(page, { seed: { station_geo: GEO, ...seed } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stWrite');
  await expect(page.locator('#area')).toHaveClass(/show/);
  await expect(page.locator('#arTitle')).toContainText('เลือกร้านที่จะรีวิว');
  await expect(page.locator('#arRows .arrow')).toHaveCount(3, { timeout: 15_000 });
}

test('เขียนรีวิว → เลือกร้านจากรายชื่อ (เรียงใกล้ไปไกล) → ชื่อร้านและพิกัดกรอกให้เอง', async ({ page }) => {
  await openPicker(page);
  const names = await page.locator('#arRows .arrow .tx b').allInnerTexts();
  expect(names).toEqual(['ข้าวมันไก่ประตูน้ำ', 'กาแฟชิดลม', 'ฟู้ดคอร์ทเซ็นทรัล']); // ใกล้ไปไกล
  await expect(page.locator('#arRows .arrow').first()).toContainText('ยังไม่มีรีวิว');
  await page.locator('#arRows .arrow').first().click();
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await expect(page.locator('#fShop')).toHaveValue('ข้าวมันไก่ประตูน้ำ');
  await expect(page.locator('#fPlace')).not.toBeEmpty();
  await page.click('#fStars button[data-v="5"]');
  await page.click('#fSave');
  await expect.poll(async () => (await db(page, 'reviews'))[0]?.place_id || null).toBe('osm:n101');
  await noErrors(page);
});

test('ค้นหาชื่อร้านในรายชื่อ', async ({ page }) => {
  await openPicker(page);
  await page.fill('#arQ', 'ข้าวมันไก่');
  await expect(page.locator('#arRows .arrow')).toHaveCount(1);
  await page.fill('#arQ', 'ไม่มีร้านนี้แน่นอน');
  await expect(page.locator('#arRows .arempty')).toContainText('ไม่เจอร้านชื่อนี้');
  await noErrors(page);
});

test('ร้านที่มีรีวิวแล้วโชว์ดาวในรายชื่อ', async ({ page }) => {
  const rv = R('a', 'ข้าวมันไก่ประตูน้ำ', 'u2', 4, { place_id: 'osm:n101', place_lat: 13.745, place_lng: 100.542 });
  await openPicker(page, { reviews: [rv] });
  const row = page.locator('#arRows .arrow', { hasText: 'ข้าวมันไก่ประตูน้ำ' });
  await expect(row).toContainText('★ 4.0');
  await expect(row).toContainText('1 รีวิว');
  await noErrors(page);
});

test('ไม่เจอร้าน → ปักเพิ่ม (ไม่ต้องมีรูป) → รีวิวต่อได้ทันที', async ({ page }) => {
  await openPicker(page);
  await page.click('#arAdd');
  await expect(page.locator('#apName')).toBeVisible();
  await page.fill('#apName', 'รถเข็นหมูปิ้งหน้าซอย');
  await page.click('#apGo');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await expect(page.locator('#fShop')).toHaveValue('รถเข็นหมูปิ้งหน้าซอย');
  const p = await db(page, 'places');
  expect(p[0]).toMatchObject({ name: 'รถเข็นหมูปิ้งหน้าซอย', status: 'pending', created_by: ME.id });
  await noErrors(page);
});

test('ใช้รายชื่อร้านจาก /api/places เมื่อมี (แคชบน Vercel)', async ({ page }) => {
  let hit = 0;
  await page.route('**/api/places?**', (r) => {
    hit++;
    r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        elements: [
          { type: 'node', id: 9, lat: 13.7442, lon: 100.5431, tags: { amenity: 'restaurant', name: 'ร้านจากแคช' } },
        ],
      }),
    });
  });
  await boot(page, { seed: { station_geo: GEO } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stWrite');
  await expect(page.locator('#arRows .arrow')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator('#arRows')).toContainText('ร้านจากแคช');
  expect(hit).toBe(1);
  await noErrors(page);
});

test('เซิร์ฟเวอร์เราได้รายชื่อว่าง → ถาม Overpass ตรงอีกรอบ (เช่นกรณี Overpass ไม่ว่างตอนแรก)', async ({ page }) => {
  await page.route('**/api/places?**', (r) => r.fulfill({ contentType: 'application/json', body: '{"elements":[]}' }));
  await boot(page, { seed: { station_geo: GEO } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stWrite');
  await expect(page.locator('#arRows .arrow')).toHaveCount(3, { timeout: 15_000 });
  await noErrors(page);
});
