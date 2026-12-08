# ทอยเต๋า ตะลุยกินรอบสถานี · เวอร์ชัน Vercel + Supabase

เกมเดียวกับใน claude.ai artifact ต่างกันแค่ "ตัวเชื่อมข้อมูล" (Store):

| | claude.ai artifact | Vercel + Supabase |
|---|---|---|
| ล็อกอิน | บัญชี claude.ai ของผู้ชม | **Google** (Supabase Auth) |
| รีวิว | db ของ artifact | ตาราง `reviews` (ทุกคนอ่านได้ แก้ได้เฉพาะเจ้าของ) |
| การทอย | db ของ artifact | ตาราง `trips` (เห็นเฉพาะของตัวเอง) |
| รูปรีวิว | assets ของ artifact | Storage bucket `review-photos` |
| ชื่อผู้รีวิว | ปิดบังในหน้าเว็บ | ปิดบังตั้งแต่ฐานข้อมูล (view `reviewer_names`) ชื่อจริงไม่ออกจาก DB |
| บันทึกคลิป | ปุ่มบันทึกของ claude.ai | ดาวน์โหลดไฟล์ตรง |

## เริ่มต้นแบบ Vercel + Supabase (เชื่อมกันใน Vercel แนะนำ)
ไม่ต้องแก้ URL/key ในโค้ดเอง: `vercel.json` สั่งให้ Vercel รัน `scripts/inject-env.mjs` ตอน deploy ซึ่งดึงค่า `SUPABASE_URL` และ `SUPABASE_ANON_KEY` (หรือ `NEXT_PUBLIC_*` / `SUPABASE_PUBLISHABLE_KEY`) ที่ Vercel ใส่ให้ ไปใส่ใน `dist/index.html`

1. **GitHub**: สร้าง repo ใหม่ → "uploading an existing file" → ลากทุกอย่างในโฟลเดอร์นี้ขึ้นไป (`vercel.json` ต้องอยู่ชั้นนอกสุด) → Commit
2. **Vercel**: Sign up with GitHub → Add New → Project → Import repo → Framework: Other → Deploy (ครั้งแรกจะเป็นโหมดทดลอง ยังไม่มี Supabase)
3. **เชื่อม Supabase ใน Vercel**: เปิดโปรเจกต์ → แท็บ **Storage** → Create Database → **Supabase** → ตั้งชื่อ, Region Singapore → Create → Connect กับโปรเจกต์นี้ (เลือก Production, Preview, Development)
   - Vercel จะใส่ Environment Variables ให้เอง (ดูได้ที่ Settings → Environment Variables)
   - ถ้าใช้โปรเจกต์ Supabase ที่สร้างไว้แล้ว: Settings → Environment Variables → เพิ่ม `SUPABASE_URL` และ `SUPABASE_ANON_KEY` เอง
4. **Redeploy**: แท็บ Deployments → ⋯ → Redeploy (ให้ build ดึงค่าใหม่) ใน Build Logs จะเห็น `[inject-env] SUPABASE_URL = https://…`
5. **รัน SQL**: Storage → Supabase → **Open in Supabase** → SQL Editor → วาง `supabase/setup.sql` → Run
6. **Google login**: ทำตาม "ตั้งค่า Google" ใน `SCHEMA.md` (Google Cloud OAuth client + Supabase → Authentication → Providers → Google + URL Configuration ใส่โดเมน Vercel)
7. เปิดเว็บ → ตั้งค่า → เข้าสู่ระบบด้วย Google → แล้วรัน SQL ตั้งตัวเองเป็นแอดมิน

## ไฟล์
- `vercel.json` + `scripts/inject-env.mjs` — Vercel ใส่ค่า Supabase จาก Environment Variables ให้ตอน deploy
- `dist/index.html` + `dist/brand/` — ไฟล์ที่ deploy (หน้าเดียว ไม่ต้อง build; โลโก้เต๋าทอยสำหรับฉากปิดคลิป)
- `supabase/setup.sql` — ตาราง, RLS, view ชื่อปิดบัง, ยศแอดมิน, รายงาน, Storage, Realtime (รันซ้ำได้)
- `supabase/functions/moderate-review/index.ts` — Edge Function ตรวจรีวิวด้วย Claude แล้วส่งรายงานให้แอดมิน
- `app.tpl.html` + `src/` — ซอร์สชุดเดียวกับ artifact
  - `src/store-claude.js` ตัวเชื่อม claude.ai, `src/store-supabase.js` ตัวเชื่อม Supabase, `src/data.js` รายชื่อสถานี
- `build_supabase.py` — สร้าง `dist/index.html` ใหม่จาก `app.tpl.html` (สลับบล็อก `/*STORE-START*/…/*STORE-END*/` เป็นเวอร์ชัน Supabase)

## ขั้นตอน
1. **สร้างโปรเจกต์ Supabase** (แนะนำ region Singapore)
2. **SQL Editor** → วางทั้งไฟล์ `supabase/setup.sql` → Run
   - Supabase Advisor อาจเตือน `security_definer_view` ที่ `reviewer_names` ซึ่งตั้งใจไว้: view นี้ให้คนทั่วไปเห็นแค่ชื่อที่ปิดบังแล้ว ส่วนตาราง `profiles` ที่มีชื่อจริงปิดด้วย RLS
3. **เปิด Google login**
   - Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application)
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   - Supabase → Authentication → Sign In / Providers → Google → ใส่ Client ID + Client Secret → Enable
   - Supabase → Authentication → URL Configuration
     - Site URL: `https://<ชื่อโปรเจกต์>.vercel.app`
     - Redirect URLs: เพิ่ม `https://<ชื่อโปรเจกต์>.vercel.app/**` และ `http://localhost:3000/**` (ไว้ทดสอบ)
4. **ใส่ค่า Supabase** (Project Settings → API: Project URL + anon public key) เลือกทางใดทางหนึ่ง:
   - `python3 build_supabase.py https://xxxx.supabase.co eyJhbGciOi...` หรือ
   - แก้ 2 บรรทัดบนสุดของบล็อก Store ใน `dist/index.html` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`)
   - anon key ใส่ในหน้าเว็บได้ ความปลอดภัยมาจาก RLS ใน setup.sql
5. **Deploy**
   - GitHub + Vercel: push โฟลเดอร์นี้ → Vercel → New Project → Framework: Other, Output Directory: `dist` → Deploy
   - หรือ CLI: `cd dist && npx vercel --prod`
   - ทดสอบในเครื่อง: `cd dist && npx serve -l 3000`
6. เปิดเว็บ → ตั้งค่า → บัญชี → **เข้าสู่ระบบด้วย Google** → ทอยเต๋า → เขียนรีวิว

## โครงสร้างข้อมูล (สอดคล้องกับ artifact)
แอปใช้ชื่อฟิลด์เดียวกันทั้ง 2 เวอร์ชัน ตัวเชื่อม Supabase แปลงเป็นคอลัมน์ให้:

| ในแอป | reviews | | ในแอป | trips |
|---|---|---|---|---|
| `id` | `id` (text) | | `id` | `id` |
| `by` | `user_id` (uuid, ใส่ให้อัตโนมัติ) | | `by` | `user_id` |
| `line`, `code`, `st`, `stEn` | `line_id`, `station_code`, `station_name`, `station_en` | | `line`, `code`, `st` | `line_id`, `station_code`, `station_name` |
| `shop`, `menu`, `note` | เหมือนกัน | | `roll`, `from` | `roll`, `from_name` |
| `price`, `pm`, `ppl` | `price`, `price_mode` ('pp'/'total'), `people` | | `vals`, `path` | `vals int[]`, `path int[]` |
| `exit`, `walk` | `exit_label`, `walk_min` | | `mission`, `budget` | เหมือนกัน |
| `stars`, `tags`, `photos` | เหมือนกัน (`tags`/`photos` เป็น text[]) | | `ts` | `created_at` |
| `r` (มุมเอียง), `ts` | `tilt`, `created_at` | | | |

## อัปเดต v2.5: แอดมิน + AI ตรวจรีวิว
- ยศแอดมิน: คอลัมน์ `profiles.role` ('user'|'admin') ผู้ใช้แก้ยศตัวเองไม่ได้ ตั้งแอดมินด้วย SQL:
  `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@gmail.com');`
  (ให้คนนั้นล็อกอินด้วย Google ครั้งแรกก่อน) แอดมินลบรีวิวของใครก็ได้ และเห็นเมนู ตั้งค่า > แอดมิน > รีวิวที่ถูกรายงาน
- ตาราง `reports`: ผู้ใช้กด "รายงาน" ได้ (source 'user'), ระบบในหน้าเว็บส่งได้ (source 'rule'), Edge Function ส่งได้ (source 'ai') อ่าน/ลบได้เฉพาะแอดมิน
- AI ตรวจรีวิว: Edge Function `supabase/functions/moderate-review` เรียก Claude (`claude-haiku-5-5` เปลี่ยนได้ด้วย secret `MODERATION_MODEL`)
  1. ติดตั้ง Supabase CLI แล้ว `supabase login` และ `supabase link --project-ref <ref>`
  2. `supabase secrets set ANTHROPIC_API_KEY=sk-ant-...` (คีย์จาก console.anthropic.com)
  3. `supabase functions deploy moderate-review`
  - ถ้ายังไม่ deploy หรือไม่มีคีย์ หน้าเว็บจะใช้กฎตรวจแบบง่าย (คำหยาบ, ลิงก์/ไลน์, เบอร์โทร, พิมพ์มั่ว) แล้วส่งรายงานเอง
  - รีวิวยังโพสต์ขึ้นบอร์ดตามปกติ การตรวจแค่ส่งรายงานให้แอดมินตัดสิน
- ลบตาออกจากรายการคลิปได้ (ลบ trip) รีวิวยังอยู่; รีเซ็ตวันนี้เก็บรีวิวไว้เป็นค่าเริ่มต้น (มีช่องติ๊กลบรีวิวทดสอบ)

## อัปเดต v2.3
- การปักหมุด (วาร์ปตัวละครไปสถานี) บันทึกเป็น trip `kind = 'pin'`, `roll = 0` ใช้ทำคลิปได้ (อนิเมชันหมุดตก + วาร์ป)
- ถ้าเคยรัน setup.sql เวอร์ชันก่อน ให้รันไฟล์ใหม่ซ้ำอีกครั้ง (มีคำสั่งอัปเกรดคอลัมน์ `kind` และเงื่อนไข `roll` ให้แล้ว)
- ปุ่ม "รีเซ็ตข้อมูลวันนี้" ลบเฉพาะ trip/รีวิวของตัวเองที่สร้างวันนี้ (ใช้ `deleteTrip`, `deleteReview`)

## พฤติกรรมที่ต่างจาก artifact
- ยังไม่ล็อกอิน: ดูบอร์ดรีวิวและทอยเต๋าได้ (การทอยเก็บในเครื่อง) แต่โพสต์รีวิว/อัปรูปไม่ได้ จะขึ้นว่า "ต้องเข้าสู่ระบบก่อนโพสต์"
- ล็อกอินแล้ว: การทอยใหม่บันทึกขึ้น Supabase และเปิดจากเครื่องอื่นได้
- งบต่อคนและเงื่อนไขทำคลิปนับเฉพาะรีวิว/การทอยของตัวเอง
- รูปหน้าตัวละคร การตั้งค่า และงบของวันยังเก็บใน localStorage ของเครื่อง
- ถ้าไม่ได้ใส่ค่า Supabase หน้าเว็บจะเป็นโหมดทดลอง (บันทึกในเครื่องอย่างเดียว)

## เวลาแก้เกม
แก้ที่ `app.tpl.html` (ใช้ร่วมกับ artifact) แล้วรัน `python3 build_supabase.py <url> <key>` เพื่อสร้าง `dist/index.html` ใหม่

## ทดสอบแล้ว
- `setup.sql` กับ Postgres 16 (จำลอง schema auth/storage ของ Supabase): รันซ้ำได้, เจ้าของ insert/upsert ได้, คนอื่นแก้/ลบรีวิวคนอื่นไม่ได้, ปลอม `user_id` ไม่ได้, anon อ่านรีวิว/ชื่อปิดบังได้แต่อ่าน `profiles` ไม่ได้และเขียนไม่ได้, อัปรูปได้เฉพาะโฟลเดอร์ของตัวเอง, `reviews` อยู่ใน publication realtime
- ชื่อปิดบัง: สมชาย→สม\*\*\*, Jennifer→Je\*\*\*, เกียรติศักดิ์→เกี\*\*\*, ชื่อสั้นอย่าง นุ่น→นุ่\*\*\*
- หน้าเว็บกับ Supabase จำลอง: ล็อกอิน, ทอยเต๋าแล้วบันทึก trip, เขียนรีวิวพร้อมอัปรูป, แสดงชื่อปิดบัง, ปุ่มแก้ไขขึ้นเฉพาะรีวิวของตัวเอง
- **ยังไม่ได้ทดสอบกับ Supabase และ Google OAuth ของจริง**

## ข้อจำกัด
- โปรเจกต์ Supabase แบบ Free จะถูกพักถ้าไม่มีคนใช้ประมาณ 1 สัปดาห์
- รีวิว/การทอยที่อยู่ใน artifact ไม่ย้ายมาอัตโนมัติ (ผู้เขียนเป็นคนละระบบ) ถ้าต้องการย้าย ใช้ปุ่ม "คัดลอกข้อมูลสำรอง (JSON)" แล้วนำเข้าเอง
- การนับ "วันนี้" อิงวันที่ในเครื่องผู้เล่น
