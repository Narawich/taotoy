import { LBY } from './data.js';
import { Store } from '@store';
import { $, PLACES, beep, esc, okUrl, online, reviews, view } from './core.js';
import { hideSheet, open, showSheet } from './ui/sheets.js';
import { renderStWall } from './station.js';
import { fm } from './reviews/form.js';
import { CATBY, CLD, KIND2CAT, catSvg, drawCat } from './reviews/wall.js';
import {
  MERGES,
  SIM_OK,
  groupForPlace,
  groupShops,
  normName,
  openOne,
  renderWall,
  setMerges,
  revsAll,
  shopAgg,
  simName,
} from './reviews/shops.js';
import { isBack, parseMenus } from './reviews/menu.js';
import { ME, maskName, nameCache, whoRefresh } from './account.js';
import {
  AR,
  STA_DB,
  arRender,
  dist,
  geoKnown,
  gps,
  lsGet,
  mtxt,
  nearStations,
  openArea,
  stationGeo,
} from './area/map.js';
import { drawFPlace } from './area/pin.js';
import { toast } from './admin.js';
import { writeGate } from './auth.js';

export let SHOP, sugT;

/* หน้าร้าน: รวมรีวิวทุกคน */
export const STC = {};
export async function stationRevs(line, code) {
  const k = line + ':' + code;
  let list = reviews.filter((r) => r.line === line && r.code === code);
  if (online && Store.pageReviews) {
    try {
      if (!STC[k] || Date.now() - STC[k].ts > 60e3)
        STC[k] = { ts: Date.now(), list: await Store.pageReviews({ line, code, q: '', offset: 0, limit: 300 }) };
    } catch (e) {}
  }
  const m = new Map();
  [...(STC[k] ? STC[k].list : []), ...list].forEach((r) => m.set(r.id, reviews.find((x) => x.id === r.id) || r));
  return [...m.values()];
}
export async function openShop(g) {
  SHOP = { id: g.id, place: g.place, name: g.name, line: g.line, code: g.code, g };
  renderShop(true);
  showSheet('shShop');
  loadLikes(g.line).then(() => {
    if (SHOP && SHOP.id === g.id) renderShop();
  });
  const list = await stationRevs(g.line, g.code);
  if (!SHOP || SHOP.id !== g.id) return;
  const gs = groupShops(list),
    ng =
      gs.find((x) => x.id === g.id) ||
      (g.place && gs.find((x) => x.place === g.place)) ||
      gs.find((x) => simName(normName(x.name), normName(g.name)) >= SIM_OK);
  if (ng) SHOP.g = ng;
  renderShop();
}
export function openShopPlace(p, line, code) {
  let g0 = groupForPlace(p, line, code);
  // ร้านนี้เคยรีวิวจากสถานีอื่น: เปิดหน้าร้านในนามสถานีนี้ (รีวิวใหม่นับสถานีที่ไปจริง) แต่โชว์รีวิวรวมทุกสถานี
  if (g0 && (g0.line !== line || g0.code !== code))
    g0 = {
      ...g0,
      line,
      code,
      st: LBY[line].s.find((x) => x.c === code).t,
      revs: [],
      place: g0.place || p.id,
      plat: g0.plat != null ? g0.plat : p.lat,
      plng: g0.plng != null ? g0.plng : p.lng,
    };
  const g = g0 || {
    id: p.id,
    place: p.id,
    name: p.name,
    line,
    code,
    st: LBY[line].s.find((x) => x.c === code).t,
    revs: [],
    plat: p.lat,
    plng: p.lng,
  };
  if (!g.place) {
    g.place = p.id;
  }
  openShop(g);
}
export function renderShop(loading) {
  if (!SHOP) return;
  const g = SHOP.g,
    l = LBY[g.line],
    a = shopAgg(g),
    rs = revsAll(g),
    c = CATBY[a.cat] || CATBY.other,
    alias = Object.keys(g.names || {}).filter((n) => n !== g.name),
    ns = g.plat != null ? nearStations(+g.plat, +g.plng, 1500, 3) : [];
  $('shpTtl').textContent = g.name;
  $('shpSub').textContent = `สถานี${g.st} · ${l.name}`;
  $('shpBody').innerHTML =
    `<div class="shpcov" style="--g1:${c.g[0]};--g2:${c.g[1]}">${a.photos[0] ? `<img src="${esc(a.photos[0])}" alt="">` : catSvg(c, 'ill')}${CLD}</div>${ns.length > 1 || (ns[0] && ns[0].t !== g.st) ? `<p class="shpnames">ใกล้สถานี: ${ns.map((x) => `${esc(x.t)} ${mtxt(x.d)}`).join(' · ')}</p>` : ''}${alias.length ? `<p class="shpnames">ชื่อที่คนรีวิวใช้ด้วย: ${alias.slice(0, 4).map(esc).join(', ')}</p>` : ''}
  <div class="shpk"><div><b>${a.avg ? '★ ' + a.avg.toFixed(1) : '—'}</b><span>ดาวเฉลี่ย</span></div><div><b>${a.pp != null ? '~' + Math.round(a.pp) : '—'}</b><span>${a.pp != null && a.min !== a.max ? `฿/คน (${Math.round(a.min)}–${Math.round(a.max)})` : '฿ ต่อคน'}</span></div><div><b>${a.n}</b><span>รีวิว · ${a.people} คน${rs.filter((r) => r.here).length ? ` · ไปจริง ${new Set(rs.filter((r) => r.here).map((r) => r.by || r.id)).size}` : ''}</span></div></div>
  <div class="row2" style="gap:8px;display:flex;margin-bottom:8px">${(() => {
    const li = likeInfo(g);
    return `<button type="button" class="likebtn" id="shpLike" aria-pressed="${li.me}">${li.me ? '♥ ถูกใจแล้ว' : '♡ ถูกใจร้านนี้'} · ${li.n}</button>`;
  })()}</div><div class="row2" style="gap:8px;display:flex"><button type="button" class="primary" id="shpRv" style="flex:1">รีวิวร้านนี้</button>${g.plat != null || g.place ? `<button type="button" id="shpMap" style="flex:1">ดูในแผนที่</button>` : ''}</div>
  ${ME.admin && !loading ? `<div style="margin-top:8px"><button type="button" id="shpMerge" style="width:100%;min-height:40px;font-size:14px">แอดมิน: รวมร้านนี้กับร้านอื่นในสถานีเดียวกัน</button><div id="shpMergeBox"></div></div>` : ''}
  ${a.menus.length ? `<div class="shpsec">เมนูที่คนสั่ง</div><ul class="shpmenu">${a.menus.map((m) => `<li>${esc(m.name)}<span>${m.n > 1 ? 'สั่ง ' + m.n + ' ครั้ง' : '1 ครั้ง'}</span></li>`).join('')}</ul>` : ''}
  ${a.photos.length > 1 ? `<div class="shpsec">รูปจากคนรีวิว</div><div class="shpph">${a.photos.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>` : ''}
  <div class="shpsec">รีวิวทั้งหมด${loading ? ' · กำลังโหลด...' : ''}</div><div class="rvgrid" id="shpWall">${rs.length ? rs.map((r) => revMini(r, g)).join('') : '<div class="empty">ยังไม่มีรีวิว เป็นคนแรกเลย</div>'}</div>`;
  $('shpRv').onclick = () => {
    const pl = g.place ? { id: g.place, name: g.pname || g.name, lat: g.plat, lng: g.plng } : null;
    const i = l.s.findIndex((x) => x.c === g.code);
    if (pl && pl.lat != null) writeGate(g.line, i, pl);
    else {
      writeGate(g.line, i, null, { manual: true });
      setTimeout(() => {
        if (open.includes('shForm') && !$('fShop').value) {
          $('fShop').value = g.name;
          if (a.cat && !fm.cat) {
            fm.cat = a.cat;
            drawCat();
          }
        }
      }, 350);
    }
  };
  $('shpLike').onclick = () => toggleLike(SHOP.g);
  const mg = $('shpMerge');
  if (mg)
    mg.onclick = async () => {
      const list = await stationRevs(g.line, g.code),
        others = groupShops(list).filter((x) => x.id !== g.id);
      const box = $('shpMergeBox');
      box.innerHTML = others.length
        ? `<p class="small" style="margin:8px 0 6px">เลือกร้านที่เป็นร้านเดียวกับ "${esc(g.name)}" (รีวิวทั้งหมดจะรวมไว้ที่ร้านที่เลือก):</p>` +
          others
            .map(
              (o, i) =>
                `<button type="button" data-mg="${i}" style="width:100%;min-height:40px;margin-bottom:6px;text-align:left;padding:0 12px">${esc(o.name)} · ${o.revs.length} รีวิว</button>`
            )
            .join('')
        : '<p class="small">สถานีนี้ไม่มีร้านอื่นให้รวม</p>';
      box.querySelectorAll('[data-mg]').forEach(
        (b) =>
          (b.onclick = async () => {
            const t = others[+b.dataset.mg];
            if (b.dataset.arm !== '1') {
              b.dataset.arm = '1';
              b.textContent = 'กดอีกครั้งเพื่อยืนยันรวมกับ ' + t.name;
              return;
            }
            const dst = t.place ? 'p:' + t.place : 'n:' + normName(t.name),
              rows = [g.place && 'p:' + g.place, ...[...g.norms].map((n) => 'n:' + n)]
                .filter(Boolean)
                .filter((x) => x !== dst)
                .map((src) => ({ line: g.line, code: g.code, src, dst }));
            try {
              if (Store.mergeShops) await Store.mergeShops(rows);
              const cur = Object.entries(MERGES).flatMap(([k, m]) =>
                Object.entries(m).map(([src, d]) => {
                  const [line, code] = k.split(':');
                  return { line, code, src, dst: d };
                })
              );
              setMerges(cur.concat(rows));
              toast('รวมร้านแล้ว');
              const ng = groupShops(list).find((x) => x.revs.some((r) => r.id === t.revs[0].id));
              if (ng) {
                SHOP = { id: ng.id, place: ng.place, name: ng.name, line: ng.line, code: ng.code, g: ng };
                renderShop();
              }
              renderWall();
              if (view && open.includes('shSt')) renderStWall();
            } catch (e) {
              toast('รวมร้านไม่สำเร็จ');
            }
          })
      );
    };
  const mb = $('shpMap');
  if (mb)
    mb.onclick = () => {
      const i = l.s.findIndex((x) => x.c === g.code);
      hideSheet('shShop');
      openArea(g.line, i).then(() => {
        if (g.place) {
          AR.sel = g.place;
          arRender();
        }
      });
    };
  setTimeout(whoRefresh, 0);
}
export function revMini(r, g) {
  const ph = (r.photos || []).filter(okUrl),
    st = Math.max(0, Math.min(5, +r.stars || 0)),
    txt =
      r.note ||
      parseMenus(r.menu)
        .map((m) => m.name + (m.score ? ' ' + m.score : ''))
        .join(' · ') ||
      '',
    other = g && (r.line !== g.line || r.code !== g.code) ? `จากสถานี${esc(r.st)} · ` : '',
    d = new Date(r.ts || Date.now());
  return `<button type="button" class="rvm2" data-open="${esc(r.id)}">${ph[0] ? `<span class="m2ph"><img src="${esc(ph[0])}" alt="" loading="lazy">${ph.length > 1 ? `<i>${ph.length}</i>` : ''}</span>` : ''}<span class="m2b"><span class="m2st">${'★'.repeat(st)}<i>${'★'.repeat(5 - st)}</i></span>${txt ? `<span class="m2t">${esc(txt)}</span>` : ''}<span class="m2f">${r.here ? '<b style="color:#2e7d32">✓ ไปจริง</b> · ' : isBack(r) ? '<b class="backtx">รีวิวย้อนหลัง</b> · ' : ''}${other}${r.by ? `<b class="who" data-uid="${esc(r.by)}">${esc(maskName(nameCache[r.by]))}</b> · ` : ''}${d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span></span></button>`;
}
export async function fSugUpdate() {
  const line = $('fLine').value,
    code = $('fSt').value,
    q = normName($('fShop').value),
    box = $('fSug');
  if (!q) {
    box.hidden = true;
    return;
  }
  const list = await stationRevs(line, code),
    gs = groupShops(list),
    cand = [];
  gs.forEach((g) => cand.push({ name: g.name, place: g.place, lat: g.plat, lng: g.plng, a: shopAgg(g) }));
  const C = lsGet('bkkrail.osm') || {},
    osm = (C[line + ':' + code] || {}).list || [],
    up = PLACES.filter((p) => p.status !== 'rejected' && p.line === line && p.code === code);
  [...osm, ...up].forEach((p) => {
    if (!cand.some((c) => c.place === p.id || simName(normName(c.name), normName(p.name)) >= SIM_OK))
      cand.push({ name: p.name, place: p.id, lat: p.lat, lng: p.lng, kind: p.kind, a: null });
  });
  const hits = cand
    .map((c) => {
      const n = normName(c.name);
      return { c, s: n === q ? 2 : n.includes(q) ? 1.5 : simName(n, q) };
    })
    .filter((x) => x.s >= 0.5)
    .sort((a, b) => b.s - a.s || ((b.c.a && b.c.a.n) || 0) - ((a.c.a && a.c.a.n) || 0))
    .slice(0, 4);
  if (
    !hits.length ||
    (hits.length === 1 &&
      hits[0].c.name === $('fShop').value.trim() &&
      (!hits[0].c.place || (fm.place && fm.place.id === hits[0].c.place)))
  ) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  box.innerHTML =
    `<div class="sgh">ร้านนี้ใช่ไหม? กดเลือกเพื่อรวมรีวิวกับร้านเดิม</div>` +
    hits
      .map(
        (h, i) =>
          `<button type="button" data-sg="${i}"><b>${esc(h.c.name)}</b><span>${h.c.a ? `${h.c.a.avg ? '★' + h.c.a.avg.toFixed(1) + ' · ' : ''}${h.c.a.n} รีวิว` : 'ในแผนที่'}</span></button>`
      )
      .join('');
  box._hits = hits;
}
/* ยืนยันว่าไปจริง (ป้าย ✓ รีวิวจากที่จริง) */
export function drawHere() {
  const b = $('fHere');
  b.setAttribute('aria-pressed', String(!!fm.here));
  b.textContent = fm.here ? '✓ ยืนยันแล้วว่าอยู่ที่ร้าน' : 'ยืนยันว่ากินที่ร้านจริง (ใช้ GPS)';
  $('fHereMsg').textContent = '';
}
/* ถูกใจร้าน: 1 คนกดได้ 1 ครั้งต่อร้าน */
export const LIKES = {};
export async function loadLikes(line, force) {
  const c = LIKES[line];
  if (c && !force && Date.now() - c.ts < 60e3) return c.rows;
  let rows = c ? c.rows : [];
  try {
    if (Store.likes) rows = await Store.likes(line);
  } catch (e) {}
  LIKES[line] = { ts: Date.now(), rows };
  return rows;
}
export function gKeys(g) {
  return [g.place && 'p:' + g.place, ...[...(g.norms || [])].map((n) => 'n:' + n)].filter(Boolean);
}
export function likeInfo(g) {
  const c = LIKES[g.line];
  if (!c) return { n: 0, me: false };
  const ks = new Set(gKeys(g)),
    us = new Set();
  c.rows.forEach((r) => {
    if (r.code === g.code && ks.has(r.k)) us.add(r.u);
  });
  return { n: us.size, me: !!ME.id && us.has(ME.id) };
}
export function likesRerender() {
  renderWall();
  if (view && open.includes('shSt')) renderStWall();
  if (SHOP && open.includes('shShop')) renderShop();
}
export async function toggleLike(g) {
  if (Store.canSignIn && !ME.id) {
    showSheet('shLogin');
    return;
  }
  if (!Store.like || !ME.id) {
    toast('ต้องออนไลน์และเข้าสู่ระบบก่อน');
    return;
  }
  const li = likeInfo(g),
    ks = gKeys(g),
    c = LIKES[g.line] || (LIKES[g.line] = { ts: Date.now(), rows: [] });
  if (li.me) {
    const mine = c.rows.filter((r) => r.u === ME.id && r.code === g.code && ks.includes(r.k));
    c.rows = c.rows.filter((r) => !mine.includes(r));
    likesRerender();
    try {
      for (const r of mine) await Store.unlike(g.line, g.code, r.k);
    } catch (e) {
      c.rows.push(...mine);
      likesRerender();
      toast('ไม่สำเร็จ ลองใหม่');
    }
  } else {
    const k = g.place ? 'p:' + g.place : 'n:' + normName(g.name),
      r = { line: g.line, code: g.code, k, u: ME.id };
    c.rows.push(r);
    likesRerender();
    beep && beep(880, 0.08);
    try {
      await Store.like(g.line, g.code, k);
    } catch (e) {
      c.rows = c.rows.filter((x) => x !== r);
      likesRerender();
      toast('ไม่สำเร็จ ลองใหม่');
    }
  }
}

export function init() {
  SHOP = null;
  $('shpBody').addEventListener('click', (e) => {
    const im = e.target.closest('.shpph img,.shpcov img');
    if (im) {
      $('lbImg').src = im.src;
      $('lb').classList.add('show');
      return;
    }
    const m = e.target.closest('[data-open]');
    if (m) openOne(m.dataset.open);
  });
  /* ฟอร์ม: แนะนำร้านที่มีคนรีวิวแล้ว กันชื่อซ้ำ */
  sugT = 0;
  $('fShop').addEventListener('input', () => {
    clearTimeout(sugT);
    sugT = setTimeout(fSugUpdate, 250);
  });
  $('fSt').addEventListener('change', fSugUpdate);
  $('fSug').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sg]');
    if (!b) return;
    const h = $('fSug')._hits[+b.dataset.sg].c;
    $('fShop').value = h.name;
    if (h.place && h.lat != null) {
      fm.place = { id: h.place, name: h.name, lat: +h.lat, lng: +h.lng };
      drawFPlace();
    }
    if (!fm.cat) {
      const ct = (h.a && h.a.cat) || KIND2CAT[h.kind];
      if (ct) {
        fm.cat = ct;
        drawCat();
      }
    }
    $('fSug').hidden = true;
  });
  $('fHere').addEventListener('click', async () => {
    if (fm.here) {
      fm.here = false;
      drawHere();
      return;
    }
    const lid = $('fLine').value,
      code = $('fSt').value,
      l = LBY[lid],
      st = l.s.find((x) => x.c === code);
    $('fHereMsg').textContent = 'กำลังเช็กตำแหน่ง...';
    let me;
    try {
      me = await gps();
    } catch (e) {
      $('fHereMsg').textContent = 'เปิดตำแหน่ง (GPS) ไม่ได้';
      return;
    }
    let g = STA_DB[lid + ':' + code] || geoKnown(lid, code);
    if (!g) {
      try {
        const r = await stationGeo(l, st);
        g = r && r.g;
      } catch (e) {}
    }
    if (!g) {
      $('fHereMsg').textContent = 'ยังไม่รู้พิกัดสถานีนี้ ยืนยันไม่ได้';
      return;
    }
    const d = dist(g[0], g[1], me[0], me[1]);
    if (d > 1500) {
      $('fHereMsg').textContent = `ตอนนี้อยู่ห่างสถานี ${mtxt(d)} (ต้องไม่เกิน 1.5 กม.)`;
      return;
    }
    fm.here = true;
    drawHere();
    $('fHereMsg').textContent = `ห่างสถานี ${mtxt(d)}`;
  });
}
