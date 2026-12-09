import { test, expect } from '@playwright/test';
import { boot, ME } from '../helpers.js';
const day = (d) => new Date(Date.now() - d * 86400e3 - 600e3).toISOString();
const T = (id, d) => ({
  id,
  user_id: ME.id,
  line_id: 'suk',
  station_code: 'E4',
  station_name: 'อโศก',
  roll: 4,
  from_name: 'สยาม',
  vals: [4],
  path: [23, 24, 25, 26, 27],
  kind: 'roll',
  group_id: null,
  created_at: day(d),
});
const Rv = (id, d) => ({
  id,
  user_id: ME.id,
  line_id: 'suk',
  station_code: 'E4',
  station_name: 'อโศก',
  shop: 'ร้าน',
  stars: 4,
  photos: [],
  tags: [],
  created_at: day(d),
});
test('ป้ายคลิป: ไม่มีของวันนี้ = ซ่อน แต่ดูย้อนหลังได้', async ({ page }) => {
  await boot(page, { seed: { trips: [T('t1', 1)], reviews: [Rv('r1', 1)] } });
  await expect(page.locator('#clipBadge')).toBeHidden();
  await page.click('#nav button[data-t=clip]');
  await expect(page.locator('#cpDays button').first()).toBeVisible();
});
test('ป้ายคลิป: มีรีวิววันนี้ = แสดงเลข', async ({ page }) => {
  await boot(page, { seed: { trips: [T('t1', 0)], reviews: [Rv('r1', 0)] } });
  await expect(page.locator('#clipBadge')).toHaveText('1');
});
