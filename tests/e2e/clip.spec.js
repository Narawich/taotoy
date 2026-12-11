import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { boot, noErrors, fx, ME } from '../helpers.js';

// ทริปวันนี้: สยาม → อโศก (4 สถานี) + รีวิว 1 ร้านที่มีพิกัดและวิดีโอ
const now = Date.now();
const GEO = [
  ['CEN', 13.7456, 100.5341],
  ['E1', 13.7441, 100.543],
  ['E2', 13.743, 100.549],
  ['E3', 13.7405, 100.555],
  ['E4', 13.737, 100.5604],
].map(([c, lat, lng]) => ({ line_id: 'suk', station_code: c, lat, lng }));
const seed = {
  station_geo: GEO,
  trips: [
    {
      id: 't1',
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
      created_at: new Date(now - 20 * 60e3).toISOString(),
    },
  ],
  reviews: [
    {
      id: 'r1',
      user_id: ME.id,
      line_id: 'suk',
      station_code: 'E4',
      station_name: 'อโศก',
      shop: 'Secret Corner Art Toys Cafe',
      menu: 'มัทฉะลาเต้\nขนมปังเนยโสด',
      stars: 5,
      price: 60,
      note: 'น้ำซุปเข้มข้น',
      photos: [],
      tags: ['คุ้มราคา', 'ต้องกลับมาซ้ำ'],
      cat: 'noodle',
      here: true,
      place_id: 'p1',
      place_lat: 13.7385,
      place_lng: 100.562,
      video: 'https://cdn.example.com/test-clip.mp4',
      created_at: new Date(now - 10 * 60e3).toISOString(),
    },
  ],
};

async function openClip(page) {
  await page.route(/test-clip\.mp4/, (r) =>
    r.fulfill({
      body: fs.readFileSync(fx('clip8.mp4')),
      contentType: 'video/mp4',
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  );
  await boot(page, { seed });
  await page.click('#nav button[data-t=clip]');
  await expect(page.locator('#shClip')).toHaveClass(/show/);
  await page.locator('.cpi').first().click();
  await page.click('#cpMake');
  await expect(page.locator('#story')).toHaveClass(/show/);
  await expect(page.locator('#stMsg')).toContainText('ความยาว', { timeout: 30_000 });
}
async function record(page) {
  await page.click('#stRec');
  await expect(page.locator('#stMsg')).toContainText('อัดเสร็จ', { timeout: 150_000 });
  await expect(page.locator('#stShare')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.getElementById('stVid').duration || 0)).toBeGreaterThan(0);
  return page.evaluate(() => document.getElementById('stVid').duration);
}

test('คลิปแบบการ์ตูน: อัดเป็น MP4 ความยาวครบ แล้วแชร์ได้', async ({ page }) => {
  await openClip(page);
  await expect(page.locator('#stSty button[data-sty=classic]')).toHaveAttribute('aria-pressed', 'true');
  const msg = await page.locator('#stMsg').innerText();
  const want = +msg.match(/ความยาว (\d+)/)[1];
  const dur = await record(page);
  expect(Math.abs(dur - want)).toBeLessThan(1.5);
  await page.click('#stShare');
  await expect.poll(() => page.evaluate(() => window.__shared && window.__shared.type)).toBe('video/mp4');
  await noErrors(page);
});

test('คลิปแบบแผนที่: แผนที่จริง + โมเมนต์วิดีโอที่ร้าน อัดได้ครบ', async ({ page }) => {
  await openClip(page);
  await page.click('#stSty button[data-sty=map]');
  await expect(page.locator('#stSty button[data-sty=map]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#stMsg')).toContainText('ความยาว', { timeout: 30_000 });
  await expect(page.locator('#stMsg')).not.toContainText('แบบการ์ตูนแทน');
  const want = +(await page.locator('#stMsg').innerText()).match(/ความยาว (\d+)/)[1];
  const dur = await record(page);
  expect(Math.abs(dur - want)).toBeLessThan(1.5);
  // แบบที่เลือกถูกจำไว้
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bkkrail.v1')).S.clipSty);
  expect(saved).toBe('map');
  if (process.env.SAVE_CLIP) {
    const b64 = await page.evaluate(async () => {
      const a = new Uint8Array(await (await fetch(document.getElementById('stVid').src)).arrayBuffer());
      let s = '';
      for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768));
      return btoa(s);
    });
    fs.writeFileSync(process.env.SAVE_CLIP, Buffer.from(b64, 'base64'));
  }
  await noErrors(page);
});
