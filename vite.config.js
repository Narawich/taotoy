import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// ค่าจาก Environment Variables ของ Vercel (ชื่อเดียวกับที่ Vercel + Supabase ใส่ให้)
const env = process.env;
const pick = (...names) => (names.map((n) => env[n]).find((v) => v && v.trim()) || '').trim().replace(/^['"]|['"]$/g, '');

export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact'; // เวอร์ชัน claude.ai artifact (ไฟล์เดียว, ใช้ store/claude.js)
  const test = mode === 'test'; // ใช้ตอนรันเทสต์: ชี้ไป Supabase จำลอง
  const url = test ? 'https://demo.supabase.co' : pick('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL');
  const key = test
    ? 'anonkey'
    : pick(
        'SUPABASE_ANON_KEY',
        'NEXT_PUBLIC_SUPABASE_ANON_KEY',
        'SUPABASE_PUBLISHABLE_KEY',
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'
      );
  const maptiler = test ? 'test-key' : pick('MAPTILER_KEY');
  const site = (pick('SITE_URL') || 'https://taotoy.vercel.app').replace(/\/+$/, '');
  if (!artifact && !test) {
    const mask = (s) => (s ? s.slice(0, 12) + '…' : '(ไม่พบ)');
    console.log('[env] SUPABASE_URL =', url || '(ไม่พบ — เว็บจะเปิดเป็นโหมดทดลอง)');
    console.log('[env] SUPABASE_ANON_KEY =', mask(key));
    console.log('[env] MAPTILER_KEY =', maptiler ? mask(maptiler) : '(ไม่ตั้ง ใช้ OpenStreetMap)');
    console.log('[env] SITE_URL =', site);
  }
  return {
    define: {
      __SUPABASE_URL__: JSON.stringify(url),
      __SUPABASE_ANON_KEY__: JSON.stringify(key),
      __MAPTILER_KEY__: JSON.stringify(maptiler),
    },
    resolve: {
      alias: {
        '@store': fileURLToPath(new URL(`./src/store/${artifact ? 'claude' : 'supabase'}.js`, import.meta.url)),
      },
    },
    plugins: [
      {
        name: 'taotoy-html',
        transformIndexHtml(html) {
          html = html.split('https://taotoy.vercel.app').join(site);
          if (artifact) html = html.replace(/<!--SUPABASE-SDK-->[\s\S]*?<!--\/SUPABASE-SDK-->\n?/, '');
          else html = html.replace(/<meta name="claude:search"[^>]*>\n/, '');
          return html;
        },
      },
      ...(artifact ? [viteSingleFile()] : []),
    ],
    build: { outDir: artifact ? 'dist-artifact' : test ? 'dist-test' : 'dist', target: 'es2020', emptyOutDir: true },
  };
});
