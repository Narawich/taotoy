// Vercel build: ใส่ค่า Supabase จาก Environment Variables ลง dist/index.html อัตโนมัติ
// ใช้ได้ทั้งค่าที่ Vercel Marketplace (Supabase) สร้างให้ และค่าที่ตั้งเอง
import fs from 'node:fs';
const env = process.env;
const pick = (...names) => names.map(n => env[n]).find(v => v && v.trim()) || '';
const url = pick('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
const key = pick('SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
const file = 'dist/index.html';
let html = fs.readFileSync(file, 'utf8');
if (url) html = html.replace(/const SUPABASE_URL = '[^']*';/, `const SUPABASE_URL = ${JSON.stringify(url)};`);
if (key) html = html.replace(/const SUPABASE_ANON_KEY = '[^']*';/, `const SUPABASE_ANON_KEY = ${JSON.stringify(key)};`);
// โดเมนสำหรับรูปพรีวิวลิงก์ (og:image): ตั้ง SITE_URL ใน Vercel ถ้าใช้โดเมนของตัวเอง เช่น https://taotoy.com
const site = pick('SITE_URL').replace(/\/+$/, '');
if (site) html = html.split('https://taotoy.vercel.app').join(site);
fs.writeFileSync(file, html);
const mask = s => (s ? s.slice(0, 12) + '…' : '(ไม่พบ)');
console.log('[inject-env] SUPABASE_URL =', url || '(ไม่พบ)');
console.log('[inject-env] key =', mask(key));
if (!url || !key) console.log('[inject-env] ยังไม่มีค่า Supabase: เว็บจะเปิดเป็นโหมดทดลอง (เชื่อม Supabase ใน Vercel > Storage แล้ว Redeploy)');
