import { CHARS, LBY } from './data.js';
import { Store } from '@store';
import {
  $,
  CHARINNER,
  GROUPS,
  S,
  beep,
  busy,
  dayKey,
  esc,
  isToday,
  mine,
  pathSet,
  reviews,
  saveLocal,
  set_pathSet,
  trips,
} from './core.js';
import { hideSheet, open, showSheet } from './ui/sheets.js';
import { centerNet, renderNet, setLineColor } from './rail/network.js';
import { arrive } from './rail/dock.js';
import { ppOf } from './reviews/form.js';
import { copy } from './settings.js';
import { loadImg } from './clip/story.js';
import { ME, faceOK, thGr } from './account.js';
import { toast } from './admin.js';
import { doSignIn } from './auth.js';

export let syncT, tpArm, tpBusy;

/* trips with friends */
export function myTrip(t) {
  return mine(t) || (!!t.group && !!GROUPS[t.group]);
}
export function curG() {
  return (S.group && GROUPS[S.group]) || null;
}
export function isLeader() {
  const g = curG();
  return !!g && g.owner === ME.id;
}
export function isFollower() {
  const g = curG();
  return !!g && !!ME.id && g.owner !== ME.id;
}
export function groupOfTrip(t) {
  return t && t.group ? GROUPS[t.group] || null : null;
}
export function gMember(g, uid) {
  return g && uid ? g.members.find((m) => m.uid === uid) : null;
}
export function faceValid(f) {
  return typeof f === 'string' && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(f) ? f : null;
}
export function firstG(n) {
  n = String(n || '?');
  return thGr ? ([...thGr.segment(n)][0] || { segment: '?' }).segment : n.slice(0, 1);
}
export function myNick() {
  return String(
    S.nick ||
      String(ME.name || '')
        .trim()
        .split(/\s+/)[0] ||
      'นักชิม'
  ).slice(0, 20);
}
export function memberPayload() {
  return { nick: myNick(), face: faceOK(), ch: S.ch };
}
export function mFace(m) {
  return m.uid === ME.id ? faceOK() : faceValid(m.face);
}
export function avHTML(m, sz = 34) {
  const f = mFace(m),
    c = CHARS[(m.ch || 0) % CHARS.length].c;
  return f
    ? `<img class="gav" src="${esc(f)}" alt="" style="width:${sz}px;height:${sz}px;border-color:${c}">`
    : `<span class="gav" style="width:${sz}px;height:${sz}px;background:${c}">${esc(firstG(m.nick))}</span>`;
}
export function charImg(ch, face) {
  return loadImg(
    'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 74" width="180" height="222">${CHARINNER(CHARS[(ch || 0) % CHARS.length].c, face)}</svg>`
      )
  );
}
export function castOrder(g) {
  const ms = g.members.slice();
  ms.sort((a, b) => (b.uid === g.owner) - (a.uid === g.owner));
  return ms;
}
export function castImgs(g) {
  return Promise.all(
    castOrder(g)
      .slice(0, 6)
      .map((m) => charImg(m.ch, mFace(m)))
  );
}
export function grpBud() {
  const g = curG();
  if (!g || g.owner === ME.id) return null;
  const t = trips
    .filter((x) => x.group === g.id && x.by === g.owner && isToday(x.ts) && x.budget != null)
    .sort((a, b) => a.ts - b.ts)[0];
  return t ? { b: t.budget, since: t.ts - 1000 } : null;
}
export async function groupWallets(key, g) {
  const gt = trips.filter((x) => x.group === g.id && dayKey(x.ts) === key).sort((a, b) => a.ts - b.ts),
    first = gt.find((x) => x.budget != null);
  if (!first) return null;
  const ms = castOrder(g),
    ims = await Promise.all(ms.map((m) => charImg(m.ch, mFace(m))));
  return ms
    .map((m, i) => {
      const spent = reviews
        .filter((r) => r.by === m.uid && dayKey(r.ts) === key && r.ts >= gt[0].ts - 1000)
        .reduce((a, r) => a + (ppOf(r) || 0), 0);
      return { nick: m.nick, b: first.budget, spent, rem: first.budget - spent, im: ims[i] };
    })
    .slice(0, 8);
}
export function syncMe() {
  const g = curG();
  if (!g || !Store.updateMember) return;
  clearTimeout(syncT);
  syncT = setTimeout(() => {
    Store.updateMember(g.id, memberPayload()).catch(() => {});
  }, 600);
}
export function followLeader() {
  const g = curG();
  if (!g || g.owner === ME.id || busy) return;
  const lt = trips.filter((t) => t.group === g.id && t.by === g.owner && isToday(t.ts)).sort((a, b) => b.ts - a.ts)[0];
  if (!lt || (S.last && S.last.id === lt.id)) return;
  const l = LBY[lt.line];
  if (!l) return;
  const i = l.s.findIndex((x) => x.c === lt.code);
  if (i < 0) return;
  const fresh = !!S.last || Date.now() - lt.ts < 10 * 60e3;
  S.line = lt.line;
  S.pos = i;
  set_pathSet(new Set(lt.path || [i]));
  S.last = { ...lt };
  S.mission = { m: lt.mission || '', b: lt.budget };
  saveLocal();
  setLineColor();
  renderNet();
  arrive();
  const lead = gMember(g, g.owner),
    who = lead ? lead.nick : 'หัวหน้า';
  $('rollLbl').textContent = 'หัวหน้าเป็นคนทอย';
  $('result').innerHTML =
    `${esc(who)} ${lt.kind === 'pin' ? 'ปักหมุดวาร์ป' : `ทอยได้ ${esc(lt.roll)}`} มาที่ <em>${esc(lt.st)}</em>`;
  if (fresh) {
    toast(`${who} ${lt.kind === 'pin' ? 'ปักหมุด' : 'ทอยได้ ' + lt.roll} → สถานี${lt.st} ไปรีวิวกัน!`);
    beep(880, 0.12);
    setTimeout(() => beep(1175, 0.18), 130);
  }
  setTimeout(() => centerNet(), 60);
}
export function drawGroupUI() {
  const g = curG(),
    p = $('tripPill'),
    nG = Object.keys(GROUPS).length;
  $('tripBadge').hidden = !g;
  if (g) $('tripBadge').textContent = g.members.length;
  if (!g) {
    p.hidden = true;
  } else {
    p.hidden = false;
    const ms = castOrder(g);
    p.innerHTML = `<span class="gavs">${ms
      .slice(0, 4)
      .map((m) => avHTML(m, 28))
      .join('')}</span><b>${esc(g.name)}</b><span class="r">· ${isLeader() ? 'คุณทอย' : 'หัวหน้าทอย'}</span>`;
  }
  if (isFollower() && !busy && !(S.last && S.last.group === g.id)) $('rollLbl').textContent = 'รอหัวหน้าทอย';
  if (open.includes('shTrip')) renderTrip();
}
export function shareUrl(code) {
  return Store.name === 'supabase' && /^https:/.test(location.origin)
    ? location.origin + location.pathname + '?trip=' + code
    : '';
}
export function renderTrip(msg) {
  const b = $('tripBody'),
    g = curG();
  if (!Store.canGroup || !ME.id) {
    b.innerHTML =
      Store.canSignIn && !ME.id
        ? `<p style="margin:0 0 6px">ชวนเพื่อนมาตะลุยกินด้วยกัน ต้องเข้าสู่ระบบก่อน เพื่อให้เพื่อนเห็นชื่อและหน้าของคุณในทริป</p>${S.joinCode ? `<p class="small">โค้ดทริปที่ได้รับ: <b>${esc(S.joinCode)}</b> ล็อกอินเสร็จจะพาเข้าทริปให้</p>` : ''}<button type="button" class="gbtn" id="tpLogin" style="min-height:52px">เข้าสู่ระบบด้วย Google</button>`
        : `<div class="empty">ระบบทริปใช้ได้เมื่อออนไลน์และเข้าสู่ระบบแล้ว<br>${Store.name === 'supabase' ? 'ผู้ดูแลต้องเชื่อม Supabase ก่อน' : 'เปิดหน้านี้ใน claude.ai ที่ล็อกอินอยู่ และมีสิทธิ์แก้ไข'}</div>`;
    const lb = $('tpLogin');
    if (lb) lb.onclick = () => doSignIn(lb);
    return;
  }
  const past = Object.values(GROUPS)
    .filter((x) => !g || x.id !== g.id)
    .sort((a, c) => (c.ts || 0) - (a.ts || 0));
  const pastHTML = past.length
    ? `<div class="tbox"><h4>ทริปที่เคยไป</h4>${past
        .map(
          (x) =>
            `<div class="tpast"><span class="gavs">${castOrder(x)
              .slice(0, 3)
              .map((m) => avHTML(m, 28))
              .join(
                ''
              )}</span><div><b>${esc(x.name)}</b><span>${x.members.length} คน · โค้ด ${esc(x.id)}</span></div><button type="button" data-use="${esc(x.id)}">เล่นต่อ</button></div>`
        )
        .join('')}</div>`
    : '';
  const nickHTML = `<div class="tbox"><h4>ชื่อเล่นในทริป</h4><div class="trow"><input class="tin" id="tpNick" maxlength="20" value="${esc(myNick())}" aria-label="ชื่อเล่น"><button type="button" id="tpNickSave" style="flex:0 0 auto">บันทึก</button></div><p class="small" style="margin:6px 0 0">เพื่อนในทริปเห็นชื่อนี้เต็ม ๆ ในคลิป ส่วนบอร์ดรีวิวสาธารณะยังแสดงแบบปิดบัง · หน้าตัวละครและสีเสื้อใช้ตามตั้งค่า</p></div>`;
  if (g) {
    const lead = isLeader(),
      url = shareUrl(g.id);
    b.innerHTML = `<div class="tbox" style="text-align:center"><h4>${esc(g.name)}</h4><div class="small">โค้ดชวนเพื่อน</div><div class="tcode">${esc(g.id)}</div><div class="trow"><button type="button" id="tpCopy">คัดลอกโค้ด</button>${url ? `<button type="button" id="tpShare">ส่งลิงก์ชวน</button>` : ''}</div></div>
  <div class="tbox"><h4>สมาชิก ${g.members.length} คน</h4>${castOrder(g)
    .map(
      (m) =>
        `<div class="mrow">${avHTML(m, 40)}<b>${esc(m.nick)}${m.uid === ME.id ? ' (คุณ)' : ''}</b>${m.uid === g.owner ? '<span class="lead">หัวหน้า · ทอยเต๋า</span>' : ''}</div>`
    )
    .join(
      ''
    )}<p class="small" style="margin:8px 0 0">${lead ? 'คุณเป็นหัวหน้า: ทอยเต๋าหรือปักหมุดได้คนเดียว ตาของคุณคือตาของทั้งทริป' : 'หัวหน้าเป็นคนทอย ตัวละครของคุณจะเดินตามเอง แล้วเขียนรีวิวของคุณที่สถานีนั้นได้เลย'}</p></div>
  ${nickHTML}<div class="trow" style="margin-bottom:8px"><button type="button" id="tpSolo">กลับไปเล่นคนเดียว</button><button type="button" class="danger" id="tpLeave">${tpArm === 'leave' ? 'ยืนยันออกจากทริป' : 'ออกจากทริป'}</button></div><p class="small">กลับไปเล่นคนเดียว: ยังอยู่ในทริป กลับมาเล่นต่อได้ · ออกจากทริป: ลบชื่อคุณออกจากสมาชิก</p><p class="tmsg" id="tpMsg">${esc(msg || '')}</p>${pastHTML}`;
  } else {
    b.innerHTML = `<div class="tbox"><h4>เข้าร่วมทริปเพื่อน</h4><div class="trow"><input class="tin code" id="tpCode" maxlength="12" placeholder="WHPMV2" value="${esc(S.joinCode || '')}" autocomplete="off" aria-label="โค้ดทริป"><button type="button" class="primary" id="tpJoin" style="flex:0 0 auto;min-height:48px">เข้าร่วม</button></div></div>
  <div class="tbox"><h4>สร้างทริปใหม่</h4><div class="trow"><input class="tin" id="tpName" maxlength="40" placeholder="ตะลุยสายสีม่วง" aria-label="ชื่อทริป"><button type="button" class="primary" id="tpNew" style="flex:0 0 auto;min-height:48px">สร้าง</button></div><p class="small" style="margin:6px 0 0">คุณจะเป็นหัวหน้า ได้โค้ด 6 ตัวไว้ส่งให้เพื่อน</p></div>
  ${nickHTML}<p class="tmsg" id="tpMsg">${esc(msg || '')}</p>${pastHTML}`;
  }
}
export function gErrTxt(e) {
  return e && e.code === 'notfound'
    ? 'ไม่พบทริปนี้ เช็กโค้ดอีกครั้ง'
    : e && e.code === 'full'
      ? 'ทริปนี้เต็มแล้ว (12 คน)'
      : e && e.code === 'auth'
        ? 'ต้องเข้าสู่ระบบก่อน'
        : 'ทำรายการไม่สำเร็จ ลองใหม่';
}
export async function tpRun(fn) {
  if (tpBusy) return;
  tpBusy = true;
  document.querySelectorAll('#tripBody button').forEach((x) => (x.disabled = true));
  try {
    await fn();
  } catch (e) {
    renderTrip(gErrTxt(e));
  }
  tpBusy = false;
  document.querySelectorAll('#tripBody button').forEach((x) => (x.disabled = false));
}
export function enterGroup(id, txt) {
  S.group = id;
  S.joinCode = null;
  S.last = null;
  saveLocal();
  drawGroupUI();
  renderTrip();
  if (txt) toast(txt);
  followLeader();
  if (isLeader()) {
    $('rollLbl').textContent = 'แตะเพื่อทอย';
  }
}
export function openTrip() {
  renderTrip();
  showSheet('shTrip');
  Store.refreshGroups && Store.refreshGroups().catch(() => {});
}
export function onGroupsLoaded() {
  if (S.joinCode && ME.id) {
    if (GROUPS[S.joinCode]) {
      enterGroup(S.joinCode);
    } else if (!open.includes('shTrip')) {
      openTrip();
    }
  }
}

export function init() {
  syncT = 0;
  tpArm = null;
  tpBusy = false;
  $('tripBody').addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'tpNickSave') {
      const v = $('tpNick').value.trim().slice(0, 20);
      if (!v) return;
      S.nick = v;
      saveLocal();
      syncMe();
      toast('บันทึกชื่อเล่นแล้ว');
      return;
    }
    if (t.id === 'tpCopy') {
      copy(curG().id, 'คัดลอกโค้ดแล้ว ส่งให้เพื่อนได้เลย');
      return;
    }
    if (t.id === 'tpShare') {
      const g = curG(),
        url = shareUrl(g.id),
        text = `มาตะลุยกินด้วยกัน! ทริป "${g.name}" โค้ด ${g.id}`;
      if (navigator.share) navigator.share({ title: 'เต๋าทอย', text, url }).catch(() => {});
      else copy(text + ' ' + url, 'คัดลอกลิงก์ชวนแล้ว');
      return;
    }
    if (t.id === 'tpSolo') {
      S.group = null;
      saveLocal();
      drawGroupUI();
      renderTrip();
      $('rollLbl').textContent = 'แตะเพื่อทอย';
      toast('กลับมาเล่นคนเดียวแล้ว');
      return;
    }
    if (t.id === 'tpLeave') {
      if (tpArm !== 'leave') {
        tpArm = 'leave';
        renderTrip();
        setTimeout(() => {
          if (tpArm === 'leave') {
            tpArm = null;
            if (open.includes('shTrip')) renderTrip();
          }
        }, 4000);
        return;
      }
      tpArm = null;
      const id = S.group;
      tpRun(async () => {
        await Store.leaveGroup(id);
        delete GROUPS[id];
        S.group = null;
        saveLocal();
        drawGroupUI();
        renderTrip();
        $('rollLbl').textContent = 'แตะเพื่อทอย';
        toast('ออกจากทริปแล้ว');
      });
      return;
    }
    if (t.id === 'tpJoin') {
      const code = $('tpCode').value.trim();
      if (!code) {
        renderTrip('ใส่โค้ดทริปก่อน');
        return;
      }
      if ($('tpNick') && $('tpNick').value.trim()) S.nick = $('tpNick').value.trim().slice(0, 20);
      tpRun(async () => {
        const id = await Store.joinGroup(code, memberPayload());
        enterGroup(id, 'เข้าทริปแล้ว รอหัวหน้าทอยได้เลย');
      });
      return;
    }
    if (t.id === 'tpNew') {
      const name = $('tpName').value.trim() || 'ทริปตะลุยกิน';
      if ($('tpNick') && $('tpNick').value.trim()) S.nick = $('tpNick').value.trim().slice(0, 20);
      tpRun(async () => {
        const id = await Store.createGroup({ name, ...memberPayload() });
        enterGroup(id, 'สร้างทริปแล้ว ส่งโค้ด ' + id + ' ให้เพื่อน');
      });
      return;
    }
    if (t.dataset.use) {
      enterGroup(t.dataset.use, 'กลับมาเล่นทริปนี้แล้ว');
      return;
    }
  });
  $('tripBtn').addEventListener('click', openTrip);
  $('tripPill').addEventListener('click', openTrip);
  $('tripSet').addEventListener('click', () => {
    hideSheet('shSet');
    openTrip();
  });
  try {
    const q = new URLSearchParams(location.search).get('trip');
    if (q && /^[A-Za-z0-9-]{4,12}$/.test(q)) {
      S.joinCode = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
      saveLocal();
      history.replaceState(null, '', location.pathname);
    }
  } catch (e) {}
}
