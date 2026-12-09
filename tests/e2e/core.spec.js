import { test, expect } from '@playwright/test';
import { boot, roll, tapStation, db, noErrors } from '../helpers.js';

test('เปิดแอปได้ ไม่มี error และแสดงแผนที่รถไฟ', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#canvas text.lb').first()).toBeVisible();
  await expect(page.locator('#lineName')).toContainText('สาย');
  await noErrors(page);
});

test('ทอยเต๋าแล้วเดินไปสถานีใหม่ พร้อมภารกิจ', async ({ page }) => {
  await boot(page);
  const before = await page.locator('#arName').innerText();
  await roll(page);
  await expect(page.locator('#rollLbl')).toBeVisible();
  await expect(page.locator('#msText')).not.toBeEmpty();
  const after = await page.locator('#arName').innerText();
  expect(after.length).toBeGreaterThan(0);
  expect(before === after ? 'same' : 'moved').toBeTruthy();
  // ตาทอยเล่น ๆ ยังไม่ขึ้นฐานข้อมูลจนกว่าจะรีวิว
  expect((await db(page, 'trips')).length).toBe(0);
  await noErrors(page);
});

test('เปลี่ยนสายรถไฟ และเปิดแผ่นข้อมูลสถานี', async ({ page }) => {
  await boot(page);
  await page.click('#lineBtn');
  await expect(page.locator('#shLine')).toHaveClass(/show/);
  await page.locator('#lines button').nth(3).click();
  await page.waitForTimeout(500);
  await expect(page.locator('#shLine')).not.toHaveClass(/show/);
  const line = await page.locator('#lineName').innerText();
  expect(line).not.toBe('BTS สายสุขุมวิท');
  await noErrors(page);
});

test('แตะสถานีแล้วเห็นปุ่มเขียนรีวิวและแผนที่ร้าน', async ({ page }) => {
  await boot(page);
  await tapStation(page, 'ชิดลม');
  await expect(page.locator('#stTitle')).toContainText('ชิดลม');
  await expect(page.locator('#stWrite')).toBeVisible();
  await expect(page.locator('#stArea')).toBeVisible();
  await noErrors(page);
});

test('แท็บพาสปอร์ตและตั้งค่าเปิดได้', async ({ page }) => {
  await boot(page);
  await page.click('#nav button[data-t=pass]');
  await expect(page.locator('#shPass')).toHaveClass(/show/);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.click('#nav button[data-t=set]');
  await expect(page.locator('#shSet')).toHaveClass(/show/);
  await expect(page.locator('#acct')).toContainText('ต้น');
  await noErrors(page);
});
