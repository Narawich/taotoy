import { test, expect } from '@playwright/test';
import { boot, tapStation, db, noErrors, fx, ME } from '../helpers.js';

const GEO = [{ line_id: 'suk', station_code: 'E1', lat: 13.7441, lng: 100.543 }];

test('สร้างทริปกับเพื่อน ได้รหัสทริปและป้ายบนแผนที่', async ({ page }) => {
  await boot(page);
  await page.click('#tripBtn');
  await expect(page.locator('#shTrip')).toHaveClass(/show/);
  await page.fill('#tpName', 'ตะลุยสายม่วง');
  await page.click('#tpNew');
  await expect(page.locator('#tripBody')).toContainText('WHP');
  await expect(page.locator('#tripPill')).toBeVisible();
  const g = await db(page, 'trip_groups');
  expect(g[0]).toMatchObject({ id: 'WHPMV2', name: 'ตะลุยสายม่วง', owner_id: ME.id });
  await noErrors(page);
});

test('เข้าร่วมทริปเพื่อนด้วยรหัส แล้วเดินตามหัวหน้าทริป', async ({ page }) => {
  const now = new Date().toISOString();
  const seed = {
    trip_groups: [{ id: 'WHPMV2', name: 'ทริปเพื่อน', owner_id: 'u2', created_at: now }],
    trip_members: [{ group_id: 'WHPMV2', user_id: 'u2', nick: 'บอส', face: null, ch: 1, joined_at: now }],
    trips: [
      {
        id: 't1',
        user_id: 'u2',
        line_id: 'suk',
        station_code: 'E4',
        station_name: 'อโศก',
        roll: 3,
        from_name: 'ชิดลม',
        vals: [3],
        path: [],
        kind: 'roll',
        group_id: 'WHPMV2',
        created_at: now,
      },
    ],
  };
  await boot(page, { seed });
  await page.click('#tripBtn');
  await page.fill('#tpCode', 'whp-mv2');
  await page.click('#tpJoin');
  await expect(page.locator('#tripPill')).toBeVisible();
  const m = await db(page, 'trip_members');
  expect(m.map((x) => x.user_id).sort()).toEqual(['u1', 'u2']);
  await expect(page.locator('#arName')).toContainText('อโศก');
  await noErrors(page);
});

test('แผนที่ร้านรอบสถานี: เห็นร้านจาก OSM แล้วกดรีวิวร้านได้', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stArea');
  await expect(page.locator('#area')).toHaveClass(/show/);
  await expect
    .poll(() => page.locator('#arMap path.leaflet-interactive').count(), { timeout: 15_000 })
    .toBeGreaterThan(1);
  await page.locator('#arMap path.leaflet-interactive').first().click({ force: true });
  await expect(page.locator('#arCard')).toBeVisible();
  await page.click('#acRv');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await expect(page.locator('#fPlace')).not.toBeEmpty();
  await page.click('#fStars button[data-v="4"]');
  await page.click('#fSave');
  await expect.poll(async () => (await db(page, 'reviews'))[0]?.place_id || null).not.toBeNull();
  await noErrors(page);
});

test('ปักร้านใหม่ (ผู้ใช้ทั่วไป) → รอแอดมินตรวจ', async ({ page }) => {
  await boot(page, { seed: { station_geo: GEO } });
  await tapStation(page, 'ชิดลม');
  await page.click('#stArea');
  await expect(page.locator('#area')).toHaveClass(/show/);
  await page.waitForTimeout(1500);
  await page.click('#arAdd');
  await expect(page.locator('#apName')).toBeVisible();
  await page.fill('#apName', 'รถเข็นหมูปิ้งหน้าซอย');
  await page.setInputFiles('#arFile', fx('photo.png'));
  await page.waitForTimeout(600);
  await page.click('#apGo');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  const p = await db(page, 'places');
  expect(p[0]).toMatchObject({ name: 'รถเข็นหมูปิ้งหน้าซอย', status: 'pending', station_code: 'E1' });
  await noErrors(page);
});

test('แอดมิน: เห็นแท็บแอดมิน และอนุมัติร้านที่รอตรวจ', async ({ page }) => {
  const now = new Date().toISOString();
  const places = [
    {
      id: 'u:abc',
      name: 'ร้านใหม่รอตรวจ',
      lat: 13.7443,
      lng: 100.5435,
      line_id: 'suk',
      station_code: 'E1',
      photo: null,
      status: 'pending',
      created_by: 'u5',
      created_at: now,
    },
  ];
  await boot(page, { admin: true, seed: { station_geo: GEO, places } });
  await expect(page.locator('#admTab')).toBeVisible();
  await page.click('#admTab');
  await expect(page.locator('#shAdmin')).toHaveClass(/show/);
  await expect(page.locator('#admList')).toContainText('ร้านใหม่รอตรวจ');
  await page.locator('#admList [data-pa][data-st=approved]').first().click();
  await expect.poll(async () => (await db(page, 'places'))[0].status).toBe('approved');
  await noErrors(page);
});

test('ผู้ใช้ทั่วไปไม่เห็นแท็บแอดมิน', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#admTab')).toBeHidden();
  await noErrors(page);
});
