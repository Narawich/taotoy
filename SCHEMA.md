# เต๋าทอย · Supabase schema (ล็อกอินด้วย Google)

ไฟล์ที่ใช้:
- `supabase/setup.sql` สร้างทุกอย่างในหน้านี้ (รันใน SQL Editor ได้ทั้งไฟล์ และรันซ้ำได้)
- `supabase/functions/moderate-review/index.ts` Edge Function ตรวจรีวิวด้วย Claude
- `dist/index.html` หน้าเว็บที่ deploy ขึ้น Vercel

## ภาพรวม

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "trigger สร้างให้ตอนล็อกอิน Google ครั้งแรก"
  AUTH_USERS ||--o{ TRIPS : "user_id"
  AUTH_USERS ||--o{ REVIEWS : "user_id"
  REVIEWS ||--o{ REPORTS : "review_id (ลบรีวิว = ลบรายงาน)"
  AUTH_USERS |o--o{ REPORTS : "reporter_id (null = AI)"
  PROFILES ||--|| REVIEWER_NAMES : "view ชื่อปิดบัง"
```

## ล็อกอินด้วย Google ทำงานอย่างไร
1. ผู้ใช้กด "เข้าสู่ระบบด้วย Google" → `supabase.auth.signInWithOAuth({ provider: 'google' })` (PKCE)
2. Google ส่งกลับมาที่ `https://<project-ref>.supabase.co/auth/v1/callback` → Supabase สร้างแถวใน `auth.users` (ชื่อจาก Google อยู่ใน `raw_user_meta_data.full_name`)
3. trigger `on_auth_user_created` สร้างแถวใน `public.profiles` พร้อม `display_name`
4. Supabase redirect กลับหน้าเว็บบน Vercel แล้วหน้าเว็บอ่าน session ได้เอง
5. ทุกคำสั่งจากหน้าเว็บแนบ JWT ของผู้ใช้ไปด้วย ฐานข้อมูลใช้ `auth.uid()` ใน RLS เพื่อเช็กว่าเป็นใคร

ไม่ต้องเขียน SQL สำหรับ Google เอง ส่วนที่ต้องตั้งเองอยู่ในหน้า Dashboard (ดูท้ายไฟล์)

## ตาราง

### `public.profiles` — ข้อมูลผู้ใช้ (ชื่อจริงไม่ออกไปนอกฐานข้อมูล)
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | uuid PK | = `auth.users.id` ลบผู้ใช้แล้วลบตาม |
| `display_name` | text | ชื่อจาก Google (`full_name` หรือ `name`) |
| `role` | text | `'user'` (ค่าเริ่มต้น) หรือ `'admin'` |
| `created_at` | timestamptz | |

RLS: อ่านได้เฉพาะแถวของตัวเอง; **ไม่มีสิทธิ์แก้ไขจากหน้าเว็บ** (กันผู้ใช้ตั้งตัวเองเป็นแอดมิน)

### `public.reviewer_names` (view) — ชื่อที่คนอื่นเห็น
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | uuid | ผู้ใช้ |
| `masked_name` | text | `mask_name(display_name)` เช่น สมชาย → `สม***`, นุ่น → `นุ่***` |

anon และ authenticated อ่านได้ (เป็น security definer โดยตั้งใจ จึงอ่านผ่าน RLS ของ `profiles` ได้ แต่ส่งออกไปแค่ชื่อที่ปิดบังแล้ว)

### `public.trips` — การทอยเต๋า / ปักหมุด (เห็นเฉพาะของตัวเอง)
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | text PK | สร้างจากหน้าเว็บ (`t…`) |
| `user_id` | uuid | ค่าเริ่มต้น `auth.uid()` |
| `line_id` | text | `suk`, `sil`, `gold`, `blue`, `purple`, `yellow`, `pink`, `arl`, `rn`, `rw` |
| `station_code` / `station_name` | text | เช่น `E4` / `อโศก` |
| `kind` | text | `'roll'` หรือ `'pin'` (ปักหมุด) |
| `roll` | int 0–18 | แต้มรวม (0 = ปักหมุด) |
| `from_name` | text | สถานีต้นทาง |
| `vals` | int[] ≤3 | หน้าลูกเต๋าแต่ละลูก |
| `path` | int[] ≤40 | index สถานีที่เดินผ่าน (ใช้เล่นซ้ำในคลิป) |
| `mission` / `budget` | text / int | ภารกิจและงบต่อคนของวันนั้น |
| `created_at` | timestamptz | |

RLS: select / insert / update / delete เฉพาะ `user_id = auth.uid()`

### `public.reviews` — รีวิว (ทุกคนอ่านได้)
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | text PK | สร้างจากหน้าเว็บ (`r…`) |
| `user_id` | uuid | ค่าเริ่มต้น `auth.uid()` ล็อกไว้ แก้ไม่ได้ |
| `line_id`, `station_code`, `station_name`, `station_en` | text | |
| `shop` | text 1–80 | ชื่อร้าน (บังคับ) |
| `menu` | text ≤500 | บรรทัดละเมนู |
| `price` | numeric | |
| `price_mode` | text | `'pp'` เฉลี่ยต่อคน / `'total'` รวมทั้งบิล |
| `people` | int | ใช้เมื่อ `price_mode = 'total'` |
| `exit_label`, `walk_min` | text, int | ทางออก, เดินกี่นาที |
| `stars` | int 0–5 | |
| `tags`, `photos` | text[] | photos ≤4 (URL จาก Storage) |
| `note` | text ≤600 | |
| `mission`, `tilt` | text, real | |
| `created_at`, `updated_at` | timestamptz | trigger ล็อก `created_at` และอัปเดต `updated_at` |

RLS: select ทุกคน (รวมคนไม่ล็อกอิน); insert / update เฉพาะของตัวเอง; delete ของตัวเอง **หรือแอดมิน**
Realtime: อยู่ใน publication `supabase_realtime` บอร์ดอัปเดตสด

### `public.reports` — รายงานรีวิวให้แอดมินตรวจ
| คอลัมน์ | ชนิด | หมายเหตุ |
|---|---|---|
| `id` | text PK | `auto-<reviewId>` (อัตโนมัติ) หรือ `u-<reviewId>-<uid>` (ผู้ใช้กด) |
| `review_id` | text | FK → reviews, ลบรีวิวแล้วลบตาม |
| `reporter_id` | uuid | null = Edge Function (AI) |
| `category` | text | `spam`, `nonsense`, `toxic`, `negative`, `personal`, `user`, `other` |
| `reason` | text ≤200 | |
| `source` | text | `user`, `rule` (กฎในหน้าเว็บ), `ai` (Edge Function เท่านั้น) |
| `created_at` | timestamptz | |

RLS: insert ได้เฉพาะ `reporter_id = auth.uid()` และ source `user`/`rule`; select / delete เฉพาะแอดมิน

## ฟังก์ชันและ trigger
| ชื่อ | หน้าที่ |
|---|---|
| `handle_new_user()` + trigger `on_auth_user_created` | ผู้ใช้ Google ใหม่ → สร้าง `profiles` |
| `mask_name(text)` | ปิดชื่อ: 2 ตัวอักษรแรกของชื่อแรก + `***` (นับสระ/วรรณยุกต์ไทยติดตัวอักษร) |
| `is_admin()` | ผู้ใช้ปัจจุบันเป็นแอดมินไหม (ใช้ใน RLS) |
| `touch_updated_at()` + trigger `reviews_touch` | ตอนแก้รีวิว: ล็อก `user_id`, `created_at` และตั้ง `updated_at` |

## Storage
- bucket `review-photos` (public read, ≤3 MB, jpeg/png/webp)
- อัปโหลดได้เฉพาะในโฟลเดอร์ `<auth.uid()>/…` ลบได้เฉพาะของตัวเอง

## Edge Function `moderate-review`
- หน้าเว็บเรียกหลังบันทึกรีวิว: `supabase.functions.invoke('moderate-review', { body: { review_id } })`
- เช็ก JWT ว่าเป็นเจ้าของรีวิว → เรียก Claude API (`claude-haiku-5-5`) → ถ้าเข้าข่ายไม่เหมาะสม upsert `reports` (source `ai`) ด้วย service role
- secrets: `ANTHROPIC_API_KEY` (จำเป็นสำหรับ AI), `MODERATION_MODEL` (ไม่บังคับ); `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` มีให้อัตโนมัติ
- ไม่มีคีย์ = ใช้กฎตรวจแบบง่ายแทน

## ตั้งค่าที่ต้องทำเองใน Dashboard (ระบบ Google)
1. **Google Cloud Console** → APIs & Services
   - OAuth consent screen: ตั้งชื่อแอป "เต๋าทอย", อีเมลติดต่อ, เพิ่มโดเมน Vercel ใน Authorized domains, กด Publish app
   - Credentials → Create OAuth client ID → Web application
     - Authorized JavaScript origins: `https://<ชื่อโปรเจกต์>.vercel.app`
     - Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`
2. **Supabase** → Authentication → Sign In / Providers → Google → ใส่ Client ID + Client Secret → Enable
3. **Supabase** → Authentication → URL Configuration
   - Site URL: `https://<ชื่อโปรเจกต์>.vercel.app`
   - Redirect URLs: `https://<ชื่อโปรเจกต์>.vercel.app/**`, `http://localhost:3000/**`
4. **Supabase** → SQL Editor → รัน `supabase/setup.sql`
5. ล็อกอินด้วย Google บนเว็บ 1 ครั้ง แล้วตั้งตัวเองเป็นแอดมิน:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@gmail.com');
   ```
6. ค่า `SUPABASE_URL` + anon key: ถ้าสร้าง Supabase จาก Vercel (Storage → Supabase) Vercel ใส่ Environment Variables ให้เอง แล้ว `scripts/inject-env.mjs` ใส่ลงหน้าเว็บตอน deploy (ถ้าสร้างใน supabase.com เอง ให้เพิ่ม `SUPABASE_URL`, `SUPABASE_ANON_KEY` ใน Vercel → Settings → Environment Variables)
7. **Vercel** → Redeploy หลังเชื่อม Supabase ทุกครั้งที่ค่าเปลี่ยน (Build Logs ต้องเห็น `[inject-env] SUPABASE_URL = …`)
8. (ไม่บังคับ) Edge Function: `supabase link --project-ref <ref>` → `supabase secrets set ANTHROPIC_API_KEY=sk-ant-...` → `supabase functions deploy moderate-review`

## ตัวแปรที่ใช้
| ที่ | ค่า | เปิดเผยได้ไหม |
|---|---|---|
| Vercel Environment Variables → `dist/index.html` | `SUPABASE_URL`, `SUPABASE_ANON_KEY` (หรือ publishable key) | ได้ (ความปลอดภัยมาจาก RLS) |
| Vercel Environment Variables | `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_*` ที่ Vercel สร้างให้ | ห้าม แต่ไม่ถูกใส่ลงหน้าเว็บ (สคริปต์ใช้แค่ URL + anon) |
| Supabase secrets | `ANTHROPIC_API_KEY` | ห้าม ใส่ในหน้าเว็บหรือ Git |
| Supabase (อัตโนมัติ) | `SUPABASE_SERVICE_ROLE_KEY` | ห้าม ใช้เฉพาะใน Edge Function |

## ทริปกับเพื่อน (v2.7)

| ตาราง | คอลัมน์หลัก | ใครเห็น/แก้ได้ |
|---|---|---|
| `trip_groups` | `id` (โค้ด 6 ตัว), `name`, `owner_id` | สมาชิกในทริปอ่านได้ · หัวหน้าแก้ชื่อ/ลบได้ |
| `trip_members` | `group_id`, `user_id`, `nick`, `face` (รูปหน้า data:image/jpeg ≤ 60KB), `ch` | สมาชิกอ่านได้ · แก้ได้แค่ชื่อเล่น/หน้า/สีเสื้อของตัวเอง · ออกเองหรือหัวหน้าเอาออก |
| `trips.group_id` | ตาที่ทอยในทริป | สมาชิกในทริปเห็น · ใส่ `group_id` ได้เฉพาะหัวหน้า |

- สร้าง/เข้าร่วมทริปผ่านฟังก์ชัน `create_trip_group(...)` และ `join_trip_group(code, ...)` เท่านั้น (ต้องรู้โค้ด จำกัด 12 คนต่อทริป)
- รีวิวไม่ต้องเปลี่ยน: คลิปทริปรวมรีวิวของสมาชิกทุกคนที่สถานีนั้น วันเดียวกัน หลังเวลาที่หัวหน้าทอย
- ลิงก์ชวน: `https://taotoy.vercel.app/?trip=โค้ด`

## แผนที่ร้านรอบสถานี (v2.8)

- รายชื่อร้านมาจาก OpenStreetMap (Overpass API) โหลดจากเบราว์เซอร์ผู้เล่นโดยตรง ไม่ต้องมีคีย์ · พิกัดสถานีหาอัตโนมัติจากชื่อสถานีแล้วจำไว้ในเครื่อง
- `reviews.place_id` (`osm:n123` / `u:xxxx`), `place_lat`, `place_lng` ผูกรีวิวกับร้านในแผนที่ (ไม่บังคับ)

| ตาราง `places` (ร้านที่ผู้เล่นปักเอง) | |
|---|---|
| คอลัมน์ | `id` (`u:...`), `name`, `lat`, `lng`, `line_id`, `station_code`, `photo`, `status` (pending/approved/rejected), `created_by`, `reviewed_at` |
| ใครเห็น | ร้านอนุมัติแล้ว: ทุกคน · รอตรวจ: คนปัก + เพื่อนร่วมทริป + แอดมิน |
| กันปักแกล้ง | ทริกเกอร์บังคับสถานะ pending (แอดมินปัก = approved ทันที), วันละ 3 ร้านต่อคน, เปลี่ยนสถานะได้เฉพาะแอดมิน · ฝั่งแอป: ต้องเปิด GPS อยู่ไม่เกิน 1 กม. จากสถานี, ลากหมุดได้ไม่เกิน 150 ม. จากตัว, ต้องมีรูปหน้าร้าน, เช็กร้านซ้ำในรัศมี 30 ม. |

## v2.9 — คลิปแบบแผนที่ (เลือกแบบคลิปได้)
- หน้าทำคลิปมีตัวเลือก "แบบการ์ตูน" (เดิม) / "แบบแผนที่" (ใหม่) จำค่าที่เลือกไว้ในเครื่อง (`S.clipSty`)
- แบบแผนที่ใช้พิกัดสถานีจาก `station_geo` และพิกัดร้านจาก `reviews.place_lat/place_lng` (รีวิวที่ไม่มีพิกัดร้านจะโชว์การ์ดที่สถานี)
- ภาพแผนที่ (ทั้งในคลิปและหน้าแผนที่ร้านตั้งแต่ 2.23): OpenStreetMap เป็นค่าเริ่มต้น หรือตั้ง env `MAPTILER_KEY` ใน Vercel เพื่อใช้ MapTiler (CARTO ต้องมี API key แล้ว จึงเลิกใช้ตั้งแต่ 2.21) โหลดไม่ได้จะสลับกลับเป็นแบบการ์ตูนให้อัตโนมัติ
- เตรียมไว้สำหรับ VIP: `CLIP_STYLES` ตั้ง `vip:true` แล้วเช็ค `ME.vip` (ยังไม่มีคอลัมน์ ต้องเพิ่มเมื่อเปิดระบบ VIP)

## v2.25 — วิดีโอสั้นในรีวิว + โมเมนต์ในคลิปแบบแผนที่
- `reviews.video text` (URL) + Storage bucket `review-videos` (public, ≤ 8 MB, mp4/quicktime, อัปโหลดได้เฉพาะโฟลเดอร์ของตัวเอง) — **ต้องรัน setup.sql ใหม่**
- ฟอร์มรีวิว: แนบ/อัดวิดีโอได้ 1 อัน ยาวกว่า 6 วิจะให้เลือกช่วง แอปย่อเหลือด้านยาว 960px ~2 Mbps (≈1.5 MB) ก่อนอัปโหลด เครื่องที่ย่อไม่ได้ อัปไฟล์เดิมได้ถ้า ≤ 8 MB
- คลิปแบบแผนที่: เดินถึงร้าน → วงกลมขยายจากหมุดเข้าวิดีโอ (สูงสุด 4.5 วิ, 3 ร้านแรกต่อสถานี) → กลับมาการ์ด · ไม่มีวิดีโอแต่มีรูป = รูปซูมช้า 2.6 วิ · เสียงจากวิดีโอใส่ลงคลิปถ้าเครื่องรองรับ AAC
- วิดีโอยังไม่โชว์บนบอร์ดรีวิว (ใช้ในคลิปเท่านั้น)

## v3.0 — จัดระเบียบโค้ด (ไม่มีการเปลี่ยนฐานข้อมูล)
- ย้ายจาก `app.tpl.html` + `build_supabase.py` ไฟล์เดียว เป็นโปรเจกต์ Vite แยกโมดูลตามฟีเจอร์ (`src/`) ดูโครงสร้างใน README
- Vercel build ด้วย `npm run build` (ไม่ต้อง commit `dist/` แล้ว) ค่า Supabase / MapTiler / SITE_URL ใส่ตอน build ผ่าน `vite.config.js` แทน `scripts/inject-env.mjs`
- เพิ่มเทสต์อัตโนมัติ (`tests/`, Playwright) + GitHub Actions + ESLint + Prettier
- หน้าตาและการทำงานเหมือน v2.25 ทุกอย่าง (ตรวจด้วยเทสต์ชุดเดียวกันกับเวอร์ชันเก่า และเทียบภาพหน้าจอแบบพิกเซลต่อพิกเซล)

## v3.1 — ภารกิจ 70 ข้อ + รูปหน้าแบบพื้นใส
- เพิ่มภารกิจอีก 54 ข้อ (รวม 70) ใน `src/data.js` → `MISSIONS`
- รูปหน้า: ปุ่ม "ถ่ายรูปหน้า" (กล้อง) กับ "เลือกรูปในเครื่อง" (คลังรูป) แยกกัน
- รูปที่พื้นหลังโปร่งใส (PNG สติกเกอร์/เวกเตอร์) แปะแทนหัวแบบไม่มีกรอบวงกลม เก็บเป็น PNG (ย่อให้ไม่เกิน 58,000 ตัวอักษร)
- `trip_members.face` รับ PNG ได้ — **ต้องรัน setup.sql ใหม่** (ไม่งั้นเข้าทริปด้วยรูปพื้นใสจะไม่ผ่าน)
- แท็บคลิป: ป้ายเลขอัปเดตเมื่อกลับมาเปิดแอปหลังเที่ยงคืน · ตัดช่องว่าง/เครื่องหมายคำพูดหน้า-หลังค่าคีย์ใน Vercel อัตโนมัติ

## v3.2 — เขียนรีวิวแบบเลือกร้าน (ไม่มีการเปลี่ยนฐานข้อมูล)
- ปุ่ม "เขียนรีวิว" (หลังทอย / แผ่นสถานี) เปิดแผนที่ร้านในโหมดเลือกร้าน: ครึ่งล่างเป็นรายชื่อร้านเรียงใกล้ไปไกล ค้นหาได้ ร้านที่มีรีวิวโชว์ ★ แตะร้าน = เข้าฟอร์มพร้อมชื่อ/พิกัด
- ไม่เจอร้าน → "ปักร้านเพิ่มตรงที่ฉันอยู่" (รูปไม่บังคับแล้ว) → รีวิวต่อได้ทันที · ปุ่มสำรอง "พิมพ์ชื่อร้านเอง" สำหรับตอนแผนที่โหลดไม่ได้
- `api/places.js` (Vercel Function): ดึงร้านจาก Overpass แล้วให้ CDN ของ Vercel แคช 14 วัน แอปเรียกตัวนี้ก่อน ถ้าไม่ได้ค่อยถาม Overpass ตรง
- หน้าร้านที่ยังไม่มีพิกัด กด "รีวิวร้านนี้" ยังเข้าฟอร์มพร้อมชื่อร้านเหมือนเดิม

## v3.3 — แก้รายชื่อร้านขึ้น 0 ทั้งที่แผนที่มีร้าน
- Overpass ตอนไม่ว่างจะตอบ 200 แต่ข้อมูลว่าง (มี remark ว่า timeout) เดิมเราเข้าใจว่า "ไม่มีร้าน" และจำผลว่างไว้ → ตอนนี้ถือว่าล้มเหลวแล้วลองเซิร์ฟเวอร์ถัดไป (เพิ่ม overpass.private.coffee)
- `api/places` ไม่แคชผลว่างนาน (1 ชม.) · แอปไม่จำผลว่างในเครื่อง · ได้ผลว่างจาก api จะถาม Overpass ตรงอีกรอบ
- เปลี่ยนชื่อแคช (`v=2`, `bkkrail.osm2`) ให้ผลว่างที่ค้างจากรอบก่อนหายไปเอง

## v3.4 — รายชื่อร้านจากข้อมูลแผนที่ MapTiler
- สาเหตุที่ร้านขึ้น 0: เซิร์ฟเวอร์ Overpass สาธารณะ (overpass-api.de) ตอนนี้ตอบ 406 Not Acceptable กับคำขอจำนวนมาก (มีข้อจำกัดใหม่)
- ตอนนี้ดึงร้านจาก vector tiles ของ MapTiler (`src/area/pois.js`, ชั้น `poi` แบบ OpenMapTiles) ซึ่งเป็นข้อมูล OSM ชุดเดียวกับที่เห็นบนแผนที่ ใช้ 1-4 ไทล์ต่อการเปิดสถานี · Overpass เหลือเป็นทางสำรอง
- รหัสร้านใหม่ `mt:<ตัวเลข>` — **รัน setup.sql ใหม่** (ถ้ายังไม่รัน รีวิวยังบันทึกได้ แต่ไม่ผูกรหัสร้าน)

## v3.5 — การ์ดรีวิวในคลิปแบบแผนที่ (แบบ C)
- ชื่อร้าน → ประเภท/ระยะ → ดาว + "✓ ไปจริง" เรียงตามความสูงจริง (ชื่อยาว 2 บรรทัดไม่ทับกันแล้ว) การ์ดสูงตามเนื้อหา
- ชิปเมนูที่สั่ง (จากช่องเมนู) + แท็ก, คำรีวิว, แถวล่างเป็นข้อมูลร้าน: ราคาต่อคน · คะแนนเฉลี่ยของร้าน (ทุกรีวิวในแอป) · ยอดถูกใจร้าน
- เอา "รีวิวโดย" และ "ที่ทอยมา/ปักหมุดมา" ออกจากการ์ด

## v3.5.1 — คลิปแผนที่ซูมพอดีระยะเดิน
- ช่วง "เดินไปร้าน" ซูมให้เห็นทั้งจุดเริ่มและร้านในจอ (ซูมต่ำสุด 12.5 แทน 16.6) ร้านไกลไม่ทำให้เส้นเดินล้นขอบจอ
- ร้านไกล: พอเดินถึงร้านแล้วกล้องซูมเข้าหาร้าน (ระดับ 17.3) ก่อนขึ้นการ์ด
- เวลาเดินยืดตามระยะ 2.2–3.4 วิ
- ไม่มีการเปลี่ยนฐานข้อมูล

## v3.6 — ร้านเดียวใช้ร่วมหลายสถานี · ชิปเมนู · ป้ายรีวิวย้อนหลัง
ไม่มีการเปลี่ยนฐานข้อมูล (ไม่ต้องรัน SQL)
- **รีวิวยังผูกกับสถานีที่ไปจริง** (station_code ไม่เปลี่ยน) แต่ **ตัวร้านนับรวมข้ามสถานี**:
  รีวิวที่ place_id เดียวกัน หรือพิกัดห่าง ≤ 40 ม. + ชื่อคล้ายกัน = ร้านเดียวกัน (`revsAll` ใน reviews/shops.js)
  ดาวเฉลี่ย/จำนวนรีวิว/รายการรีวิวในหน้าร้าน/การ์ดในคลิป ใช้ข้อมูลรวม · รีวิวจากสถานีอื่นติดว่า "จากสถานีX"
- รายชื่อร้านรอบสถานี 800 → 1200 ม. (MapTiler, /api/places, Overpass) · แคชในเครื่องเปลี่ยนเป็น `bkkrail.osm3`
  ร้านที่ปัก/รีวิวไว้กับสถานีอื่นแต่อยู่ในรัศมีก็แสดงด้วย · ร้านที่ใกล้สถานีอื่นกว่า ขึ้น "ใกล้Xกว่า (ระยะ)"
- หน้าร้าน: "ใกล้สถานี: A 550 ม. · B 1.0 กม." (`nearStations` ใน area/map.js)
- ปักร้านใหม่: กันซ้ำ ใกล้ < 30 ม. หรือ ชื่อคล้ายกันในระยะ 120 ม. (รวมร้านของสถานีอื่น) → ถาม "ใช่ร้านนี้ไหม?"
- เมนู: แยก "ชื่อ คะแนน คำติชม" ต่อบรรทัด (`parseMenu` ใน reviews/menu.js) เช่น `มัทฉะลาเต้ 10/10 อร่อยเว่อๆ`
  คลิป: ชิปเขียว "🍴 มัทฉะลาเต้ · 10/10" + คำติชมไปเป็นคำรีวิวถ้าไม่ได้เขียนรีวิวสั้น · บอร์ด: เมนู + คะแนนชิดขวา + คำติชมบรรทัดล่าง
  สรุป "เมนูที่คนสั่ง" ในหน้าร้านนับจากชื่อเมนูอย่างเดียว
- ป้าย "รีวิวย้อนหลัง" (สีเทา) = รีวิวที่ไม่ได้ยืนยันตำแหน่ง (here=false) สร้างตั้งแต่ 11 ธ.ค. 2026 (`BACK_FROM`)
  รีวิวเก่าก่อนหน้านั้นไม่ติดป้าย · ตอนกดบันทึกรีวิวใหม่ ถ้าเคยอนุญาตตำแหน่งไว้แล้ว แอปเช็กให้เงียบ ๆ (ไม่เด้งถาม):
  อยู่ในระยะ 1.5 กม. จากสถานี หรือ 300 ม. จากร้าน = ✓ ไปจริงอัตโนมัติ
