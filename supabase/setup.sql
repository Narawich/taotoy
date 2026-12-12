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

-- ---------- ทริปกับเพื่อน (หัวหน้าทอย ทุกคนรีวิว แล้วรวมเป็นคลิปเดียว) ----------
create table if not exists public.trip_groups (
  id text primary key check (id ~ '^[A-Z0-9]{6}$'),
  name text not null check (char_length(name) between 1 and 40),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.trip_members (
  group_id text not null references public.trip_groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nick text not null check (char_length(nick) between 1 and 20),
  face text check (face is null or (char_length(face) <= 60000 and face like 'data:image/jpeg;base64,%')),
  ch int not null default 0 check (ch between 0 and 11),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists trip_members_user on public.trip_members (user_id);

-- ฟังก์ชันเช็กสมาชิก (security definer กัน policy วนเรียกตัวเอง)
create or replace function public.is_trip_member(g text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_members where group_id = g and user_id = auth.uid())
$$;
create or replace function public.is_trip_owner(g text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_groups where id = g and owner_id = auth.uid())
$$;
grant execute on function public.is_trip_member(text), public.is_trip_owner(text) to authenticated;

alter table public.trip_groups enable row level security;
drop policy if exists "trip_groups: members read" on public.trip_groups;
create policy "trip_groups: members read" on public.trip_groups for select to authenticated using (public.is_trip_member(id));
drop policy if exists "trip_groups: owner update" on public.trip_groups;
create policy "trip_groups: owner update" on public.trip_groups for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "trip_groups: owner delete" on public.trip_groups;
create policy "trip_groups: owner delete" on public.trip_groups for delete to authenticated using (owner_id = auth.uid());

alter table public.trip_members enable row level security;
drop policy if exists "trip_members: members read" on public.trip_members;
create policy "trip_members: members read" on public.trip_members for select to authenticated using (public.is_trip_member(group_id));
drop policy if exists "trip_members: update own" on public.trip_members;
create policy "trip_members: update own" on public.trip_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "trip_members: leave or kick" on public.trip_members;
create policy "trip_members: leave or kick" on public.trip_members for delete to authenticated using (user_id = auth.uid() or public.is_trip_owner(group_id));
grant select, delete on public.trip_groups, public.trip_members to authenticated;
-- แก้ได้เฉพาะชื่อเล่น/หน้า/สีเสื้อ (ย้ายตัวเองไปทริปอื่นโดยไม่มีโค้ดไม่ได้) และหัวหน้าแก้ชื่อทริปได้
revoke update on public.trip_groups, public.trip_members from authenticated;
-- v3.1: รูปหน้าแบบ PNG พื้นใสได้ด้วย
alter table public.trip_members drop constraint if exists trip_members_face_check;
alter table public.trip_members add constraint trip_members_face_check
  check (face is null or (char_length(face) <= 60000 and (face like 'data:image/jpeg;base64,%' or face like 'data:image/png;base64,%')));
grant update (nick, face, ch) on public.trip_members to authenticated;
grant update (name) on public.trip_groups to authenticated;
-- สร้าง/เข้าร่วมทริปทำผ่านฟังก์ชันด้านล่างเท่านั้น (ต้องรู้โค้ด)

create or replace function public.create_trip_group(p_name text, p_nick text, p_face text, p_ch int) returns text
language plpgsql security definer set search_path = public as $$
declare code text; alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  if (select count(*) from public.trip_groups where owner_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'สร้างทริปวันนี้เยอะเกินไปแล้ว'; end if;
  loop
    code := '';
    for i in 1..6 loop code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.trip_groups where id = code);
  end loop;
  insert into public.trip_groups (id, name, owner_id) values (code, left(coalesce(nullif(btrim(p_name), ''), 'ทริปตะลุยกิน'), 40), auth.uid());
  insert into public.trip_members (group_id, user_id, nick, face, ch)
  values (code, auth.uid(), left(coalesce(nullif(btrim(p_nick), ''), 'หัวหน้า'), 20), p_face, greatest(0, least(11, coalesce(p_ch, 0))));
  return code;
end $$;

create or replace function public.join_trip_group(p_code text, p_nick text, p_face text, p_ch int) returns text
language plpgsql security definer set search_path = public as $$
declare code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'ต้องเข้าสู่ระบบก่อน'; end if;
  if length(code) = 9 and left(code, 3) = 'TOY' then code := substr(code, 4); end if;
  if not exists (select 1 from public.trip_groups where id = code) then raise exception 'ไม่พบทริปนี้' using errcode = 'P0002'; end if;
  if not public.is_trip_member(code) and (select count(*) from public.trip_members where group_id = code) >= 12 then
    raise exception 'ทริปนี้เต็มแล้ว (12 คน)'; end if;
  insert into public.trip_members (group_id, user_id, nick, face, ch)
  values (code, auth.uid(), left(coalesce(nullif(btrim(p_nick), ''), 'เพื่อน'), 20), p_face, greatest(0, least(11, coalesce(p_ch, 0))))
  on conflict (group_id, user_id) do update set nick = excluded.nick, face = excluded.face, ch = excluded.ch;
  return code;
end $$;
revoke execute on function public.create_trip_group(text, text, text, int), public.join_trip_group(text, text, text, int) from public, anon;
grant execute on function public.create_trip_group(text, text, text, int), public.join_trip_group(text, text, text, int) to authenticated;

-- ตาที่ทอยในทริป: เพื่อนในทริปเห็นด้วย แต่ทอยในทริปได้เฉพาะหัวหน้า
alter table public.trips add column if not exists group_id text references public.trip_groups(id) on delete set null;
create index if not exists trips_group on public.trips (group_id, created_at desc) where group_id is not null;
drop policy if exists "trips: read own" on public.trips;
create policy "trips: read own" on public.trips for select to authenticated
  using (user_id = auth.uid() or (group_id is not null and public.is_trip_member(group_id)));
drop policy if exists "trips: insert own" on public.trips;
create policy "trips: insert own" on public.trips for insert to authenticated
  with check (user_id = auth.uid() and (group_id is null or public.is_trip_owner(group_id)));
drop policy if exists "trips: update own" on public.trips;
create policy "trips: update own" on public.trips for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and (group_id is null or public.is_trip_owner(group_id)));

-- ---------- ร้านในแผนที่ย่านสถานี ----------
-- ร้านจาก OpenStreetMap ไม่ต้องเก็บที่นี่ (รีวิวเก็บแค่ place_id เช่น osm:n123)
-- ตารางนี้เก็บเฉพาะร้านที่ผู้เล่นปักเอง: รอตรวจ → แอดมินอนุมัติแล้วถึงขึ้นแผนที่ให้ทุกคนเห็น
create table if not exists public.places (
  id text primary key check (id ~ '^u:[a-z0-9]{6,24}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  lat double precision not null check (lat between 13.3 and 14.4),
  lng double precision not null check (lng between 100.1 and 101.1),
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  photo text check (photo is null or (photo like 'https://%' and char_length(photo) <= 500)),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists places_station on public.places (line_id, station_code);
create index if not exists places_status on public.places (status, created_at desc);

-- เพื่อนร่วมทริปเห็นร้านรอตรวจของกันและกัน
create or replace function public.shares_trip(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trip_members a join public.trip_members b on a.group_id = b.group_id
                 where a.user_id = auth.uid() and b.user_id = u)
$$;
grant execute on function public.shares_trip(uuid) to authenticated;

-- กันปักรัว: คนทั่วไปวันละ 3 ร้าน · แอดมินปักแล้วอนุมัติทันที · คนทั่วไปตั้งสถานะเองไม่ได้
create or replace function public.places_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare sg record; d double precision;
begin
  -- แก้จากหน้า Supabase (Table Editor / SQL Editor / service role) ไม่มีผู้ใช้แนบมา: อนุญาต ไม่บังคับกติกา
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
    if public.is_admin() then new.status := 'approved'; new.reviewed_at := now();
    else
      new.status := 'pending'; new.reviewed_at := null;
      if (select count(*) from public.places where created_by = auth.uid() and created_at > now() - interval '1 day') >= 3 then
        raise exception 'ปักร้านใหม่ได้วันละ 3 ร้าน'; end if;
      -- ร้านต้องอยู่รอบสถานีจริง (เทียบกับพิกัดสถานีที่แอดมินยืนยัน)
      select lat, lng into sg from public.station_geo where line_id = new.line_id and station_code = new.station_code;
      if not found then raise exception 'สถานีนี้ยังไม่มีพิกัดยืนยัน ปักร้านใหม่ไม่ได้'; end if;
      d := 2 * 6371000 * asin(sqrt(power(sin(radians(new.lat - sg.lat) / 2), 2) + cos(radians(sg.lat)) * cos(radians(new.lat)) * power(sin(radians(new.lng - sg.lng) / 2), 2)));
      if d > 1500 then raise exception 'ร้านต้องอยู่ไม่เกิน 1.5 กม. จากสถานี (ห่าง % ม.)', round(d); end if;
    end if;
  else
    if not public.is_admin() then raise exception 'แก้ได้เฉพาะแอดมิน'; end if;
    new.created_by := old.created_by; new.created_at := old.created_at;
    if new.status is distinct from old.status then new.reviewed_at := now(); end if;
  end if;
  return new;
end $$;
drop trigger if exists places_guard on public.places;
create trigger places_guard before insert or update on public.places for each row execute function public.places_before();

alter table public.places enable row level security;
drop policy if exists "places: read" on public.places;
create policy "places: read" on public.places for select to anon, authenticated
  using (status = 'approved' or created_by = auth.uid() or public.is_admin() or (status = 'pending' and public.shares_trip(created_by)));
drop policy if exists "places: insert" on public.places;
create policy "places: insert" on public.places for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "places: admin update" on public.places;
create policy "places: admin update" on public.places for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "places: delete" on public.places;
create policy "places: delete" on public.places for delete to authenticated
  using (public.is_admin() or (created_by = auth.uid() and status = 'pending'));
grant select on public.places to anon, authenticated;
grant insert, update, delete on public.places to authenticated;

-- รีวิวผูกกับร้านในแผนที่ได้ (ไม่บังคับ รีวิวเก่ายังใช้ได้)
alter table public.reviews add column if not exists place_id text check (place_id is null or place_id ~ '^(osm:[nwr][0-9]{1,15}|u:[a-z0-9]{6,24})$');
alter table public.reviews add column if not exists place_lat double precision check (place_lat is null or place_lat between 13.3 and 14.4);
alter table public.reviews add column if not exists place_lng double precision check (place_lng is null or place_lng between 100.1 and 101.1);
create index if not exists reviews_place on public.reviews (place_id) where place_id is not null;
-- v3.4: รหัสร้านจากข้อมูลแผนที่ MapTiler (mt:<ตัวเลข>)
alter table public.reviews drop constraint if exists reviews_place_id_check;
alter table public.reviews add constraint reviews_place_id_check
  check (place_id is null or place_id ~ '^(osm:[nwr][0-9]{1,15}|u:[a-z0-9]{6,24}|mt:[0-9]{1,20})$');
alter table public.reviews add column if not exists cat text check (cat is null or cat in ('rice','noodle','street','grill','isan','seafood','japan','west','cafe','dessert','drink','other'));

-- บอร์ดรีวิวโหลดทีละหน้าตามสาย (ไม่ดึงทั้งหมด)
create index if not exists reviews_line_time on public.reviews (line_id, created_at desc);
create index if not exists reviews_station_time on public.reviews (line_id, station_code, created_at desc);

-- ---------- พิกัดสถานีที่แอดมินตั้งเอง (ทับค่าที่หาอัตโนมัติจาก OpenStreetMap) ----------
create table if not exists public.station_geo (
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  lat double precision not null check (lat between 13.3 and 14.4),
  lng double precision not null check (lng between 100.1 and 101.1),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (line_id, station_code)
);
alter table public.station_geo enable row level security;
drop policy if exists "station_geo: read" on public.station_geo;
create policy "station_geo: read" on public.station_geo for select to anon, authenticated using (true);
drop policy if exists "station_geo: admin write" on public.station_geo;
create policy "station_geo: admin write" on public.station_geo for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.station_geo to anon, authenticated;
grant insert, update, delete on public.station_geo to authenticated;

-- ---------- แอดมินรวมร้านซ้ำ (ชื่อต่างกันแต่เป็นร้านเดียวกัน) ----------
-- src/dst: 'p:<place_id>' หรือ 'n:<ชื่อร้านแบบ normalize>' ภายในสถานีเดียวกัน
create table if not exists public.shop_merges (
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  src text not null check (char_length(src) between 3 and 120),
  dst text not null check (char_length(dst) between 3 and 120),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (line_id, station_code, src)
);
alter table public.shop_merges enable row level security;
drop policy if exists "shop_merges: read" on public.shop_merges;
create policy "shop_merges: read" on public.shop_merges for select to anon, authenticated using (true);
drop policy if exists "shop_merges: admin write" on public.shop_merges;
create policy "shop_merges: admin write" on public.shop_merges for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.shop_merges to anon, authenticated;
grant insert, update, delete on public.shop_merges to authenticated;

-- ---------- ถูกใจร้าน (1 คน 1 ครั้งต่อร้าน) ----------
create table if not exists public.shop_likes (
  line_id text not null check (char_length(line_id) <= 16),
  station_code text not null check (char_length(station_code) <= 8),
  shop_key text not null check (char_length(shop_key) between 3 and 120),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, station_code, shop_key, user_id)
);
create index if not exists shop_likes_line on public.shop_likes (line_id);
alter table public.shop_likes enable row level security;
drop policy if exists "shop_likes: read" on public.shop_likes;
create policy "shop_likes: read" on public.shop_likes for select to anon, authenticated using (true);
drop policy if exists "shop_likes: like own" on public.shop_likes;
create policy "shop_likes: like own" on public.shop_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "shop_likes: unlike own" on public.shop_likes;
create policy "shop_likes: unlike own" on public.shop_likes for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.shop_likes to anon, authenticated;
grant insert, delete on public.shop_likes to authenticated;

-- ป้าย "รีวิวจากที่จริง" (แอปเช็ก GPS ว่าอยู่ไม่เกิน 1.5 กม. จากสถานีตอนรีวิว)
alter table public.reviews add column if not exists here boolean not null default false;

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

-- ---------- วิดีโอสั้นในรีวิว (v2.25) ----------
alter table public.reviews add column if not exists video text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-videos', 'review-videos', true, 8388608, array['video/mp4','video/quicktime'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "review-videos: upload own folder" on storage.objects;
create policy "review-videos: upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'review-videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "review-videos: delete own" on storage.objects;
create policy "review-videos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'review-videos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- v4.0 เที่ยวประเทศไทย: บันทึกทริป (ทุกคนอ่านทริปสาธารณะได้ · เขียน/แก้/ลบได้เฉพาะของตัวเอง) ----------
-- ที่เที่ยวในทริปเก็บเป็น jsonb ในแถวเดียว (stops) เพราะแก้/โพสต์พร้อมกันทั้งทริปเสมอ
create table if not exists public.travels (
  id text primary key check (char_length(id) between 1 and 64),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  from_prov text not null check (from_prov ~ '^th[0-9]{2}$'),
  to_prov text not null check (to_prov ~ '^th[0-9]{2}$'),
  transport text not null check (transport in ('bus','train','plane','car')),
  start_date date not null,
  end_date date not null,
  title text not null check (char_length(title) between 1 and 80),
  stops jsonb not null default '[]'::jsonb check (jsonb_typeof(stops) = 'array' and jsonb_array_length(stops) <= 30 and octet_length(stops::text) <= 60000),
  travel_cost int check (travel_cost between 0 and 1000000),
  stay_cost int check (stay_cost between 0 and 1000000),
  people int not null default 1 check (people between 1 and 50),
  status text not null default 'public' check (status in ('public','draft','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 60)
);
create index if not exists travels_to_prov on public.travels (to_prov, created_at desc);
create index if not exists travels_user on public.travels (user_id, created_at desc);
drop trigger if exists travels_touch on public.travels;
create trigger travels_touch before update on public.travels for each row execute function public.touch_updated_at();
alter table public.travels enable row level security;
drop policy if exists "travels: read public or own" on public.travels;
create policy "travels: read public or own" on public.travels for select to anon, authenticated
  using (status = 'public' or user_id = auth.uid() or public.is_admin());
drop policy if exists "travels: insert own" on public.travels;
create policy "travels: insert own" on public.travels for insert to authenticated
  with check (user_id = auth.uid() and status in ('public','draft'));
drop policy if exists "travels: update own" on public.travels;
create policy "travels: update own" on public.travels for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists "travels: delete own" on public.travels;
create policy "travels: delete own" on public.travels for delete to authenticated using (user_id = auth.uid() or public.is_admin());
grant select on public.travels to anon;
grant select, insert, update, delete on public.travels to authenticated;
-- จำนวนทริปสาธารณะต่อจังหวัด (ใช้ปักหมุดบนแผนที่ ไม่ต้องโหลดทริปทั้งหมด)
create or replace view public.travel_counts with (security_invoker = true) as
  select to_prov, count(*)::int as n from public.travels where status = 'public' group by to_prov;
grant select on public.travel_counts to anon, authenticated;

-- ---------- v4.1 รายงานทริป (ผู้ใช้รายงาน → แอดมินตรวจ · ครบ 3 คนซ่อนอัตโนมัติ) ----------
create table if not exists public.travel_reports (
  id text primary key check (char_length(id) between 1 and 160),
  travel_id text not null references public.travels(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('spam','toxic','personal','fake','other')),
  reason text check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  unique (travel_id, reporter_id)
);
create index if not exists travel_reports_created on public.travel_reports (created_at desc);
alter table public.travel_reports enable row level security;
drop policy if exists "travel_reports: insert own" on public.travel_reports;
create policy "travel_reports: insert own" on public.travel_reports for insert to authenticated
  with check (reporter_id = auth.uid() and exists (select 1 from public.travels t where t.id = travel_id and t.user_id <> auth.uid()));
drop policy if exists "travel_reports: admin read" on public.travel_reports;
create policy "travel_reports: admin read" on public.travel_reports for select to authenticated using (public.is_admin());
drop policy if exists "travel_reports: admin delete" on public.travel_reports;
create policy "travel_reports: admin delete" on public.travel_reports for delete to authenticated using (public.is_admin());
grant select, insert, delete on public.travel_reports to authenticated;
create or replace function public.travel_report_autohide() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(distinct reporter_id) from public.travel_reports where travel_id = new.travel_id) >= 3 then
    update public.travels set status = 'hidden' where id = new.travel_id and status = 'public';
  end if;
  return new;
end $$;
drop trigger if exists travel_reports_autohide on public.travel_reports;
create trigger travel_reports_autohide after insert on public.travel_reports for each row execute function public.travel_report_autohide();

-- ---------- v4.2 ภารกิจจากเต๋า (ทอยได้จังหวัด → ภารกิจ ≤ 5 ข้อ เก็บไว้กับทริป) ----------
alter table public.travels add column if not exists missions jsonb not null default '[]'::jsonb;
alter table public.travels drop constraint if exists travels_missions_check;
alter table public.travels add constraint travels_missions_check
  check (jsonb_typeof(missions) = 'array' and jsonb_array_length(missions) <= 5 and octet_length(missions::text) <= 4000);

-- ---------- Realtime: บอร์ดรีวิวอัปเดตสด ----------
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reviews') then
    alter publication supabase_realtime add table public.reviews;
  end if;
end $$;

-- ---------- ตั้งแอดมิน (แก้อีเมลแล้วรันบรรทัดนี้แยก หลังจากคนนั้นล็อกอินครั้งแรกแล้ว) ----------
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@gmail.com');
