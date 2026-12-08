-- ทอยเต๋า ตะลุยกินรอบสถานี · Supabase setup
-- รันใน Supabase > SQL Editor ได้ทั้งไฟล์ รันซ้ำได้ (idempotent)

-- ---------- โปรไฟล์ (ชื่อจริงจาก Google เก็บที่นี่ อ่านได้แค่เจ้าของ) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles for select to authenticated using (id = auth.uid());
-- ยศ: 'user' หรือ 'admin' (ตั้งแอดมินด้วย SQL ท้ายไฟล์ ผู้ใช้แก้ยศตัวเองไม่ได้)
alter table public.profiles add column if not exists role text not null default 'user' check (role in ('user','admin'));
drop policy if exists "profiles: update own" on public.profiles;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do update set display_name = excluded.display_name;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- เติมโปรไฟล์ให้ผู้ใช้ที่สมัครไว้ก่อนรันไฟล์นี้
insert into public.profiles (id, display_name)
select id, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name') from auth.users
on conflict (id) do nothing;

-- ---------- ชื่อแบบปิดบัง: 2 ตัวอักษรแรกของชื่อแรก + *** (นับสระบน/ล่าง วรรณยุกต์ไทยติดไปกับตัวอักษร) ----------
create or replace function public.mask_name(n text) returns text
language sql immutable as $$
  with w as (select split_part(btrim(coalesce(n, '')), ' ', 1) as f)
  select case when f = '' then null
    when char_length(regexp_replace(f, '[ัิีึืฺุู็่้๊๋์ํ๎]', '', 'g')) <= 2
      then (regexp_match(f, '^(.[ัิีึืฺุู็่้๊๋์ํ๎]*)'))[1] || '***'
    else (regexp_match(f, '^(.[ัิีึืฺุู็่้๊๋์ํ๎]*.[ัิีึืฺุู็่้๊๋์ํ๎]*)'))[1] || '***' end
  from w
$$;

-- view นี้เปิดให้ทุกคนอ่านได้ แต่มีแค่ชื่อที่ปิดบังแล้ว (ชื่อจริงอยู่ในตาราง profiles ที่ RLS ปิดไว้)
drop view if exists public.reviewer_names;
create view public.reviewer_names as
  select id, public.mask_name(display_name) as masked_name from public.profiles;
grant select on public.reviewer_names to anon, authenticated;

-- ---------- การทอยเต๋า (เห็นเฉพาะของตัวเอง) ----------
create table if not exists public.trips (
  id text primary key check (char_length(id) between 1 and 64),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  station_name text not null check (char_length(station_name) <= 80),
  roll int not null check (roll between 0 and 18),
  kind text not null default 'roll' check (kind in ('roll','pin')),
  from_name text check (char_length(from_name) <= 80),
  vals int[] not null default '{}' check (cardinality(vals) <= 3),
  path int[] not null default '{}' check (cardinality(path) <= 40),
  mission text check (char_length(mission) <= 200),
  budget int check (budget between 0 and 100000),
  created_at timestamptz not null default now()
);
-- อัปเกรดจากเวอร์ชันก่อน: รองรับการปักหมุด (roll = 0, kind = 'pin')
alter table public.trips add column if not exists kind text not null default 'roll';
alter table public.trips drop constraint if exists trips_roll_check;
alter table public.trips add constraint trips_roll_check check (roll between 0 and 18);
alter table public.trips drop constraint if exists trips_kind_check;
alter table public.trips add constraint trips_kind_check check (kind in ('roll','pin'));
create index if not exists trips_user_created on public.trips (user_id, created_at desc);
alter table public.trips enable row level security;
drop policy if exists "trips: read own" on public.trips;
create policy "trips: read own" on public.trips for select to authenticated using (user_id = auth.uid());
drop policy if exists "trips: insert own" on public.trips;
create policy "trips: insert own" on public.trips for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "trips: update own" on public.trips;
create policy "trips: update own" on public.trips for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "trips: delete own" on public.trips;
create policy "trips: delete own" on public.trips for delete to authenticated using (user_id = auth.uid());

-- ---------- รีวิว (ทุกคนอ่านได้ เขียน/แก้/ลบได้เฉพาะของตัวเอง) ----------
create table if not exists public.reviews (
  id text primary key check (char_length(id) between 1 and 64),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  station_name text not null check (char_length(station_name) <= 80),
  station_en text check (char_length(station_en) <= 80),
  shop text not null check (char_length(shop) between 1 and 80),
  menu text check (char_length(menu) <= 500),
  price numeric(10,2) check (price >= 0 and price <= 100000),
  price_mode text not null default 'pp' check (price_mode in ('pp','total')),
  people int check (people between 1 and 50),
  exit_label text check (char_length(exit_label) <= 20),
  walk_min int check (walk_min between 0 and 600),
  stars int not null default 0 check (stars between 0 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  note text check (char_length(note) <= 600),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  mission text check (char_length(mission) <= 200),
  tilt real not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reviews_created on public.reviews (created_at desc);
create index if not exists reviews_station on public.reviews (line_id, station_code);
create index if not exists reviews_user_created on public.reviews (user_id, created_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); new.created_at = old.created_at; new.user_id = old.user_id; return new; end $$;
drop trigger if exists reviews_touch on public.reviews;
create trigger reviews_touch before update on public.reviews for each row execute function public.touch_updated_at();

alter table public.reviews enable row level security;
drop policy if exists "reviews: read all" on public.reviews;
create policy "reviews: read all" on public.reviews for select to anon, authenticated using (true);
drop policy if exists "reviews: insert own" on public.reviews;
create policy "reviews: insert own" on public.reviews for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reviews: update own" on public.reviews;
create policy "reviews: update own" on public.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "reviews: delete own" on public.reviews;
create policy "reviews: delete own" on public.reviews for delete to authenticated using (user_id = auth.uid() or public.is_admin());

grant select on public.reviews to anon;
grant select, insert, update, delete on public.reviews, public.trips to authenticated;
revoke update on public.profiles from authenticated;
grant select on public.profiles to authenticated;

-- ---------- รายงานรีวิว (AI/ระบบ/ผู้ใช้ รายงาน → แอดมินตรวจ) ----------
create table if not exists public.reports (
  id text primary key check (char_length(id) between 1 and 160),
  review_id text not null references public.reviews(id) on delete cascade,
  reporter_id uuid default auth.uid() references auth.users(id) on delete set null,
  category text not null check (category in ('spam','nonsense','toxic','negative','personal','user','other')),
  reason text check (char_length(reason) <= 200),
  source text not null default 'user' check (source in ('user','ai','rule')),
  created_at timestamptz not null default now()
);
create index if not exists reports_created on public.reports (created_at desc);
alter table public.reports enable row level security;
drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and source in ('user','rule'));
drop policy if exists "reports: admin read" on public.reports;
create policy "reports: admin read" on public.reports for select to authenticated using (public.is_admin());
drop policy if exists "reports: admin delete" on public.reports;
create policy "reports: admin delete" on public.reports for delete to authenticated using (public.is_admin());
grant select, insert, delete on public.reports to authenticated;

-- ---------- รูปรีวิว (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "review-photos: upload own folder" on storage.objects;
create policy "review-photos: upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "review-photos: delete own" on storage.objects;
create policy "review-photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'review-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Realtime: บอร์ดรีวิวอัปเดตสด ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reviews') then
    alter publication supabase_realtime add table public.reviews;
  end if;
end $$;

-- ---------- ตั้งแอดมิน (แก้อีเมลแล้วรันบรรทัดนี้แยก หลังจากคนนั้นล็อกอินครั้งแรกแล้ว) ----------
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@gmail.com');
