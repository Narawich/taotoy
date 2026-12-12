/* v4.0 หน้ารวมเมนู: บัญชี + หน้าตัวละคร + เลือกโหมด (ตะลุยกินรอบสถานี / เที่ยวประเทศไทย)
   เส้นทางหน้า (location.hash):  ''  = หน้ารวมเมนู · #station = โหมดสถานี · #thai = เที่ยวประเทศไทย · #tv/<id> = เปิดทริป */
import { Store } from '@store';
import { $, S, esc, reviews } from './core.js';
import { ME, faceOK, renderAcct, renderFaceUI } from './account.js';
import { hideTop, open, showSheet } from './ui/sheets.js';
import { doSignIn } from './auth.js';
import { closeTv, openTvById, thaiShown } from './thai/map.js';
import { loadTravelReps } from './thai/mod.js';
import { drawAdmin } from './admin.js';

export let MODE = 'hub';
let myProv = null,
  pendingRet = '';

const RET = 'taotoy.ret';
export function signInHere(btn) {
  try {
    sessionStorage.setItem(RET, location.hash || '');
  } catch (e) {}
  doSignIn(btn);
}

export function go(h) {
  if ((location.hash || '') === h) {
    lastH = null;
    return route();
  }
  if (h) location.hash = h;
  else {
    history.pushState(null, '', location.pathname + location.search);
    lastH = null;
    route();
  }
}

let lastH = null,
  lastT = 0;
export function route() {
  const h = location.hash || '';
  // hashchange กับ popstate มักมาคู่กัน: ทำครั้งเดียวพอ
  if (h === lastH && Date.now() - lastT < 80) return;
  lastH = h;
  lastT = Date.now();
  const m = h.match(/^#tv\/([A-Za-z0-9_-]{1,64})$/);
  const v = h === '#station' ? 'station' : h === '#thai' || m ? 'thai' : 'hub';
  if (v !== MODE) while (open.length) hideTop();
  MODE = v;
  document.body.dataset.mode = v;
  $('hub').hidden = v !== 'hub';
  $('thai').hidden = v !== 'thai';
  if (v === 'hub') renderHub();
  if (v === 'thai') {
    thaiShown();
    if (m) openTvById(m[1]);
    else closeTv(true);
  }
}

const firstName = (n) =>
  String(n || '')
    .trim()
    .split(/\s+/)[0] || '';
export function renderHub() {
  const f = faceOK();
  $('hubAvIn').innerHTML = f
    ? `<img src="${esc(f)}" alt="" class="${f.startsWith('data:image/png') ? 'png' : ''}">`
    : '<img src="brand/die.png" alt="" class="die">';
  $('hubHi').textContent = ME.id && ME.name ? `สวัสดี ${firstName(ME.name)}` : 'สวัสดี';
  const si = $('hubSignIn');
  si.hidden = !!ME.id || !Store.canSignIn;
  si.onclick = () => signInHere(si);
  const mine = reviews.filter((r) => (ME.id ? r.by === ME.id : !Store.canSignIn));
  $('hubSt').textContent = String(new Set(mine.map((r) => r.line + ':' + r.code)).size);
  $('hubPv').textContent = myProv == null ? '0' : String(myProv);
  if (ME.id && myProv == null) {
    myProv = 0;
    Store.myTravels &&
      Store.myTravels()
        .then((l) => {
          myProv = new Set(l.map((t) => t.to)).size;
          if (MODE === 'hub') $('hubPv').textContent = String(myProv);
        })
        .catch(() => {});
  }
}
export function hubOnMe() {
  myProv = null;
  if (ME.admin) loadTravelReps(drawAdmin);
  if (pendingRet && ME.id) {
    const r = pendingRet;
    pendingRet = '';
    setTimeout(() => go(r), 0);
    return;
  }
  if (MODE === 'hub') renderHub();
}
/* รีวิวโหลดเสร็จทีหลังหน้ารวมเมนู → อัปเดตตัวเลขสถานีที่รีวิวแล้ว */
export function hubRefresh() {
  if (MODE === 'hub') renderHub();
}
export function hubDirty() {
  myProv = null;
  if (MODE === 'hub') renderHub();
}

export function init() {
  $('hubAv').addEventListener('click', () => {
    renderAcct();
    renderFaceUI();
    showSheet('shMe');
  });
  $('meOpen').addEventListener('click', () => {
    hideTop();
    renderAcct();
    renderFaceUI();
    showSheet('shMe');
  });
  $('homeBtn').addEventListener('click', () => go(''));
  $('modeStation').addEventListener('click', (e) => {
    e.preventDefault();
    go('#station');
  });
  $('modeThai').addEventListener('click', (e) => {
    e.preventDefault();
    go('#thai');
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  // กลับมาจากหน้า Google: เปิดโหมดเดิมที่กดเข้าสู่ระบบไว้
  let ret = '';
  try {
    ret = sessionStorage.getItem(RET) || '';
    sessionStorage.removeItem(RET);
  } catch (e) {}
  const h = location.hash || '';
  if (/[?&]join=/.test(location.search) || S.joinCode) {
    if (h !== '#station') history.replaceState(null, '', location.pathname + location.search + '#station');
  } else if (/access_token|error=|code=/.test(h)) {
    // ปล่อยให้ระบบล็อกอินอ่านโทเคนจาก URL ก่อน แล้วค่อยพากลับโหมดเดิมตอนรู้ตัวผู้ใช้แล้ว (hubOnMe)
    pendingRet = ret;
  } else if (ret && !h) history.replaceState(null, '', location.pathname + location.search + ret);
  else if (h && !/^#(station|thai|tv\/[A-Za-z0-9_-]{1,64})$/.test(h))
    history.replaceState(null, '', location.pathname + location.search);
  route();
}
