# เต๋าทอย · ทอยเต๋า ตะลุยกินรอบสถานี

เกมทอยเต๋าสุ่มสถานี BTS · MRT ไปตะลุยกิน รีวิวร้าน ชวนเพื่อน แล้วทำคลิปแนวตั้งลงสตอรี่
เว็บแอปแบบมือถือก่อน (mobile-first) · Vite + JavaScript (ES modules) · Supabase · deploy บน Vercel

## เริ่มพัฒนาในเครื่อง

ต้องมี Node.js 18 ขึ้นไป

```bash
npm install
npm run dev          # เปิด http://localhost:5173 (ไม่มีค่า Supabase = โหมดทดลอง เก็บข้อมูลในเครื่อง)
npm test             # เทสต์อัตโนมัติทั้งหมด (Playwright + Supabase จำลอง)
npm run lint         # ตรวจโค้ด (ESLint)
npm run format       # จัดรูปแบบโค้ด (Prettier)
npm run build        # สร้างเว็บจริงลง dist/ (Vercel รันคำสั่งนี้เอง)
npm run build:artifact   # สร้างไฟล์เดียวสำหรับ claude.ai artifact ลง dist-artifact/
```

อยากต่อ Supabase จริงตอน dev: สร้างไฟล์ `.env.local` (ไม่ขึ้น Git) แล้วรันด้วย
`SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run dev`

## ค่าที่ตั้งใน Vercel (Settings → Environments → Production → Environment Variables)

| ชื่อ                                  | ใช้ทำอะไร                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | ต่อฐานข้อมูล (Vercel + Supabase ใส่ให้เอง หรือชื่อ `NEXT_PUBLIC_*` / `SUPABASE_PUBLISHABLE_KEY` ก็ได้) |
| `MAPTILER_KEY`                      | แผนที่ MapTiler ทั้งหน้าแผนที่ร้านและคลิป (ไม่ตั้ง = ใช้ OpenStreetMap) · จำกัดโดเมนในหน้า MapTiler         |
| `SITE_URL`                          | โดเมนหลักสำหรับรูปพรีวิวลิงก์ เช่น `https://www.taotoy.com`                                          |

ค่าพวกนี้ถูกใส่ลงเว็บตอน build (ดูใน Build Logs บรรทัด `[env] ...`) เปลี่ยนค่าแล้วต้อง Redeploy
**ห้าม**ใส่ service role key หรือ ANTHROPIC_API_KEY ในเว็บ/Git — ใช้ Supabase Secrets เท่านั้น

## โครงสร้างโค้ด

```
index.html               หน้าเว็บ (โครง HTML ทั้งหมด)
public/brand/            โลโก้ ไอคอน รูปพรีวิวลิงก์
public/data/             ขอบเขตจังหวัด (geoBoundaries, CC BY 4.0) ใช้ไฮไลต์/แตะเลือกจังหวัด
src/
  main.js                จุดเริ่ม: เรียก init() ของแต่ละโมดูลตามลำดับ
  styles.css             สไตล์ทั้งหมด
  data.js                สายรถไฟ/สถานี ภารกิจ แท็ก ตัวละคร
  core.js                state กลาง (S, reviews, trips, …) + ตัวช่วยพื้นฐาน
  store/supabase.js      ตัวเชื่อม Supabase (เว็บจริง)
  store/claude.js        ตัวเชื่อม claude.ai artifact (build:artifact)
  ui/sheets.js           แผ่นเลื่อนขึ้นจากล่าง
  rail/network.js        แผนที่รถไฟ + ซูม 2 นิ้ว
  rail/dock.js           ทอยเต๋า เดินตามเส้นทาง ภารกิจ งบ
  station.js             แผ่นข้อมูลสถานี
  reviews/form.js        ฟอร์มรีวิว รูป วิดีโอสั้น
  reviews/data.js        บันทึก/ลบรีวิว ตาที่ทอย
  reviews/wall.js        การ์ดรีวิว
  reviews/shops.js       บอร์ดรีวิว ตัวกรอง รวมร้านชื่อคล้ายกัน
  shop.js                หน้าร้าน ถูกใจ แนะนำร้าน ยืนยันอยู่ที่ร้าน
  passport.js            พาสปอร์ตสถานี
  settings.js            ตั้งค่า
  account.js             บัญชี สิทธิ์แก้/ลบ รูปหน้า
  trip.js                ทริปกับเพื่อน
  area/map.js            แผนที่ร้านรอบสถานี (OSM/MapTiler) + พิกัดสถานี
  area/pin.js            ปักร้านใหม่ (ตรวจ GPS/ระยะ)
  admin.js               แท็บแอดมิน
  auth.js                ล็อกอินก่อนเขียนรีวิว
  clip/story.js          คลิปแบบการ์ตูน + ฉากสรุป
  clip/map.js            คลิปแบบแผนที่ (สไตล์ Strava) + โมเมนต์วิดีโอ
  clip/export.js         อัดเป็น MP4 ทีละเฟรม (WebCodecs) + แชร์
  boot.js                เริ่มแอป เชื่อมข้อมูล
  hub.js                 หน้ารวมเมนู (บัญชี หน้าตัวละคร เลือกโหมด) + เส้นทางหน้า #station / #thai / #tv/<id>
  thai/data.js           77 จังหวัด ยานพาหนะ คำนวณวัน/ค่าใช้จ่าย
  thai/provinces.json    รายชื่อจังหวัด + จุดกลาง (สร้างจาก geoBoundaries)
  thai/map.js            แผนที่ประเทศไทย + หมุดจำนวนทริป สุ่มจังหวัด
  thai/feed.js           ฟีดทริปของจังหวัด ทริปของฉัน หน้าอ่านทริป
  thai/editor.js         ฟอร์มบันทึกทริป (ที่เที่ยวละ 4 รูป ค่าใช้จ่าย ร่าง)
  thai/clip.js           คลิปทริป: ยานพาหนะวิ่งบนแผนที่ → ทีละที่ → สรุปค่าใช้จ่าย
  thai/exif.js           อ่านวันที่ถ่าย/พิกัดจากรูป JPEG
  thai/geo.js            ค้นหาสถานที่ / หาชื่อจากพิกัด (MapTiler Geocoding)
  thai/mod.js            รายงานทริป + รายการให้แอดมินซ่อน
  thai/mission.js        ภารกิจจากเต๋า (สุ่ม 3 ข้อ/จังหวัด, เช็กอัตโนมัติจากทริป)
  thai/misui.js          หน้าภารกิจหลังทอยเต๋า + แถบภารกิจที่รับไว้
  thai/passport.js       พาสปอร์ตประเทศไทย (แผนที่ระบายสีจังหวัดที่ไปแล้ว)
supabase/setup.sql       ตาราง, RLS, Storage, ทริกเกอร์ (รันซ้ำได้)
supabase/functions/      Edge Function ตรวจรีวิว
tests/                   เทสต์ Playwright + Supabase จำลอง
```

### กติกาของโค้ด

- แต่ละโมดูล `export` ฟังก์ชัน/ค่าที่ใช้ร่วมกัน และมี `init()` สำหรับผูกปุ่ม/เริ่มทำงาน — `main.js` เรียกตามลำดับ
- ค่าที่หลายโมดูลต้องเปลี่ยน (เช่น `reviews`, `trips`) แก้ผ่าน setter เช่น `set_reviews(list)` (ES modules ห้ามเขียนทับตัวแปรที่ import มา)
- ใช้ Supabase ผ่าน `Store` จาก `@store` เท่านั้น (สลับเป็นเวอร์ชัน artifact ได้ตอน build)

## เทสต์

`npm test` จะ build โหมด test (ชี้ Supabase จำลองใน `tests/fixtures/mock-supabase.js`) แล้วรันเทสต์ทุกไฟล์ใน `tests/e2e/`
ครอบคลุม: ทอยเต๋า · เขียน/แก้/ลบรีวิว (รูป + วิดีโอ) · สิทธิ์ผู้ใช้ · บอร์ด ตัวกรอง โหลดเพิ่ม · รวมร้าน · ถูกใจ · ทริป · แผนที่ร้าน + ปักร้าน · แอดมิน · อัดคลิปทั้ง 2 แบบ
GitHub Actions รันเทสต์ให้อัตโนมัติทุกครั้งที่ push (`.github/workflows/test.yml`)

รันกับเว็บที่เปิดอยู่แล้ว: `BASE_URL=http://localhost:8080 npx playwright test`

## ฐานข้อมูล

รัน `supabase/setup.sql` ทั้งไฟล์ใน Supabase SQL Editor (รันซ้ำได้ ไม่ลบข้อมูล) รายละเอียดตาราง การตั้งค่า Google login และประวัติแต่ละเวอร์ชันอยู่ใน `SCHEMA.md`
