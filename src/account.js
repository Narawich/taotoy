import { Store } from '@store';
import { $, S, esc, online, saveLocal } from './core.js';
import { hideSheet, showSheet } from './ui/sheets.js';
import { centerNet, renderNet } from './rail/network.js';
import { msg } from './settings.js';
import { syncMe } from './trip.js';
import { doSignIn } from './auth.js';

export let thGr, fcv;

/* account + face */
export const ME = { id: null, name: '', owner: false };
export const nameCache = {};
export function maskName(n) {
  n = String(n || '').trim();
  if (!n) return 'นักชิมนิรนาม';
  const first = n.split(/\s+/)[0];
  const g = thGr ? [...thGr.segment(first)].map((x) => x.segment) : [...first];
  return g.slice(0, g.length <= 2 ? 1 : 2).join('') + '***';
}
export async function resolveNames(ids) {
  ids = [...new Set(ids.filter(Boolean))];
  if (!ids.length) return;
  try {
    const ps = await Store.profiles(ids);
    for (const id of ids) if (id in ps) nameCache[id] = ps[id];
  } catch (e) {}
}
export function fillWho() {
  document.querySelectorAll('[data-uid]').forEach((e) => {
    e.textContent = 'โดย ' + maskName(nameCache[e.dataset.uid]);
  });
}
export function whoRefresh() {
  const ids = [...document.querySelectorAll('[data-uid]')].map((e) => e.dataset.uid);
  if (!ids.length) return;
  fillWho();
  resolveNames(ids).then(fillWho);
}
/* สิทธิ์แก้/ลบรีวิว: ออนไลน์ต้องล็อกอินและเป็นเจ้าของรีวิวหรือแอดมิน · โหมดออฟไลน์ (ข้อมูลในเครื่องตัวเอง) แก้ได้ */
export const canMod = (r) =>
  online || Store.canSignIn ? !!ME.id && ((!!r.by && r.by === ME.id) || !!ME.owner || !!ME.admin) : true;
export function renderAcct() {
  const el = $('acct');
  if (!ME.id) {
    el.innerHTML = Store.canSignIn
      ? `<div class="acc"><span class="av">?</span><div><b>ยังไม่ได้เข้าสู่ระบบ</b><span>ดูรีวิวได้ แต่ต้องเข้าสู่ระบบก่อนโพสต์</span></div></div><button type="button" class="gbtn" id="signIn">เข้าสู่ระบบด้วย Google</button>`
      : Store.name === 'supabase'
        ? `<div class="acc"><span class="av">!</span><div><b>ระบบยังไม่ได้เชื่อมฐานข้อมูล</b><span>ผู้ดูแล: เชื่อม Supabase ใน Vercel (Storage) แล้วกด Redeploy ตอนนี้เล่นได้แบบเก็บข้อมูลในเครื่อง</span></div></div>`
        : `<div class="acc"><span class="av">?</span><div><b>ยังไม่ได้เข้าสู่ระบบ</b><span>เปิดหน้านี้ใน claude.ai ที่ล็อกอินอยู่ (ล็อกอินด้วย Google ได้) เพื่อให้รีวิวมีชื่อผู้เขียน</span></div></div>`;
    const b = $('signIn');
    if (b) b.onclick = () => doSignIn(b);
    return;
  }
  el.innerHTML = `<div class="acc"><span class="av" id="accAv"></span><div><b id="accName"></b><span id="accMask"></span></div></div>`;
  $('accAv').textContent = (ME.name || '?').slice(0, 1);
  $('accName').textContent = ME.name || 'บัญชี claude.ai';
  $('accMask').textContent = `คนอื่นจะเห็นชื่อในรีวิวเป็น “${maskName(ME.name)}”`;
  if (Store.canSignIn) {
    el.insertAdjacentHTML('beforeend', '<button type="button" id="signOut" style="margin-top:8px">ออกจากระบบ</button>');
    $('signOut').onclick = () => Store.signOut();
  }
}
export const faceOK = () =>
  typeof S.face === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(S.face) && S.faceOn !== 0
    ? S.face
    : null;
export function renderFaceUI() {
  const f = faceOK();
  $('faceBox').innerHTML =
    (S.face ? `<img src="${esc(S.face)}" alt="หน้าของคุณ" class="fprev">` : '') +
    `<button type="button" id="faceAdd">${S.face ? 'เปลี่ยนหน้า' : 'ใส่หน้าตัวเอง (ถ่ายรูป/เลือกรูป)'}</button>` +
    (S.face
      ? `<button type="button" id="faceToggle">${f ? 'ใช้หน้าการ์ตูน' : 'ใช้หน้าตัวเอง'}</button><button type="button" id="faceDel">ลบรูปหน้า</button>`
      : '');
}
export const FE = { img: null, z: 1, x: 0, y: 0, drag: null };
export function feDraw() {
  const cv = $('fcv'),
    c = cv.getContext('2d'),
    W = cv.width;
  c.fillStyle = '#111';
  c.fillRect(0, 0, W, W);
  if (!FE.img) return;
  const im = FE.img,
    base = W / Math.min(im.width, im.height),
    k = base * FE.z,
    w = im.width * k,
    h = im.height * k;
  c.drawImage(im, W / 2 - w / 2 + FE.x, W / 2 - h / 2 + FE.y, w, h);
  c.save();
  c.fillStyle = 'rgba(0,0,0,.6)';
  c.beginPath();
  c.rect(0, 0, W, W);
  c.arc(W / 2, W / 2, W * 0.42, 0, 7, true);
  c.fill('evenodd');
  c.strokeStyle = '#ffd84a';
  c.lineWidth = 4;
  c.setLineDash([12, 10]);
  c.beginPath();
  c.arc(W / 2, W / 2, W * 0.42, 0, 7);
  c.stroke();
  c.restore();
}
export const sc = () => fcv.width / fcv.getBoundingClientRect().width;

export function init() {
  thGr = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
  $('faceBox').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'faceAdd') $('faceFile').click();
    if (b.id === 'faceToggle') {
      S.faceOn = faceOK() ? 0 : 1;
      saveLocal();
      renderFaceUI();
      renderNet();
      syncMe();
    }
    if (b.id === 'faceDel') {
      S.face = null;
      saveLocal();
      renderFaceUI();
      renderNet();
      syncMe();
    }
  });
  $('faceFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const u = URL.createObjectURL(f),
      im = new Image();
    im.onload = () => {
      FE.img = im;
      FE.z = 1;
      FE.x = 0;
      FE.y = 0;
      $('fz').value = 1;
      feDraw();
      showSheet('shFace');
      URL.revokeObjectURL(u);
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      msg('เปิดรูปนี้ไม่ได้');
    };
    im.src = u;
  });
  $('fz').addEventListener('input', () => {
    FE.z = +$('fz').value;
    feDraw();
  });
  fcv = $('fcv');
  fcv.addEventListener('pointerdown', (e) => {
    FE.drag = { x: e.clientX, y: e.clientY, ox: FE.x, oy: FE.y };
    fcv.setPointerCapture(e.pointerId);
  });
  fcv.addEventListener('pointermove', (e) => {
    if (!FE.drag) return;
    FE.x = FE.drag.ox + (e.clientX - FE.drag.x) * sc();
    FE.y = FE.drag.oy + (e.clientY - FE.drag.y) * sc();
    feDraw();
  });
  fcv.addEventListener('pointerup', () => {
    FE.drag = null;
  });
  fcv.addEventListener('pointercancel', () => {
    FE.drag = null;
  });
  $('faceUse').addEventListener('click', () => {
    if (!FE.img) return;
    const W = fcv.width,
      r = W * 0.42,
      out = document.createElement('canvas');
    out.width = out.height = 200;
    const c = out.getContext('2d'),
      im = FE.img,
      base = W / Math.min(im.width, im.height),
      k = base * FE.z,
      w = im.width * k,
      h = im.height * k,
      f = 200 / (2 * r);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 200, 200);
    c.drawImage(im, (W / 2 - w / 2 + FE.x - (W / 2 - r)) * f, (W / 2 - h / 2 + FE.y - (W / 2 - r)) * f, w * f, h * f);
    S.face = out.toDataURL('image/jpeg', 0.82);
    S.faceOn = 1;
    saveLocal();
    hideSheet('shFace');
    renderFaceUI();
    renderNet();
    syncMe();
    setTimeout(() => centerNet(), 60);
  });
  renderFaceUI();
  renderAcct();
}
