import { test, expect } from '@playwright/test';
import { boot, noErrors, fx } from '../helpers.js';

const faceOf = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bkkrail.v1')).S.face || '');

async function pick(page, file) {
  await page.click('#nav button[data-t=set]');
  await expect(page.locator('#faceCamBtn')).toBeVisible();
  await expect(page.locator('#faceCam')).toHaveAttribute('capture', 'user');
  await expect(page.locator('#faceFile')).not.toHaveAttribute('capture', /.*/);
  await page.setInputFiles('#faceFile', fx(file));
  await expect(page.locator('#shFace')).toHaveClass(/show/);
}

test('รูปหน้าปกติ (ถ่าย/เลือกจากคลัง): ตัดเป็นวงกลม เก็บเป็น JPEG', async ({ page }) => {
  await boot(page);
  await pick(page, 'face.jpg');
  await expect(page.locator('#feTitle')).toHaveText('จัดหน้าให้อยู่ในวงกลม');
  await page.click('#faceUse');
  expect(await faceOf(page)).toMatch(/^data:image\/jpeg;base64,/);
  await expect(page.locator('#ntok clipPath')).toHaveCount(1);
  await noErrors(page);
});

test('รูปพื้นหลังโปร่งใส: ไม่มีกรอบวงกลม เก็บเป็น PNG และใช้ในทริปได้', async ({ page }) => {
  await boot(page);
  await pick(page, 'sticker.png');
  await expect(page.locator('#feTitle')).toHaveText('จัดรูปให้อยู่ในกรอบ');
  await page.click('#faceUse');
  const f = await faceOf(page);
  expect(f).toMatch(/^data:image\/png;base64,/);
  expect(f.length).toBeLessThanOrEqual(58000);
  await expect(page.locator('#ntok clipPath')).toHaveCount(0);
  await expect(page.locator('#ntok image')).toHaveCount(1);
  // สร้างทริป: รูป PNG ถูกส่งไปเป็นหน้าในทริป
  await page.keyboard.press('Escape');
  await page.click('#tripBtn');
  await page.fill('#tpName', 'ทดสอบหน้า');
  await page.click('#tpNew');
  await expect(page.locator('#tripPill')).toBeVisible();
  const m = await page.evaluate(() => window.__db.trip_members[0].face || '');
  expect(m).toMatch(/^data:image\/png;base64,/);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/face-sticker.png' });
  await noErrors(page);
});
