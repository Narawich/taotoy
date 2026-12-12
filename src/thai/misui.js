/* หน้าภารกิจจากเต๋า: หลังทอยได้จังหวัด → ดูภารกิจ 3 ข้อ → รับภารกิจ / ทอยใหม่ · แถบภารกิจที่รับไว้บนแผนที่ */
import { $, esc } from '../core.js';
import { hideSheet, showSheet } from '../ui/sheets.js';
import { toast } from '../admin.js';
import { PBY } from './data.js';
import { getActive, makeMissions, setActive } from './mission.js';
import { openEditor } from './editor.js';

let offer = null;
let rerollFn = null;
export const setReroll = (f) => (rerollFn = f);

const li = (m, k) =>
  `<li><span class="mnum" aria-hidden="true">${k + 1}</span><span>${esc(m.t)}${m.auto ? '<small>แอปเช็กให้จากทริปที่บันทึก</small>' : ''}</span></li>`;

export function drawActive() {
  const a = getActive(),
    el = $('thAct');
  el.hidden = !a;
  if (!a) return;
  el.innerHTML = `<span class="tai">ภารกิจ</span><span class="tat"><b>${esc(PBY[a.prov].th)}</b><small>${a.items.length} ข้อ · ไปแล้วบันทึกทริปเพื่อเก็บภารกิจ</small></span><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>`;
}

/* เปิดหลังทอยเต๋า: เสนอภารกิจของจังหวัดนั้น */
export async function offerMissions(id) {
  const p = PBY[id];
  if (!p) return;
  $('msSub').textContent = 'ภารกิจจากเต๋า';
  $('msTitle').textContent = p.th;
  $('msList').innerHTML = '<li class="small">กำลังสุ่มภารกิจ...</li>';
  $('msNote').textContent = '';
  $('msBar').innerHTML = '';
  showSheet('shThMis');
  offer = { prov: id, items: await makeMissions(id), ts: Date.now() };
  const cur = getActive();
  $('msList').innerHTML = offer.items.map(li).join('');
  $('msNote').textContent =
    cur && cur.prov !== id
      ? `รับภารกิจนี้แล้ว ภารกิจ${PBY[cur.prov].th}ที่รับไว้จะถูกแทนที่`
      : 'ไปเที่ยวจริงแล้วบันทึกทริปจังหวัดนี้ ภารกิจจะติดไปกับทริป ทำครบได้ตราทองในพาสปอร์ต';
  $('msBar').innerHTML =
    '<button type="button" id="msReroll">ทอยใหม่</button><button type="button" class="primary" id="msTake">รับภารกิจนี้</button>';
  $('msTake').onclick = () => {
    setActive(offer);
    drawActive();
    hideSheet('shThMis');
    toast(`รับภารกิจ${PBY[id].th}แล้ว ไปเที่ยวกันเลย!`);
  };
  $('msReroll').onclick = () => {
    hideSheet('shThMis');
    rerollFn && rerollFn();
  };
}

/* แตะแถบภารกิจที่รับไว้ */
function showActive() {
  const a = getActive();
  if (!a) return;
  $('msSub').textContent = 'ภารกิจที่รับไว้';
  $('msTitle').textContent = PBY[a.prov].th;
  $('msList').innerHTML = a.items.map(li).join('');
  $('msNote').textContent = 'บันทึกทริปจังหวัดนี้แล้วติ๊กภารกิจที่ทำได้ในฟอร์ม ข้อที่แอปเช็กได้จะติ๊กให้เอง';
  $('msBar').innerHTML =
    '<button type="button" class="danger" id="msDrop">ยกเลิกภารกิจ</button><button type="button" class="primary" id="msWrite">บันทึกทริปนี้</button>';
  $('msDrop').onclick = () => {
    if (!confirm('ยกเลิกภารกิจนี้?')) return;
    setActive(null);
    drawActive();
    hideSheet('shThMis');
  };
  $('msWrite').onclick = () => {
    hideSheet('shThMis');
    openEditor({ to: a.prov });
  };
  showSheet('shThMis');
}

export function init() {
  $('thAct').addEventListener('click', showActive);
  drawActive();
}
