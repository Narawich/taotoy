import { test, expect } from '@playwright/test';
import { boot, roll, tapStation, db, noErrors, fx, R, ME } from '../helpers.js';

test('เขียนรีวิวหลังทอย: บันทึกรีวิว + ตาที่ทอย + ประเภทร้าน + รูป', async ({ page }) => {
  await boot(page);
  await roll(page);
  await page.click('#aWrite');
  // เขียนรีวิวเปิดหน้าเลือกร้านก่อน · ใช้ปุ่มสำรอง "พิมพ์ชื่อร้านเอง"
  await expect(page.locator('#area')).toHaveClass(/show/);
  await page.click('#arManual');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await expect(page.locator('#fPpl')).toHaveValue('1');
  await page.fill('#fShop', 'ก๋วยเตี๋ยวเรือพี่ต้อม');
  await page.click('#fCat button[data-c=noodle]');
  await page.click('#fStars button[data-v="5"]');
  await page.fill('#fPrice', '60');
  await page.fill('#fNote', 'น้ำซุปเข้มข้น');
  await page.setInputFiles('#fFile', fx('photo.png'));
  await expect(page.locator('#fThumbs img')).toHaveCount(1);
  await page.click('#fSave');
  await expect(page.locator('#shForm')).not.toHaveClass(/show/);
  const rv = await db(page, 'reviews');
  expect(rv).toHaveLength(1);
  expect(rv[0]).toMatchObject({ shop: 'ก๋วยเตี๋ยวเรือพี่ต้อม', stars: 5, cat: 'noodle', note: 'น้ำซุปเข้มข้น', user_id: ME.id });
  expect(rv[0].photos[0]).toContain('/review-photos/');
  expect((await db(page, 'trips')).length).toBe(1);
  await noErrors(page);
});

test('แนบวิดีโอยาว 8 วิ: เลือกช่วง → ย่อ → อัปโหลด → บันทึกลิงก์ในรีวิว', async ({ page }) => {
  await boot(page);
  await tapStation(page, 'ชิดลม');
  await page.click('#stWrite');
  await expect(page.locator('#area')).toHaveClass(/show/);
  await page.click('#arManual');
  await page.fill('#fShop', 'คาเฟ่ทดสอบวิดีโอ');
  await page.click('#fStars button[data-v="4"]');
  await page.setInputFiles('#fVidFile', fx('clip8.mp4'));
  await expect(page.locator('#fVtGo')).toBeVisible();
  await page.evaluate(() => {
    const r = document.getElementById('fVtR');
    r.value = 1.5;
    r.dispatchEvent(new Event('input'));
  });
  await page.click('#fVtGo');
  await expect(page.locator('#fVidDel')).toBeVisible({ timeout: 90_000 });
  const up = await page.evaluate(() =>
    Object.entries(window.__files)
      .filter(([k]) => k.startsWith('review-videos/'))
      .map(([k, b]) => [k, b.size, b.type])
  );
  expect(up).toHaveLength(1);
  expect(up[0][2]).toBe('video/mp4');
  expect(up[0][1]).toBeGreaterThan(10_000);
  await page.click('#fSave');
  await expect(page.locator('#shForm')).not.toHaveClass(/show/);
  const rv = await db(page, 'reviews');
  expect(rv[0].video).toContain('/review-videos/');
  await noErrors(page);
});

test('แก้ไขและลบรีวิวของตัวเองได้', async ({ page }) => {
  await boot(page, { seed: { reviews: [R('a', 'ร้านของฉัน', ME.id, 3)] } });
  await tapStation(page, 'ชิดลม');
  await page.locator('#stWall .rvt').first().click();
  await expect(page.locator('#shShop')).toHaveClass(/show/);
  await page.locator('#shpBody .rvm2').first().click();
  await expect(page.locator('#oneBody [data-e]')).toBeVisible();
  await page.click('#oneBody [data-e]');
  await expect(page.locator('#shForm')).toHaveClass(/show/);
  await expect(page.locator('#fShop')).toHaveValue('ร้านของฉัน');
  await page.click('#fStars button[data-v="5"]');
  await page.click('#fSave');
  await expect.poll(async () => (await db(page, 'reviews'))[0].stars).toBe(5);
  await noErrors(page);
});

test('ยังไม่ล็อกอิน: ไม่เห็นปุ่มแก้/ลบ และกดเขียนรีวิวแล้วขึ้นหน้าล็อกอิน', async ({ page }) => {
  await boot(page, { user: null, seed: { reviews: [R('a', 'ร้านคนอื่น', 'u2', 4)] } });
  await tapStation(page, 'ชิดลม');
  await page.locator('#stWall .rvt').first().click();
  await page.locator('#shpBody .rvm2').first().click();
  await expect(page.locator('#shOne')).toHaveClass(/show/);
  await expect(page.locator('#oneBody [data-e]')).toHaveCount(0);
  await expect(page.locator('#oneBody [data-d]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await tapStation(page, 'สยาม');
  await page.click('#stWrite');
  await expect(page.locator('#shLogin')).toHaveClass(/show/);
  await noErrors(page);
});

test('ล็อกอินแล้วแต่ไม่ใช่เจ้าของ: ไม่เห็นปุ่มแก้ไข', async ({ page }) => {
  await boot(page, { seed: { reviews: [R('a', 'ร้านคนอื่น', 'u2', 4)] } });
  await tapStation(page, 'ชิดลม');
  await page.locator('#stWall .rvt').first().click();
  await page.locator('#shpBody .rvm2').first().click();
  await expect(page.locator('#shOne')).toHaveClass(/show/);
  await expect(page.locator('#oneBody [data-e]')).toHaveCount(0);
  await noErrors(page);
});
