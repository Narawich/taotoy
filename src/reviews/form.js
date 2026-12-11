import { COLS, LBY, LINES, TAGS } from '../data.js';
import { Store } from '@store';
import { $, S, esc, isToday, online, reviews } from '../core.js';
import { hideSheet, open, showSheet } from '../ui/sheets.js';
import { baht, drawMission, showNeg, wallet } from '../rail/dock.js';
import { openStation } from '../station.js';
import { putReview } from './data.js';
import { KIND2CAT, drawCat } from './wall.js';
import { compressVideo } from '../clip/export.js';
import { ME } from '../account.js';
import { STA_DB, arRefresh, areaOpen, dist, geoKnown } from '../area/map.js';
import { drawFPlace } from '../area/pin.js';
import { drawHere } from '../shop.js';
import { moderateReview } from '../admin.js';

export let fm;

export const ppOf = (r) =>
  r.price == null ? null : r.pm === 'total' ? Math.round(r.price / Math.max(1, +r.ppl || 1)) : +r.price;
export const billOf = (r) => (r.price == null ? 0 : r.pm === 'total' ? +r.price : +r.price * Math.max(1, +r.ppl || 1));
export function priceTxt(r) {
  if (r.price == null) return '';
  const pp = ppOf(r);
  return r.pm === 'total'
    ? `รวม ${(+r.price).toLocaleString('th-TH')} ฿ (${r.ppl || 1} คน) · ~${pp.toLocaleString('th-TH')} ฿/คน`
    : `~${pp.toLocaleString('th-TH')} ฿/คน`;
}
export function drawPM() {
  $('fPMode')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === fm.pm)));
  $('fPplWrap').style.display = fm.pm === 'total' ? '' : 'none';
  $('fQuick').style.display = fm.pm === 'pp' ? '' : 'none';
  const v = $('fPrice').value,
    n = Math.max(1, +$('fPpl').value || 1);
  let h =
    fm.pm === 'total' && v !== ''
      ? `เฉลี่ยคนละ ~${Math.round(+v / n).toLocaleString('th-TH')} ฿`
      : fm.pm === 'pp'
        ? 'ไม่ต้องเป๊ะ กรอกประมาณหรือแตะตัวเลือกด่วนได้'
        : '';
  const w = wallet(),
    old = reviews.find((x) => x.id === fm.id);
  if (w && (!old || isToday(old.ts)) && v !== '') {
    const pp = fm.pm === 'total' ? +v / n : +v,
      after = w.rem + (old ? ppOf(old) || 0 : 0) - pp;
    h += ` · งบเหลือหลังร้านนี้ ${baht(after)}${after < 0 ? ' (ติดลบ!)' : ''}`;
    $('fPHint').style.color = after < 0 ? '#e4002b' : '';
  } else $('fPHint').style.color = '';
  $('fPHint').textContent = h;
}
export function fillSt(lid, code) {
  $('fSt').innerHTML = LBY[lid].s
    .map((s) => `<option value="${esc(s.c)}"${s.c === code ? ' selected' : ''}>${esc(s.c + ' ' + s.t)}</option>`)
    .join('');
}
export function drawStars() {
  $('fStars').innerHTML = [1, 2, 3, 4, 5]
    .map(
      (i) => `<button type="button" data-v="${i}" class="${i <= fm.stars ? 'on' : ''}" aria-label="${i} ดาว">★</button>`
    )
    .join('');
}
export function drawTags() {
  $('fTags').innerHTML = TAGS.map(
    (t) => `<button type="button" data-v="${esc(t)}" aria-pressed="${fm.tags.includes(t)}">${esc(t)}</button>`
  ).join('');
}
export function drawCols() {
  $('fCol').innerHTML = COLS.map(
    (c) =>
      `<button type="button" style="--pc:${c}" data-v="${c}" aria-pressed="${fm.col === c}" aria-label="สีโพสต์อิท"></button>`
  ).join('');
}
/* วิดีโอสั้นในรีวิว: ตัดเหลือไม่เกิน 6 วิ ย่อเป็น 960px แล้วอัปโหลด · โชว์ในคลิปแบบแผนที่ตอนตัวละครเดินถึงร้าน */
export const VMAX = 6;
export function drawVid() {
  const b = $('fVid');
  if (!b) return;
  if (fm.vbusy) {
    b.innerHTML = `<div class="vadd" aria-live="polite"><b>⏳</b><span>${esc(fm.vbusy)}</span></div>`;
    return;
  }
  if (fm.vtrim) {
    const T = fm.vtrim;
    b.innerHTML = `<div class="vtrim"><video id="fVtPrev" playsinline muted autoplay src="${T.url}"></video><input type="range" id="fVtR" min="0" max="${Math.max(0, T.dur - VMAX).toFixed(1)}" step="0.1" value="${T.start}" aria-label="เลือกช่วงวิดีโอ"><div class="small">วิดีโอยาว ${Math.round(T.dur)} วิ เลื่อนเลือกช่วง ${VMAX} วิที่อยากใช้ · เริ่มที่ <span id="fVtS">${T.start.toFixed(1)}</span> วิ</div><div class="row" style="margin-top:8px"><button type="button" id="fVtNo">ยกเลิก</button><button type="button" class="primary" id="fVtGo">ใช้ช่วงนี้</button></div></div>`;
    const v = $('fVtPrev');
    v.addEventListener('loadedmetadata', () => {
      try {
        v.currentTime = T.start;
      } catch (e) {}
    });
    v.addEventListener('timeupdate', () => {
      if (v.currentTime > T.start + VMAX || v.currentTime < T.start - 0.3) {
        try {
          v.currentTime = T.start;
        } catch (e) {}
      }
    });
    $('fVtR').addEventListener('input', (e) => {
      T.start = +e.target.value;
      $('fVtS').textContent = T.start.toFixed(1);
      try {
        v.currentTime = T.start;
        v.play().catch(() => {});
      } catch (err) {}
    });
    $('fVtNo').onclick = () => {
      URL.revokeObjectURL(T.url);
      fm.vtrim = null;
      drawVid();
    };
    $('fVtGo').onclick = () => {
      const t = fm.vtrim;
      fm.vtrim = null;
      URL.revokeObjectURL(t.url);
      vidProcess(t.file, t.start, VMAX);
    };
    return;
  }
  if (fm.video) {
    b.innerHTML = `<div class="vprev"><video src="${esc(fm.video)}" muted loop playsinline autoplay preload="metadata"></video><button type="button" id="fVidDel" aria-label="ลบวิดีโอ">×</button></div><div class="small">วิดีโอนี้จะโผล่ในคลิปแบบแผนที่ตอนเดินถึงร้าน</div>`;
    $('fVidDel').onclick = () => {
      fm.video = null;
      drawVid();
    };
    return;
  }
  b.innerHTML = `<label class="vadd" for="fVidFile"><b>🎬</b><span>แนบวิดีโอสั้น (ไม่เกิน ${VMAX} วิ)<br><small>จะโผล่ในคลิปแบบแผนที่ตอนเดินถึงร้าน</small></span></label>`;
}
export function vidDur(file) {
  return new Promise((res) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    const u = URL.createObjectURL(file);
    const fin = (d) => {
      URL.revokeObjectURL(u);
      res(d);
    };
    const to = setTimeout(() => fin(0), 10000);
    v.onloadedmetadata = () => {
      clearTimeout(to);
      fin(isFinite(v.duration) ? v.duration : 0);
    };
    v.onerror = () => {
      clearTimeout(to);
      fin(0);
    };
    v.src = u;
  });
}
export async function vidProcess(file, start, dur) {
  if (!Store.uploadVideo || (Store.canSignIn && !ME.id)) {
    $('fUp').textContent = Store.canSignIn ? 'ต้องเข้าสู่ระบบก่อนแนบวิดีโอ (ตั้งค่า > บัญชี)' : 'โหมดนี้แนบวิดีโอไม่ได้';
    return;
  }
  fm.vbusy = 'กำลังย่อวิดีโอ...';
  drawVid();
  try {
    let blob = null;
    try {
      blob = await compressVideo(file, start, dur, (p) => {
        fm.vbusy = `กำลังย่อวิดีโอ ${Math.round(p * 100)}%`;
        drawVid();
      });
    } catch (e) {
      console.warn('compressVideo', (e && e.message) || e);
      blob = null;
    }
    if (!blob) {
      if (file.size <= 8e6 && /mp4|quicktime/.test(file.type)) blob = file;
      else throw { code: 'unsupported' };
    }
    fm.vbusy = 'กำลังอัปโหลดวิดีโอ...';
    drawVid();
    const url = await Store.uploadVideo(blob);
    if (!url) throw { code: 'upload' };
    fm.video = url;
    $('fUp').textContent = '';
  } catch (err) {
    $('fUp').textContent =
      err && err.code === 'auth'
        ? 'ต้องเข้าสู่ระบบก่อน (ตั้งค่า > บัญชี)'
        : err && err.code === 'unsupported'
          ? 'เครื่องนี้ย่อวิดีโอไม่ได้ ลองวิดีโอที่สั้นกว่านี้ (ไม่เกิน 8 MB)'
          : 'อัปโหลดวิดีโอไม่สำเร็จ ลองใหม่';
  }
  fm.vbusy = null;
  drawVid();
}
export function drawThumbs() {
  $('fThumbs').innerHTML =
    fm.photos
      .map(
        (u, i) =>
          `<div><img src="${esc(u)}" alt=""><button type="button" data-i="${i}" aria-label="ลบรูป">×</button></div>`
      )
      .join('') +
    (fm.photos.length < 4 ? `<label class="addph" for="fFile">+ เพิ่มรูป<br>${fm.photos.length}/4</label>` : '');
}
export function shrink(file, max, q) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)),
        cv = document.createElement('canvas');
      cv.width = Math.round(im.width * k);
      cv.height = Math.round(im.height * k);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(u);
      cv.toBlob((b) => (b ? res({ blob: b, data: cv.toDataURL('image/jpeg', q) }) : rej()), 'image/jpeg', q);
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      rej();
    };
    im.src = u;
  });
}
export function openForm(r, lid, i, place) {
  lid = r?.line || lid;
  const st = r ? r.code : LBY[lid].s[i].c;
  fm = {
    stars: r?.stars || 0,
    tags: [...(r?.tags || [])],
    col: r?.color || COLS[Math.floor(Math.random() * COLS.length)],
    photos: [...(r?.photos || [])],
    id: r?.id || null,
    pm: r?.pm || 'pp',
    video: r?.video || null,
    vtrim: null,
    vbusy: null,
  };
  $('fmTitle').textContent = r ? 'แก้ไขรีวิว' : 'รีวิว สถานี' + LBY[lid].s.find((x) => x.c === st).t;
  $('fmSub').textContent =
    !r && S.mission && lid === S.line && i === S.pos ? `ภารกิจ: ${S.mission.m} · งบ ${S.mission.b} ฿` : LBY[lid].name;
  fm.place = r ? (r.place ? { id: r.place, name: r.shop, lat: r.plat, lng: r.plng } : null) : place || null;
  drawFPlace();
  fm.cat = r ? r.cat || null : (place && KIND2CAT[place.kind]) || null;
  drawCat();
  $('fSug').hidden = true;
  fm.here = r ? !!r.here : false;
  drawHere();
  $('fLine').value = lid;
  fillSt(lid, st);
  $('fShop').value = r?.shop || (place ? place.name : '');
  $('fMenu').value = r?.menu || '';
  $('fPrice').value = r?.price ?? '';
  $('fPpl').value = r?.ppl || 1;
  $('fExit').value = r?.exit || '';
  $('fWalk').value = r?.walk ?? '';
  $('fNote').value = r?.note || '';
  $('fUp').textContent = '';
  drawStars();
  drawTags();
  drawThumbs();
  drawVid();
  drawPM();
  showSheet('shForm');
  $('shForm').querySelector('.sb').scrollTop = 0;
}

export function init() {
  /* review form */
  fm = { stars: 0, tags: [], col: COLS[0], photos: [], id: null, pm: 'pp' };
  $('fPMode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      fm.pm = b.dataset.v;
      drawPM();
    }
  });
  $('fQuick').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      $('fPrice').value = b.dataset.v;
      drawPM();
    }
  });
  $('fPrice').addEventListener('input', drawPM);
  $('fPpl').addEventListener('input', drawPM);
  $('fLine').innerHTML = LINES.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('');
  $('fLine').addEventListener('change', () => fillSt($('fLine').value));
  $('fStars').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      fm.stars = +b.dataset.v;
      drawStars();
    }
  });
  $('fTags').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = b.dataset.v;
    fm.tags = fm.tags.includes(t) ? fm.tags.filter((x) => x !== t) : [...fm.tags, t];
    drawTags();
  });
  $('fVidFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f || fm.vbusy) return;
    const d = await vidDur(f);
    if (d > VMAX + 0.3) {
      fm.vtrim = { file: f, url: URL.createObjectURL(f), dur: d, start: 0 };
      drawVid();
    } else vidProcess(f, 0, d || VMAX);
  });
  $('fThumbs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) {
      fm.photos.splice(+b.dataset.i, 1);
      drawThumbs();
    }
  });
  $('fFile').addEventListener('change', async (e) => {
    const files = [...e.target.files].slice(0, 4 - fm.photos.length);
    e.target.value = '';
    for (const f of files) {
      $('fUp').textContent = 'กำลังอัปโหลดรูป...';
      try {
        let url = null;
        if (online) {
          const r = await shrink(f, 1400, 0.82);
          url = await Store.uploadPhoto(r.blob);
        }
        if (!url) {
          const r = await shrink(f, 520, 0.7);
          url = r.data;
        }
        fm.photos.push(url);
        $('fUp').textContent = '';
      } catch (err) {
        $('fUp').textContent = err && err.code === 'auth' ? 'ต้องเข้าสู่ระบบก่อน (ตั้งค่า > บัญชี)' : 'อัปโหลดรูปไม่สำเร็จ ลองใหม่';
      }
      drawThumbs();
    }
  });
  $('shForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (fm.vbusy || fm.vtrim) {
      $('fUp').textContent = fm.vbusy ? 'รอวิดีโออัปโหลดเสร็จก่อน' : 'กด "ใช้ช่วงนี้" หรือยกเลิกวิดีโอก่อน';
      return;
    }
    const lid = $('fLine').value,
      code = $('fSt').value,
      st = LBY[lid].s.find((x) => x.c === code),
      old = reviews.find((x) => x.id === fm.id);
    // รีวิวใหม่ที่ยังไม่ได้กดยืนยัน: ถ้าเคยอนุญาตตำแหน่งไว้แล้ว เช็กให้เงียบ ๆ (ไม่เด้งถาม)
    // อยู่รอบสถานี/ร้านจริง = ได้ป้าย ✓ ไปจริง · ไม่ใช่ = ขึ้นเป็น "รีวิวย้อนหลัง"
    if (!old && !fm.here) {
      $('fSave').disabled = true;
      fm.here = await quietHere(lid, code, fm.place);
      $('fSave').disabled = false;
    }
    const r = {
      by: old ? old.by || null : ME.id,
      id: fm.id || 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      line: lid,
      code,
      st: st.t,
      stEn: st.e,
      shop: $('fShop').value.trim(),
      menu: $('fMenu').value.trim(),
      price: $('fPrice').value === '' ? null : +$('fPrice').value,
      pm: fm.pm,
      ppl: fm.pm === 'total' ? Math.max(1, +$('fPpl').value || 1) : null,
      exit: $('fExit').value.trim(),
      walk: $('fWalk').value === '' ? null : +$('fWalk').value,
      stars: fm.stars,
      tags: fm.tags,
      note: $('fNote').value.trim(),
      color: fm.col,
      photos: fm.photos,
      video: fm.video || null,
      cat: fm.cat || null,
      here: !!fm.here,
      place: fm.place ? fm.place.id : null,
      plat: fm.place ? fm.place.lat : null,
      plng: fm.place ? fm.place.lng : null,
      mission: old ? old.mission : S.mission ? S.mission.m : '',
      r: old ? old.r : Math.round((Math.random() * 4 - 2) * 10) / 10,
      ts: old ? old.ts : Date.now(),
    };
    const w0 = wallet(),
      before = w0 ? w0.rem : null,
      after = w0 && isToday(r.ts) ? before + (old && isToday(old.ts) ? ppOf(old) || 0 : 0) - (ppOf(r) || 0) : null;
    $('fSave').disabled = true;
    try {
      await putReview(r);
      moderateReview(r);
      if (before != null && after != null && after < 0 && after < before) setTimeout(() => showNeg(after, w0.b), 350);
      drawMission();
      hideSheet('shForm');
      if (areaOpen()) {
        arRefresh(r.place);
      } else if (!open.includes('shSt') && !open.includes('shRv')) openStation(lid, LBY[lid].s.indexOf(st));
    } catch (err) {
      $('fUp').textContent = err && err.code === 'auth' ? 'ต้องเข้าสู่ระบบก่อนโพสต์ (ตั้งค่า > บัญชี)' : 'บันทึกไม่สำเร็จ ลองใหม่';
    }
    $('fSave').disabled = false;
  });
}

export async function quietHere(lid, code, place) {
  try {
    if (!navigator.geolocation || !navigator.permissions) return false;
    const pm = await navigator.permissions.query({ name: 'geolocation' });
    if (pm.state !== 'granted') return false;
    const me = await new Promise((res, rej) =>
      navigator.geolocation.getCurrentPosition((p) => res([p.coords.latitude, p.coords.longitude]), rej, {
        // ตำแหน่งคร่าว ๆ ก็พอ (รัศมี 1.5 กม.) ได้เร็วกว่า GPS ละเอียด · ไม่ใช้ค่าเก่าที่แคชไว้
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 0,
      })
    );
    const g = STA_DB[lid + ':' + code] || geoKnown(lid, code);
    if (place && place.lat != null && dist(me[0], me[1], +place.lat, +place.lng) <= 300) return true;
    return !!g && dist(g[0], g[1], me[0], me[1]) <= 1500;
  } catch (e) {
    return false;
  }
}
