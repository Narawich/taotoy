import { test, expect } from '@playwright/test';
import geojsonvt from 'geojson-vt';
import vtpbf from 'vt-pbf';
import { boot, tapStation, db, noErrors } from '../helpers.js';

// ร้านจำลองในไทล์ MapTiler (ชั้น poi แบบ OpenMapTiles)
const POI = {
  type: 'FeatureCollection',
  features: [
    {
      id: 4563210981,
      type: 'Feature',
      properties: { class: 'cafe', subclass: 'cafe', name: 'Starbucks', 'name:en': 'Starbucks' },
      geometry: { type: 'Point', coordinates: [100.5432, 13.7445] },
    },
    {
      id: 777,
      type: 'Feature',
      properties: { class: 'restaurant', subclass: 'restaurant', name: 'ส้มตำป้าแดง' },
      geometry: { type: 'Point', coordinates: [100.5425, 13.7438] },
    },
    {
      id: 888,
      type: 'Feature',
      properties: { class: 'bank', subclass: 'bank', name: 'ธนาคาร' },
      geometry: { type: 'Point', coordinates: [100.5431, 13.7442] },
    },
    {
      id: 999,
      type: 'Feature',
      properties: { class: 'restaurant', subclass: 'restaurant', name: 'ไกลเกิน' },
      geometry: { type: 'Point', coordinates: [100.56, 13.76] },
    },
  ],
};
const index = new geojsonvt(POI, { maxZoom: 14, indexMaxZoom: 14, indexMaxPoints: 0 });
const GEO = [{ line_id: 'suk', station_code: 'E1', lat: 13.7441, lng: 100.543 }];

test('รายชื่อร้านมาจากข้อมูลแผนที่ MapTiler (ไม่ต้องพึ่ง Overpass)', async ({ page }) => {
  let overpass = 0;
  await boot(page, { seed: { station_geo: GEO } });
  await page.route(/\/api\/interpreter/, (r) => {
    overpass++;
    r.abort();
  });
  await page.route(/api\.maptiler\.com\/tiles\/v3\/(\d+)\/(\d+)\/(\d+)\.pbf/, (r) => {
    const [, z, x, y] = r
      .request()
      .url()
      .match(/v3\/(\d+)\/(\d+)\/(\d+)\.pbf/)
      .map(Number);
    const t = index.getTile(z, x, y);
    const body = Buffer.from(vtpbf.fromGeojsonVt({ poi: t || { features: [] } }, { version: 2 }));
    r.fulfill({ body, contentType: 'application/x-protobuf', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await tapStation(page, 'ชิดลม');
  await page.click('#stWrite');
  await expect(page.locator('#arRows .arrow')).toHaveCount(2, { timeout: 15_000 });
  const names = await page.locator('#arRows .arrow .tx b').allInnerTexts();
  expect(names.sort()).toEqual(['Starbucks', 'ส้มตำป้าแดง']);
  expect(overpass).toBe(0);
  await page.locator('#arRows .arrow', { hasText: 'Starbucks' }).click();
  await expect(page.locator('#fShop')).toHaveValue('Starbucks');
  await page.click('#fStars button[data-v="5"]');
  await page.click('#fSave');
  await expect.poll(async () => (await db(page, 'reviews'))[0]?.place_id || null).toBe('mt:4563210981');
  await noErrors(page);
});
