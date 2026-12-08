#!/usr/bin/env python3
"""สร้าง dist/index.html เวอร์ชัน Vercel + Supabase จากโค้ดชุดเดียวกับ artifact
ใช้: python3 build_supabase.py [SUPABASE_URL] [SUPABASE_ANON_KEY]"""
import re, sys, pathlib
root = pathlib.Path(__file__).parent
tpl = (root / 'app.tpl.html').read_text(encoding='utf-8')
data = (root / 'src' / 'data.js').read_text(encoding='utf-8')
store = (root / 'src' / 'store-supabase.js').read_text(encoding='utf-8')
if len(sys.argv) >= 3:
    store = store.replace("const SUPABASE_URL = '';", f"const SUPABASE_URL = '{sys.argv[1]}';")
    store = store.replace("const SUPABASE_ANON_KEY = '';", f"const SUPABASE_ANON_KEY = '{sys.argv[2]}';")
html = tpl.replace('/*DATA*/', data)
html, n = re.subn(r'/\*STORE-START\*/.*?/\*STORE-END\*/\n?', lambda m: store, html, flags=re.S)
assert n == 1, 'ไม่พบบล็อก STORE ใน app.tpl.html'
assert 'claude.use' not in html, 'ยังมีโค้ด claude.use หลงเหลือ'
sdk = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n'
i = html.rindex('<script>\n{')
html = html[:i] + sdk + html[i:]
html = re.sub(r'<meta name="claude:search"[^>]*>\n', '', html)
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
import shutil
shutil.copytree(root / 'brand', out.parent / 'brand', dirs_exist_ok=True)
print('สร้างแล้ว:', out, f'({len(html)//1024} KB)')
