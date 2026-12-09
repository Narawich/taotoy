import { test, expect } from '@playwright/test';
import { boot, tapStation, db, noErrors, R, ME } from '../helpers.js';

const many = () => {
  const out = [];
  for (let i = 0; i < 30; i++)
    out.push(
      R('r' + i, 'ร้านที่ ' + i, 'u' + (i % 5), (i % 5) + 1, { created_at: new Date(Date.now() - i * 60e3).toISOString() })
    );
  out.push(R('m1', 'ข้าวมันไก่พี่รุ้ง', 'u7', 5, { line_id: 'blue', station_code: 'BL22', station_name: 'สุขุมวิท' }));
  return out;
};

test('บอร์ดรีวิว: 2 กล่องต่อแถว โหลดเพิ่มเมื่อเลื่อน', async ({ page }) => {
  await boot(page, { seed: { reviews: many() } });
  await page.click('#nav button[data-t=reviews]');
  await expect(page.locator('#shRv')).toHaveClass(/show/);
  await expect(page.locator('#wall .rvt').first()).toBeVisible();
  const first = await page.locator('#wall .rvt').count();
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThan(30);
  await page.locator('#rvMore').scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('#wall .rvt').count(), { timeout: 10_000 }).toBeGreaterThan(first);
  const boxes = await page
    .locator('#wall .rvt')
    .evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().top));
  expect(Math.abs(boxes[0] - boxes[1])).toBeLessThan(2); // 2 กล่องอยู่แถวเดียวกัน
  await noErrors(page);
});

test('บอร์ดรีวิว: กรองสาย + สถานี + ค้นหา', async ({ page }) => {
  await boot(page, { seed: { reviews: many() } });
  await page.click('#nav button[data-t=reviews]');
  await page.selectOption('#rvLineSel', 'blue');
  await page.click('#rvGo');
  await expect(page.locator('#wall .rvt')).toHaveCount(1);
  await expect(page.locator('#wall .rvt')).toContainText('ข้าวมันไก่พี่รุ้ง');
  await page.selectOption('#rvLineSel', 'suk');
  await page.fill('#fq', 'ร้านที่ 2');
  await page.click('#rvGo');
  await expect.poll(() => page.locator('#wall .rvt').count()).toBeGreaterThan(0);
  for (const t of await page.locator('#wall .rvt').allInnerTexts()) expect(t).toContain('ร้านที่ 2');
  await noErrors(page);
});

test('ร้านชื่อคล้ายกันรวมเป็นร้านเดียว ใช้ชื่อเสียงข้างมาก และคะแนนเฉลี่ย', async ({ page }) => {
  const revs = [
    R('a', 'ป้าไก่ตามสั่ง', 'u1', 5),
    R('b', 'ป้าไก่ ตามสั่ง', 'u2', 3),
    R('c', 'ร้านป้าไก่ตามสั่ง', 'u3', 4),
    R('d', 'ป้าไก่สั่งตาม', 'u4', 4),
  ];
  await boot(page, { seed: { reviews: revs } });
  await tapStation(page, 'ชิดลม');
  await expect(page.locator('#stWall .rvt')).toHaveCount(1);
  await expect(page.locator('#stWall .rvt')).toContainText('ป้าไก่ตามสั่ง');
  await page.locator('#stWall .rvt').first().click();
  await expect(page.locator('#shpBody .rvm2')).toHaveCount(4);
  await noErrors(page);
});

test('กดถูกใจร้าน / เลิกถูกใจ', async ({ page }) => {
  await boot(page, { seed: { reviews: [R('a', 'กาแฟชิดลม', 'u2', 5)] } });
  await tapStation(page, 'ชิดลม');
  await page.locator('#stWall .rvt').first().click();
  await page.click('#shpLike');
  await expect.poll(async () => (await db(page, 'shop_likes')).length).toBe(1);
  await expect(page.locator('#shpLike')).toContainText('1');
  await page.click('#shpLike');
  await expect.poll(async () => (await db(page, 'shop_likes')).length).toBe(0);
  await noErrors(page);
});

test('แอดมินรวมร้านสองร้านเป็นร้านเดียว', async ({ page }) => {
  const revs = [R('a', 'Casita Cafe', 'u2', 5), R('b', 'บ้านคาสิต้า', 'u3', 4)];
  await boot(page, { admin: true, seed: { reviews: revs } });
  await tapStation(page, 'ชิดลม');
  await expect(page.locator('#stWall .rvt')).toHaveCount(2);
  await page.locator('#stWall .rvt').first().click();
  await page.click('#shpMerge');
  await page.locator('#shpMergeBox [data-mg]').first().click();
  await page.locator('#shpMergeBox [data-mg]').first().click();
  await expect.poll(async () => (await db(page, 'shop_merges')).length).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await expect(page.locator('#stWall .rvt')).toHaveCount(1);
  await noErrors(page);
});

test('ลบรีวิวของตัวเอง (กดสองครั้งเพื่อยืนยัน)', async ({ page }) => {
  await boot(page, { seed: { reviews: [R('a', 'ร้านของฉัน', ME.id, 3)] } });
  await tapStation(page, 'ชิดลม');
  await page.locator('#stWall .rvt').first().click();
  await page.locator('#shpBody .rvm2').first().click();
  await page.click('#oneBody [data-d]');
  await page.click('#oneBody [data-d]');
  await expect.poll(async () => (await db(page, 'reviews')).length).toBe(0);
  await noErrors(page);
});
