// v4.2: ภารกิจจากเต๋า + พาสปอร์ตประเทศไทย
import { test, expect } from '@playwright/test';
import { boot, db, noErrors } from '../helpers.js';

const MIS = {
  prov: 'th80',
  ts: 1,
  items: [
    { k: 'tr:train', t: 'เดินทางไปด้วยรถไฟ', auto: true, done: false },
    { k: 'eat', t: 'กินของขึ้นชื่อของนครศรีธรรมราช 1 อย่าง', done: false },
    { k: 'three', t: 'เที่ยวให้ครบ 3 ที่ภายในวันเดียว', auto: true, done: false },
  ],
};
const TV = (id, to, extra = {}) => ({
  id,
  user_id: 'u1',
  from_prov: 'th10',
  to_prov: to,
  transport: 'car',
  start_date: '2026-10-01',
  end_date: '2026-10-02',
  title: 'ทริป ' + to,
  stops: [{ title: 'ที่หนึ่ง', kind: 'see', day: 1, photos: [] }],
  missions: [],
  status: 'public',
  created_at: '2026-10-05T05:00:00Z',
  ...extra,
});

test('ทอยเต๋าได้จังหวัด → ขึ้นภารกิจ 3 ข้อ → รับภารกิจ → แถบภารกิจบนแผนที่', async ({ page }) => {
  await boot(page, { path: '/#thai' });
  await page.click('#thRand');
  await expect(page.locator('#shThMis')).toHaveClass(/show/, { timeout: 8000 });
  await expect(page.locator('#msList li')).toHaveCount(3);
  const prov = (await page.locator('#msTitle').textContent()).trim();
  await expect(page.locator('#thSel')).toContainText(prov);
  // อย่างน้อย 1 ข้อที่แอปเช็กให้ได้
  await expect(page.locator('#msList small').first()).toContainText('แอปเช็กให้');
  await page.click('#msTake');
  await expect(page.locator('#shThMis')).not.toHaveClass(/show/);
  await expect(page.locator('#thAct')).toBeVisible();
  await expect(page.locator('#thAct')).toContainText(prov);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('taotoy.thmis')));
  expect(saved.items).toHaveLength(3);
  // แตะแถบ → บันทึกทริปจังหวัดนั้น
  await page.click('#thAct');
  await page.click('#msWrite');
  await expect(page.locator('#shTvEd')).toHaveClass(/show/);
  await expect(page.locator('#edMis')).toBeVisible();
  await expect(page.locator('#edMis .edmi')).toHaveCount(3);
  await noErrors(page);
});

test('ทอยใหม่จากหน้าภารกิจ = ทอยเต๋าอีกรอบ', async ({ page }) => {
  await boot(page, { path: '/#thai' });
  await page.click('#thRand');
  await expect(page.locator('#shThMis')).toHaveClass(/show/, { timeout: 8000 });
  const a = (await page.locator('#msTitle').textContent()).trim();
  await page.click('#msReroll');
  await expect(page.locator('#shThMis')).toHaveClass(/show/, { timeout: 8000 });
  await expect(page.locator('#msTitle')).not.toHaveText(a);
  await noErrors(page);
});

test('บันทึกทริปพร้อมภารกิจ: ข้อที่แอปเช็กได้ติ๊กเอง + ติ๊กเองที่เหลือ → ครบได้ตราทอง', async ({ page }) => {
  await page.addInitScript((m) => localStorage.setItem('taotoy.thmis', JSON.stringify(m)), MIS);
  await boot(page, { path: '/#thai' });
  await expect(page.locator('#thAct')).toContainText('นครศรีธรรมราช');
  await page.click('#thNew');
  // ยังไม่ได้เลือกจังหวัด → ยังไม่มีภารกิจ
  await expect(page.locator('#edMis')).toBeHidden();
  await page.selectOption('#edTo', 'th80');
  await expect(page.locator('#edMis')).toBeVisible();
  await expect(page.locator('#edMis .edmh')).toContainText('0/3');
  await page.click('#edTr [data-tr="train"]');
  await expect(page.locator('#edMis .edmh')).toContainText('1/3');
  await page.locator('#edMis input[data-mi="1"]').check();
  await expect(page.locator('#edMis .edmh')).toContainText('2/3');
  for (const [k, name] of ['วัดพระมหาธาตุ', 'ร้านขนมจีน', 'ตลาดหัวอิฐ'].entries()) {
    if (k) await page.click('#edAdd');
    await page.locator('#edStops .eds').nth(k).locator('[data-k=title]').fill(name);
  }
  await expect(page.locator('#edMis .edmh')).toContainText('3/3');
  await page.fill('#edTitleIn', 'ภารกิจนครศรีฯ');
  await page.click('#edPost');
  await expect(page.locator('#toast')).toContainText('ตราทอง');
  await expect
    .poll(async () => (await db(page, 'travels')).find((t) => t.title === 'ภารกิจนครศรีฯ') || null)
    .not.toBeNull();
  const row = (await db(page, 'travels')).find((t) => t.title === 'ภารกิจนครศรีฯ');
  expect(row.missions).toHaveLength(3);
  expect(row.missions.every((m) => m.done)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('taotoy.thmis'))).toBeNull();
  await expect(page.locator('#thAct')).toBeHidden();
  await page.click('#stClose');
  await expect(page.locator('#tvBody .tvmis')).toContainText('ทำครบแล้ว!');
  await noErrors(page);
});

test('พาสปอร์ต: ระบายสีเฉพาะจังหวัดที่ตัวเองไป (ตราทอง = ภารกิจครบ) · ทริปคนอื่นไม่นับ', async ({ page }) => {
  await boot(page, {
    path: '/',
    seed: {
      travels: [
        TV('a', 'th80', { missions: MIS.items.map((m) => ({ ...m, done: true })) }),
        TV('b', 'th50', { status: 'draft' }),
        TV('c', 'th50'),
        TV('d', 'th20', { user_id: 'u2' }),
      ],
    },
  });
  await expect(page.locator('#hubPv')).toHaveText('2');
  await page.click('#hubPass');
  await expect(page.locator('#shTpass')).toHaveClass(/show/);
  await expect(page.locator('#tpKpi')).toContainText('2/77');
  await expect(page.locator('#tpMap path')).toHaveCount(77);
  await expect(page.locator('#tpMap path[data-pv="th80"]')).toHaveClass(/\bg\b/);
  await expect(page.locator('#tpMap path[data-pv="th50"]')).toHaveClass(/\bv\b/);
  await expect(page.locator('#tpMap path[data-pv="th20"]')).not.toHaveClass(/\b[vg]\b/);
  await expect(page.locator('#tpReg')).toContainText('ภาคเหนือ');
  await page.locator('#tpMap path[data-pv="th50"]').dispatchEvent('click');
  await expect(page.locator('#tpSel')).toContainText('ไปแล้ว 2 ทริป');
  await page.locator('#tpSel [data-tv="c"]').click();
  await expect(page).toHaveURL(/#tv\/c$/);
  await expect(page.locator('#tvBody')).toContainText('ทริป th50');
  await noErrors(page);
});

test('พาสปอร์ตตอนยังไม่ล็อกอิน: ชวนเข้าสู่ระบบ', async ({ page }) => {
  await boot(page, { user: null, path: '/' });
  await page.click('#hubPass');
  await expect(page.locator('#tpMap')).toContainText('เข้าสู่ระบบก่อน');
  await expect(page.locator('#tpIn')).toBeVisible();
});

test('ฟีด: รูปแนวตั้งในการ์ดทริปไม่ล้นออกนอกการ์ด', async ({ page }) => {
  await page.route(/img\.test\/tall\d\.jpg/, (r) =>
    r.fulfill({ path: 'tests/fixtures/tall.jpg', contentType: 'image/jpeg' })
  );
  const ph = [1, 2, 3].map((k) => `https://img.test/tall${k}.jpg`);
  await boot(page, {
    path: '/#thai',
    seed: {
      travels: [TV('t1', 'th50', { user_id: 'u2', stops: [{ title: 'ดอย', kind: 'see', day: 1, photos: ph }] })],
    },
  });
  await page.locator('.thpin[data-pv="th50"]').click();
  await page.click('#thOpen');
  const card = page.locator('#pvList .tvc').first();
  await expect(card.locator('.tvph img')).toHaveCount(3);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.tvph img')].every((i) => i.complete && i.naturalWidth)
  );
  const cb = await card.boundingBox(),
    gb = await card.locator('.tvph').boundingBox();
  expect(gb.height).toBeLessThanOrEqual(141);
  for (const im of await card.locator('.tvph img').all()) {
    const b = await im.boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(cb.y + cb.height);
    expect(b.x + b.width).toBeLessThanOrEqual(cb.x + cb.width);
  }
  await noErrors(page);
});
