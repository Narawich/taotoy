import { LBY } from '../data.js';
import { Store } from '@store';
import { $, PLACES, esc, online, set_PLACES } from '../core.js';
import { showSheet } from '../ui/sheets.js';
import { fm, shrink } from '../reviews/form.js';
import { ME } from '../account.js';
import { AR, STA_DB, arAll, arMsg, arRender, arSelect, dist, gps, mtxt } from './map.js';
import { drawAdmin, toast } from '../admin.js';
import { writeGate } from '../auth.js';
import { SIM_OK, normName, simName } from '../reviews/shops.js';

/* ปักร้านใหม่ */
export function arPinCancel(silent) {
  if (AR.pinMk && AR.map) AR.map.removeLayer(AR.pinMk);
  AR.pin = null;
  AR.pinMk = null;
  AR.photo = null;
  AR.dupOk = false;
  $('arAdd').hidden = false;
  if (!silent) $('arCard').hidden = true;
}
export function arPinCard(msg) {
  const c = $('arCard');
  c.hidden = false;
  c.innerHTML = `<h3>ปักร้านใหม่</h3><div class="meta">ลากหมุดแดงให้ตรงหน้าร้าน (ไม่เกิน 150 ม. จากตัวคุณ)${ME.admin ? ' · แอดมินปักแล้วขึ้นแผนที่ทันที' : ' · รีวิวต่อได้ทันที ร้านขึ้นให้คนอื่นเห็นหลังแอดมินตรวจ'}</div>
  <label>ชื่อร้าน<input type="text" id="apName" maxlength="80" placeholder="เช่น รถเข็นข้าวเหนียวหมูปิ้งหน้าซอย" value="${esc(AR.pinName || '')}"></label>
  ${AR.photo ? `<img class="pph" src="${esc(AR.photo.data)}" alt="รูปหน้าร้าน">` : ''}<button type="button" id="apPh" style="width:100%;margin-bottom:8px">${AR.photo ? 'เปลี่ยนรูปหน้าร้าน' : 'ถ่ายรูปหน้าร้าน (ไม่บังคับ)'}</button>
  <p class="tmsg" id="apMsg">${esc(msg || '')}</p><div class="row"><button type="button" id="apCancel">ยกเลิก</button><button type="button" class="primary" id="apGo">${ME.admin ? 'เพิ่มร้าน แล้วรีวิว' : 'บันทึก แล้วรีวิวต่อ'}</button></div>`;
  $('apName').oninput = (e) => {
    AR.pinName = e.target.value;
  };
  $('apPh').onclick = () => $('arFile').click();
  $('apCancel').onclick = () => {
    AR.pinName = '';
    arPinCancel();
  };
  $('apGo').onclick = arPinGo;
}
export async function arPinGo() {
  if (AR.busy || !AR.pin) return;
  const name = ($('apName').value || '').trim();
  if (name.length < 2) {
    arPinCard('ใส่ชื่อร้านก่อน');
    return;
  }
  const l = LBY[AR.lid],
    s = l.s[AR.i];
  if (!AR.dupOk) {
    // ร้านที่มีอยู่แล้ว (รวมร้านที่ปัก/รีวิวไว้กับสถานีอื่นในรัศมีนี้): ใกล้มาก หรือชื่อคล้ายกันในระยะ 120 ม.
    const nm = normName(name),
      cand = arAll()
        .map((p) => ({ p, d: dist(+p.lat, +p.lng, AR.pin.lat, AR.pin.lng) }))
        .filter(({ p, d }) => (p.src !== 'rv' && d < 30) || (d < 120 && simName(normName(p.name), nm) >= SIM_OK))
        .sort((a, b) => a.d - b.d),
      near = cand[0] && cand[0].p;
    if (near) {
      const c = $('arCard');
      c.innerHTML = `<h3>ใช่ร้านนี้ไหม?</h3><div class="meta">ใกล้ ๆ หมุดของคุณมีร้านนี้ในแผนที่อยู่แล้ว</div><p style="font:500 18px Mitr,sans-serif;margin:6px 0 12px">${esc(near.name)}</p><div class="row"><button type="button" class="primary" id="dpYes">ใช่ รีวิวร้านนี้</button><button type="button" id="dpNo">ไม่ใช่ ปักเป็นร้านใหม่</button></div>`;
      $('dpYes').onclick = () => {
        AR.pinName = '';
        arPinCancel(true);
        arSelect(near.id);
        writeGate(AR.lid, AR.i, { id: near.id, name: near.name, lat: +near.lat, lng: +near.lng });
      };
      $('dpNo').onclick = () => {
        AR.dupOk = true;
        arPinCard();
        arPinGo();
      };
      return;
    }
  }
  AR.busy = true;
  $('apGo').disabled = true;
  $('apMsg').textContent = 'กำลังส่ง...';
  try {
    let photo = null;
    if (AR.photo) {
      photo = await Store.uploadPhoto(AR.photo.blob);
    }
    const id =
      'u:' +
      Array.from(
        crypto.getRandomValues(new Uint8Array(10)),
        (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]
      ).join('');
    const p = {
      id,
      name: name.slice(0, 80),
      lat: +AR.pin.lat.toFixed(6),
      lng: +AR.pin.lng.toFixed(6),
      line: AR.lid,
      code: s.c,
      photo,
    };
    await Store.addPlace(p);
    if (!PLACES.some((x) => x.id === id))
      set_PLACES([{ ...p, status: ME.admin ? 'approved' : 'pending', by: ME.id, ts: Date.now() }, ...PLACES]);
    AR.pinName = '';
    arPinCancel(true);
    AR.sel = id;
    arRender();
    drawAdmin();
    toast(ME.admin ? 'เพิ่มร้านแล้ว' : 'ส่งร้านให้แอดมินตรวจแล้ว รีวิวต่อได้เลย');
    writeGate(AR.lid, AR.i, { id, name: p.name, lat: p.lat, lng: p.lng });
  } catch (e) {
    arPinCard(
      e && e.code === 'nogeo'
        ? 'สถานีนี้ยังไม่มีพิกัดยืนยัน รอแอดมินตั้งพิกัดก่อน'
        : e && e.code === 'far'
          ? 'ร้านต้องอยู่ไม่เกิน 1.5 กม. จากสถานี'
          : e && e.code === 'limit'
            ? 'ปักร้านใหม่ได้วันละ 3 ร้าน'
            : e && e.code === 'auth'
              ? 'ต้องเข้าสู่ระบบก่อน'
              : 'ส่งไม่สำเร็จ ลองใหม่'
    );
  }
  AR.busy = false;
}
export function drawFPlace() {
  const el = $('fPlace');
  if (!fm.place) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML = `<span>ร้านในแผนที่:</span><b>${esc(fm.place.name)}</b><button type="button" id="fpX">ไม่ผูก</button>`;
  $('fpX').onclick = () => {
    fm.place = null;
    drawFPlace();
  };
}

export function init() {
  $('arAdd').addEventListener('click', async () => {
    if (!AR.map) return;
    if (Store.canSignIn && !ME.id) {
      showSheet('shLogin');
      return;
    }
    if (!Store.addPlace || (!online && Store.name === 'claude')) {
      toast('ต้องออนไลน์และเข้าสู่ระบบก่อนปักร้าน');
      return;
    }
    if (!ME.admin && PLACES.filter((p) => p.by === ME.id && Date.now() - (p.ts || 0) < 86400e3).length >= 3) {
      toast('ปักร้านใหม่ได้วันละ 3 ร้าน');
      return;
    }
    const sgk = AR.lid + ':' + LBY[AR.lid].s[AR.i].c;
    if (!ME.admin && Store.name === 'supabase' && !STA_DB[sgk]) {
      toast('สถานีนี้ยังไม่มีพิกัดยืนยัน รอแอดมินตั้งพิกัดก่อนถึงจะปักร้านใหม่ได้');
      return;
    }
    const sg = STA_DB[sgk] || AR.geo;
    arMsg('กำลังหาตำแหน่งของคุณ...');
    let me = null;
    try {
      me = await gps();
    } catch (e) {}
    arMsg('');
    if (!me) {
      if (!ME.admin) {
        toast('ต้องเปิดตำแหน่ง (GPS) เพื่อยืนยันว่าอยู่ที่ร้านจริง');
        return;
      }
      const c = AR.map.getCenter();
      me = [c.lat, c.lng];
    }
    AR.me = me;
    if (!ME.admin && sg && dist(sg[0], sg[1], me[0], me[1]) > 1000) {
      arRender();
      toast(`คุณอยู่ห่างสถานี ${mtxt(dist(sg[0], sg[1], me[0], me[1]))} ปักได้เมื่ออยู่รอบสถานี (ไม่เกิน 1 กม.)`);
      return;
    }
    const LF = window.L;
    AR.pin = { lat: me[0], lng: me[1], gps: me };
    AR.dupOk = false;
    AR.photo = null;
    $('arAdd').hidden = true;
    arRender();
    AR.pinMk = LF.marker(me, {
      draggable: true,
      zIndexOffset: 2000,
      icon: LF.divIcon({
        className: '',
        iconSize: [0, 0],
        html: `<svg class="pinmk" viewBox="0 0 30 42" width="30" height="42" style="transform:translate(-50%,-100%)"><path d="M15 41C15 41 2 25 2 15a13 13 0 0 1 26 0c0 10-13 26-13 26z" fill="#e4002b" stroke="#fff" stroke-width="2"/><circle cx="15" cy="15" r="5" fill="#fff"/></svg>`,
      }),
    }).addTo(AR.map);
    AR.pinMk.on('dragend', () => {
      const p = AR.pinMk.getLatLng();
      if (
        !ME.admin &&
        (dist(p.lat, p.lng, AR.pin.gps[0], AR.pin.gps[1]) > 150 || (sg && dist(p.lat, p.lng, sg[0], sg[1]) > 1500))
      ) {
        AR.pinMk.setLatLng([AR.pin.lat, AR.pin.lng]);
        toast('ลากได้ไม่เกิน 150 ม. จากตำแหน่งที่คุณอยู่');
        return;
      }
      AR.pin.lat = p.lat;
      AR.pin.lng = p.lng;
    });
    AR.map.setView(me, 18);
    arPinCard();
  });
  $('arFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !AR.pin) return;
    try {
      AR.photo = await shrink(f, 1200, 0.8);
      arPinCard();
    } catch (err) {
      arPinCard('เปิดรูปนี้ไม่ได้ ลองรูปอื่น');
    }
  });
}
