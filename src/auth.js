import { LBY } from './data.js';
import { Store } from '@store';
import { $, S, saveLocal } from './core.js';
import { hideSheet, showSheet } from './ui/sheets.js';
import { openForm } from './reviews/form.js';
import { ME } from './account.js';
import { toast } from './admin.js';

/* login gate */
export function writeGate(lid, i, place) {
  if (Store.canSignIn && !ME.id) {
    S.pendingWrite = { lid, i, place: place || null, ts: Date.now() };
    saveLocal();
    showSheet('shLogin');
    return;
  }
  openForm(null, lid, i, place);
}
export async function doSignIn(btn) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'กำลังไปหน้า Google...';
  try {
    await Store.signIn();
    setTimeout(() => {
      btn.disabled = false;
      btn.innerHTML = old;
    }, 8000);
  } catch (e) {
    btn.disabled = false;
    btn.innerHTML = old;
    toast(
      e && e.code === 'nosb'
        ? 'ยังไม่ได้เชื่อม Supabase (Vercel: เชื่อม Storage แล้ว Redeploy)'
        : 'เข้าสู่ระบบไม่สำเร็จ: ' + ((e && e.message) || 'ลองใหม่')
    );
  }
}
export function resumeWrite() {
  const p = S.pendingWrite;
  if (!p || !ME.id) return;
  S.pendingWrite = null;
  saveLocal();
  if (Date.now() - p.ts < 30 * 60e3 && LBY[p.lid]) {
    hideSheet('shLogin');
    setTimeout(() => openForm(null, p.lid, p.i, p.place || null), 300);
  }
}

export function init() {
  $('lgGo').addEventListener('click', () => doSignIn($('lgGo')));
}
