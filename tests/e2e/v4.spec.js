// v4.0: หน้ารวมเมนู + เที่ยวประเทศไทย
import { test, expect } from '@playwright/test';
import { boot, db, noErrors, roll, R } from '../helpers.js';

const TV = (id, to, extra = {}) => ({
  id,
  user_id: 'u2',
  from_prov: 'th10',
  to_prov: to,
  transport: 'plane',
  start_date: '2026-11-01',
  end_date: '2026-11-03',
  title: 'ไหว้พระธาตุ กินขนมจีน',
  stops: [
    { title: 'วัดพระมหาธาตุวรมหาวิหาร', kind: 'see', day: 1, note: 'ไปช่วงเช้า', cost: 0, dur: '1–2 ชม.', photos: [] },
    { title: 'ร้านขนมจีนเจ้าดัง', kind: 'eat', day: 1, cost: 80, photos: [] },
    { title: 'หมู่บ้านคีรีวง', kind: 'see', day: 2, cost: 200, lat: 8.43, lng: 99.79, photos: [] },
  ],
  travel_cost: 2500,
  stay_cost: 1200,
  people: 1,
  status: 'public',
  created_at: '2026-11-05T05:00:00Z',
  ...extra,
});
const SEED = {
  travels: [
    TV('tvA', 'th80'),
    TV('tvB', 'th80', { transport: 'train', end_date: '2026-11-01', title: 'เดย์ทริปในเมือง', user_id: 'u3' }),
    TV('tvC', 'th83', { title: 'ภูเก็ตชิล ๆ' }),
    TV('tvD', 'th80', { status: 'draft', title: 'ร่างของคนอื่น' }),
  ],
  reviewer_names: [
    { id: 'u2', masked_name: 'Na**' },
    { id: 'u3', masked_name: 'Pl**' },
  ],
};

test('หน้ารวมเมนู: เปิดแอปเจอหน้านี้ก่อน เข้าโหมดสถานีแล้วกดบ้านกลับมาได้', async ({ page }) => {
  await boot(page, { path: '/' });
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#hubHi')).toContainText('สวัสดี');
  await expect(page.locator('#modeStation')).toContainText('ตะลุยกินรอบสถานี');
  await expect(page.locator('#modeThai')).toContainText('เที่ยวประเทศไทย');
  // สองการ์ดขนาดเท่ากัน
  const [a, b] = await Promise.all(['#modeStation', '#modeThai'].map((s) => page.locator(s).boundingBox()));
  expect(Math.abs(a.height - b.height)).toBeLessThan(2);
  await page.click('#modeStation');
  await expect(page).toHaveURL(/#station$/);
  await expect(page.locator('#rollBtn')).toBeVisible();
  await expect(page.locator('#hub')).toBeHidden();
  await page.click('#homeBtn');
  await expect(page.locator('#hub')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#hub')).toBeHidden();
  await noErrors(page);
});

test('หน้ารวมเมนู: แตะรูปหน้า → บัญชี + เปลี่ยนหน้าตัวละคร', async ({ page }) => {
  await boot(page, { path: '/' });
  await page.click('#hubAv');
  await expect(page.locator('#shMe')).toHaveClass(/show/);
  await expect(page.locator('#acct')).toContainText('ต้น ใจดี');
  await expect(page.locator('#faceBox')).toContainText('ถ่ายรูปหน้า');
  await expect(page.locator('#optChar button').first()).toBeVisible();
  await noErrors(page);
});

test('ยังไม่ล็อกอิน: หน้ารวมเมนูมีปุ่มเข้าสู่ระบบ · บันทึกทริปต้องล็อกอินก่อน', async ({ page }) => {
  await boot(page, { user: null, path: '/' });
  await expect(page.locator('#hubSignIn')).toBeVisible();
  await page.click('#modeThai');
  await page.click('#thNew');
  await expect(page.locator('#shTvEd')).toHaveClass(/show/);
  await expect(page.locator('#edLogin')).toContainText('เข้าสู่ระบบก่อน');
  await expect(page.locator('#edForm')).toBeHidden();
});

test('แผนที่: หมุดจำนวนทริปต่อจังหวัด (ไม่นับร่าง) → ฟีดจังหวัด → อ่านทริป', async ({ page }) => {
  await boot(page, { path: '/#thai', seed: SEED });
  const pin = page.locator('.thpin[data-pv="th80"]');
  await expect(pin).toContainText('2', { timeout: 10_000 });
  await expect(pin).toContainText('นครศรีธรรมราช');
  await expect(page.locator('.thpin[data-pv="th83"] b')).toHaveText('1');
  await pin.click();
  await expect(page.locator('#thSel')).toContainText('2 ทริป');
  await page.click('#thOpen');
  await expect(page.locator('#shProv')).toHaveClass(/show/);
  await expect(page.locator('#pvTitle')).toHaveText('นครศรีธรรมราช');
  await expect(page.locator('#pvList .tvc')).toHaveCount(2);
  await expect(page.locator('#pvList')).toContainText('คุณ Na**');
  await expect(page.locator('#pvList')).not.toContainText('ร่างของคนอื่น');
  await expect(page.locator('#pvKpi')).toContainText('2 ทริป'.split(' ')[0]);
  // กรอง: รถไฟ
  await page.click('#pvFil [data-f="train"]');
  await expect(page.locator('#pvList .tvc')).toHaveCount(1);
  await expect(page.locator('#pvList')).toContainText('เดย์ทริปในเมือง');
  await page.click('#pvFil [data-f="all"]');
  await page.locator('#pvList .tvc', { hasText: 'ไหว้พระธาตุ' }).click();
  await expect(page).toHaveURL(/#tv\/tvA$/);
  const tv = page.locator('#tvBody');
  await expect(tv).toContainText('3 วัน 2 คืน');
  await expect(tv).toContainText('เครื่องบิน');
  await expect(tv).toContainText('วันที่ 1');
  await expect(tv).toContainText('วันที่ 2');
  await expect(tv).toContainText('หมู่บ้านคีรีวง');
  // 2500 + 1200 + 80 + 200
  await expect(tv.locator('.tvcg b.tot')).toHaveText('฿3,980');
  await expect(page.locator('#tvPlan')).toBeVisible();
  await expect(page.locator('#tvEdit')).toHaveCount(0);
  // ทริปคนอื่น: เห็นเส้นทาง แต่ไม่มีปุ่มดูคลิปทริป
  await expect(page.locator('#tvBody .tvroute')).toContainText('กรุงเทพฯ → นครศรีธรรมราช');
  await expect(page.locator('#tvClip')).toHaveCount(0);
  await noErrors(page);
});

test('ลิงก์ตรงไปยังทริป #tv/<id> เปิดหน้าอ่านทริปเลย', async ({ page }) => {
  await boot(page, { path: '/#tv/tvC', seed: SEED });
  await expect(page.locator('#shTv')).toHaveClass(/show/);
  await expect(page.locator('#tvBody')).toContainText('ภูเก็ตชิล ๆ');
  await page.locator('#shTv [data-close]').click();
  await expect(page).toHaveURL(/#thai$/);
  await noErrors(page);
});

test('บันทึกทริป: กรอกครบ + อัปรูป → โพสต์ → ขึ้นหน้าอ่านทริป + เปิดคลิปทริป', async ({ page }) => {
  await boot(page, { path: '/#thai', seed: SEED });
  await page.locator('.thpin[data-pv="th80"]').click();
  await page.click('#thNew');
  await expect(page.locator('#shTvEd')).toHaveClass(/show/);
  await expect(page.locator('#edTo')).toHaveValue('th80');
  await expect(page.locator('#edFrom')).toHaveValue('th10');
  await page.click('#edTr [data-tr="train"]');
  await page.fill('#edD0', '2026-12-01');
  await page.fill('#edD1', '2026-12-03');
  await expect(page.locator('#edDur')).toHaveText('= 3 วัน 2 คืน');
  // โพสต์ไม่ได้ถ้ายังไม่มีชื่อทริป
  await page.click('#edPost');
  await expect(page.locator('#edErr')).toHaveText('ตั้งชื่อทริปก่อน');
  await page.fill('#edTitleIn', 'ทริปทดสอบนครศรีฯ');
  const s1 = page.locator('#edStops .eds').first();
  await s1.locator('[data-k=title]').fill('วัดพระมหาธาตุ');
  await s1.locator('[data-k=file]').setInputFiles('tests/fixtures/photo.png');
  await expect(s1.locator('.edth img')).toHaveCount(1, { timeout: 10_000 });
  await s1.locator('[data-k=cost]').fill('100');
  await page.click('#edAdd');
  const s2 = page.locator('#edStops .eds').nth(1);
  await s2.locator('[data-k=title]').fill('ร้านขนมจีน');
  await s2.locator('[data-act=kind][data-kind=eat]').click();
  await page.locator('#edStops .eds').nth(1).locator('[data-k=day]').selectOption('2');
  await page.locator('#edStops .eds').nth(1).locator('[data-k=cost]').fill('60');
  await page.fill('#edCostTr', '900');
  await expect(page.locator('#edTot')).toHaveText('฿1,060');
  await page.click('#edPost');
  await expect
    .poll(async () => (await db(page, 'travels')).find((t) => t.title === 'ทริปทดสอบนครศรีฯ') || null)
    .toMatchObject({
      from_prov: 'th10',
      to_prov: 'th80',
      transport: 'train',
      start_date: '2026-12-01',
      end_date: '2026-12-03',
      travel_cost: 900,
      status: 'public',
    });
  const row = (await db(page, 'travels')).find((t) => t.title === 'ทริปทดสอบนครศรีฯ');
  expect(row.stops).toHaveLength(2);
  expect(row.stops[0]).toMatchObject({ title: 'วัดพระมหาธาตุ', kind: 'see', day: 1, cost: 100 });
  expect(row.stops[0].photos).toHaveLength(1);
  expect(row.stops[0].photos[0]).toMatch(/^https:\/\//);
  expect(row.stops[1]).toMatchObject({ title: 'ร้านขนมจีน', kind: 'eat', day: 2, cost: 60 });
  await expect(page.locator('#story')).toHaveClass(/show/, { timeout: 15_000 });
  await expect(page.locator('#stSty')).toBeHidden();
  await expect(page.locator('#stMsg')).toContainText('ความยาว', { timeout: 20_000 });
  await page.click('#stClose');
  await expect(page.locator('#tvBody')).toContainText('ทริปทดสอบนครศรีฯ');
  await expect(page.locator('#tvEdit')).toBeVisible();
  await expect(page.locator('#tvClip')).toBeVisible();
  // หมุดจังหวัดเพิ่มเป็น 3
  await page.locator('#shTv [data-close]').click();
  await expect(page.locator('.thpin[data-pv="th80"] b')).toHaveText('3');
  await noErrors(page);
});

test('บันทึกร่าง → อยู่ใน "ทริปของฉัน" แต่คนอื่นไม่เห็น', async ({ page }) => {
  await boot(page, { path: '/#thai', seed: SEED });
  await page.click('#thNew');
  await page.selectOption('#edTo', 'th50');
  await page.locator('#edStops .eds').first().locator('[data-k=title]').fill('ดอยสุเทพ');
  await page.click('#edDraft');
  await expect
    .poll(async () => (await db(page, 'travels')).find((t) => t.to_prov === 'th50') || null)
    .toMatchObject({
      status: 'draft',
      title: 'ทริปเชียงใหม่',
    });
  await expect(page.locator('.thpin[data-pv="th50"]')).toHaveCount(0);
  await page.click('#thMine');
  await expect(page.locator('#pvList .tvc')).toHaveCount(1);
  await expect(page.locator('#pvList')).toContainText('ร่าง');
  await page.locator('#pvList .tvc').click();
  await expect(page.locator('#shTvEd')).toHaveClass(/show/);
  await expect(page.locator('#edTo')).toHaveValue('th50');
  await noErrors(page);
});

test('ใช้ทริปคนอื่นเป็นแผนของฉัน: ได้ที่เที่ยวเดิม (ไม่เอารูป/ค่าใช้จ่ายของเขา)', async ({ page }) => {
  await boot(page, { path: '/#tv/tvA', seed: SEED });
  await page.click('#tvPlan');
  await expect(page.locator('#shTvEd')).toHaveClass(/show/);
  await expect(page.locator('#edTitleIn')).toHaveValue('แผน: ไหว้พระธาตุ กินขนมจีน');
  await expect(page.locator('#edStops .eds')).toHaveCount(3);
  await expect(page.locator('#edTot')).toHaveText('฿0');
  await noErrors(page);
});

test('ทอยเต๋าสุ่มจังหวัด (เลือกภาคได้) แล้วค้นหาจังหวัดด้วยชื่อ', async ({ page }) => {
  await boot(page, { path: '/#thai', seed: SEED });
  // ทอยเต๋าเฉพาะภาคใต้: หน้าลูกเต๋า = จังหวัดที่ได้ และเป็นจังหวัดภาคใต้
  await page.selectOption('#thScope', 's');
  await page.click('#thRand');
  await expect(page.locator('#thOpen')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#thRes')).toContainText('ภาคใต้');
  await expect(page.locator('#thSel')).toContainText('ภาคใต้');
  const got = (await page.locator('#thRes em').textContent()).trim();
  const face = (await page.locator('#thDieTx').textContent()).trim();
  expect(got.replace('กรุงเทพมหานคร', 'กรุงเทพฯ')).toBe(face);
  await expect(page.locator('#thDie')).toHaveClass(/land/);
  await page.fill('#thQ', 'ภูเก็ต');
  await page.press('#thQ', 'Enter');
  await expect(page.locator('#thSel')).toContainText('ภูเก็ต');
  await expect(page.locator('#thSel')).toContainText('1 ทริป');
  await noErrors(page);
});

test('เข้าโหมดสถานีจากหน้ารวมเมนู → ทอยเต๋า เดิน ได้ภารกิจ · กลับบ้านแล้วเข้าใหม่/รีโหลด ตำแหน่งยังอยู่', async ({ page }) => {
  await boot(page, { path: '/' });
  await page.click('#modeStation');
  await expect(page.locator('#rollBtn')).toBeVisible();
  await roll(page);
  const after = await page.locator('#arName').textContent();
  await expect(page.locator('#msText')).not.toBeEmpty();
  // ตาทอยเล่น ๆ ยังไม่ขึ้นฐานข้อมูลจนกว่าจะรีวิว (กติกาเดิม)
  expect((await db(page, 'trips')).length).toBe(0);
  await page.click('#homeBtn');
  await expect(page.locator('#hub')).toBeVisible();
  await page.click('#modeStation');
  await expect(page.locator('#arName')).toHaveText(after);
  await page.reload();
  await expect(page.locator('#rollBtn')).toBeVisible();
  await expect(page.locator('#arName')).toHaveText(after);
  await noErrors(page);
});

test('หน้ารวมเมนู: ตัวเลขสถานีที่รีวิวแล้วขึ้นทันที ไม่ต้องเข้าโหมดสถานีก่อน', async ({ page }) => {
  await boot(page, {
    path: '/',
    seed: {
      reviews: [
        R('a', 'ร้านหนึ่ง', 'u1', 5),
        R('b', 'ร้านสอง', 'u1', 4),
        R('c', 'ร้านสาม', 'u1', 4, { station_code: 'E4', station_name: 'อโศก' }),
        R('d', 'ร้านคนอื่น', 'u2', 3, { station_code: 'E5', station_name: 'พร้อมพงษ์' }),
      ],
    },
  });
  await expect(page.locator('#hubSt')).toHaveText('2');
  await noErrors(page);
});
