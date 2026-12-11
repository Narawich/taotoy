import { LBY, LINES } from '../data.js';
import { Store } from '@store';
import { $, L, S, esc, okUrl, online, reviews, saveLocal, view } from '../core.js';
import { hideSheet, open, showSheet } from '../ui/sheets.js';
import { renderStWall } from '../station.js';
import { openForm, ppOf } from './form.js';
import { delReview } from './data.js';
import { CATBY, CLD, armed, catSvg, piHTML, set_armed } from './wall.js';
import { canMod, whoRefresh } from '../account.js';
import { SHOP, STC, likeInfo, loadLikes, openShop, renderShop } from '../shop.js';
import { reportReview } from '../admin.js';
import { dist } from '../area/map.js';
import { parseMenu } from './menu.js';

export let MERGES, GMEMO, oneId;

/* รวมร้านที่ชื่อคล้ายกันในสถานีเดียวกัน */
export function normName(x) {
  const n = String(x || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/gu, '')
    .replace(/^(ร้าน|shop)/, '')
    .replace(/[\u0E47-\u0E4C]/g, '');
  const t = n.replace(/(ba+n+g*k+o+k+|bkk|thailand|กรุงเทพมหานคร|กรุงเทพ|กทม|ประเทศไทย|ไทยแลนด|สาขา.*|branch.*)$/, '');
  return t.length >= 3 ? t : n;
}
export function simName(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const la = [...a],
    lb = [...b];
  if (la.length < 3 || lb.length < 3) return 0;
  if (la.length === lb.length && la.length >= 6 && la.slice().sort().join('') === lb.slice().sort().join(''))
    return 0.88;
  const sh = la.length < lb.length ? a : b,
    lo = sh === a ? b : a;
  if ([...sh].length >= 6 && lo.includes(sh) && [...sh].length / [...lo].length >= 0.7) return 0.9;
  const bg = (x) => {
      const c = [...x],
        m = new Map();
      for (let i = 0; i < c.length - 1; i++) {
        const k = c[i] + c[i + 1];
        m.set(k, (m.get(k) || 0) + 1);
      }
      return m;
    },
    A = bg(a),
    B = bg(b);
  let hit = 0,
    n = 0;
  A.forEach((v, k) => {
    n += v;
    if (B.has(k)) hit += Math.min(v, B.get(k));
  });
  B.forEach((v) => (n += v));
  return (2 * hit) / n;
}
export const SIM_OK = 0.82;
export function groupShops(list) {
  const by = {};
  for (const r of list.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0))) {
    const k = r.line + ':' + r.code;
    (by[k] = by[k] || []).push(r);
  }
  const out = [];
  for (const k in by) {
    const gs = [];
    for (const r of by[k]) {
      const n = normName(r.shop);
      let g = r.place ? gs.find((x) => x.place === r.place) : null;
      if (!g) g = gs.find((x) => (!r.place || !x.place) && [...x.norms].some((m) => simName(m, n) >= SIM_OK));
      if (!g) {
        g = { line: r.line, code: r.code, st: r.st, place: null, norms: new Set(), names: {}, revs: [] };
        gs.push(g);
      }
      if (r.place && !g.place) {
        g.place = r.place;
        g.plat = r.plat;
        g.plng = r.plng;
        g.pname = r.shop;
      }
      g.norms.add(n);
      g.names[r.shop] = (g.names[r.shop] || 0) + 1;
      (g.voters = g.voters || {})[r.shop] = (g.voters[r.shop] || new Set()).add(r.by || r.id);
      g.revs.push(r);
    }
    const M = MERGES[k];
    if (M) {
      const keyOf = (g) => [g.place && 'p:' + g.place, ...[...g.norms].map((n) => 'n:' + n)].filter(Boolean);
      for (let pass = 0; pass < 3; pass++) {
        let ch = false;
        for (const g of gs.slice()) {
          if (g.dead) continue;
          const dst = keyOf(g)
            .map((x) => M[x])
            .find(Boolean);
          if (!dst) continue;
          const t = gs.find((x) => !x.dead && x !== g && keyOf(x).includes(dst));
          if (!t) continue;
          t.revs.push(...g.revs);
          g.norms.forEach((n) => t.norms.add(n));
          for (const nm in g.names) {
            t.names[nm] = (t.names[nm] || 0) + g.names[nm];
            t.voters = t.voters || {};
            t.voters[nm] = new Set([...(t.voters[nm] || []), ...((g.voters || {})[nm] || [])]);
          }
          if (!t.place && g.place) {
            t.place = g.place;
            t.plat = g.plat;
            t.plng = g.plng;
            t.pname = g.pname;
          }
          g.dead = true;
          ch = true;
        }
        if (!ch) break;
      }
    }
    gs.filter((g) => !g.dead).forEach((g) => {
      g.name = shopName(g);
      g.id = g.place || 'n:' + g.line + ':' + g.code + ':' + normName(g.name);
      g.revs.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      g.last = g.revs[0].ts || 0;
      out.push(g);
    });
  }
  return out;
}
/* ชื่อหลักของร้าน: เสียงข้างมากจากจำนวนคนที่รีวิว (ชื่อที่ปักในแผนที่ได้แต้มต่อเวลาเสมอ) · ชื่อที่ต่างกันแค่ช่องว่าง/วรรณยุกต์นับรวมกัน */
export function shopName(g) {
  const by = {};
  for (const nm in g.names) {
    const k = normName(nm),
      v = g.voters && g.voters[nm] ? g.voters[nm].size : g.names[nm];
    const e = by[k] || (by[k] = { v: 0, best: nm, bv: -1 });
    e.v += v;
    if (v > e.bv) {
      e.bv = v;
      e.best = nm;
    }
  }
  const pk = g.pname ? normName(g.pname) : null;
  const arr = Object.entries(by).map(([k, e]) => ({
    k,
    score: e.v + (k === pk ? 0.5 : 0),
    name: k === pk && e.bv <= ((g.voters && g.voters[g.pname]) || { size: 0 }).size ? g.pname : e.best,
  }));
  arr.sort((a, b) => b.score - a.score);
  return arr[0] ? arr[0].name : g.pname || 'ร้าน';
}
export function setMerges(rows) {
  MERGES = {};
  (rows || []).forEach((r) => {
    const k = r.line + ':' + r.code;
    (MERGES[k] = MERGES[k] || {})[r.src] = r.dst;
  });
  GMEMO.k = '';
}
/* v3.6 ร้านเดียวกันข้ามสถานี: รีวิวร้านเดียวกันจากสถานีอื่น (รหัสร้านเดียวกัน หรือพิกัดห่างไม่เกิน 40 ม. + ชื่อคล้ายกัน)
   นับรวมเป็นร้านเดียว ดาว/จำนวนรีวิวไม่แตก · รีวิวยังผูกกับสถานีที่ไปจริงเหมือนเดิม */
export function sameShopRev(r, g, nm) {
  if (g.place && r.place === g.place) return true;
  return (
    g.plat != null &&
    typeof r.plat === 'number' &&
    dist(+g.plat, +g.plng, r.plat, r.plng) < 40 &&
    simName(normName(r.shop), nm) >= SIM_OK
  );
}
export function revsAll(g) {
  if (!g) return [];
  const own = g.revs || [];
  if (!g.place && g.plat == null) return own;
  const ids = new Set(own.map((r) => r.id)),
    out = [...own],
    nm = normName(g.name || g.pname || ''),
    pool = [...reviews, ...Object.values(STC).flatMap((c) => c.list || [])];
  for (const r of pool) {
    if (ids.has(r.id) || r.status === 'hidden') continue;
    if (sameShopRev(r, g, nm)) {
      ids.add(r.id);
      out.push(reviews.find((x) => x.id === r.id) || r);
    }
  }
  return out.length === own.length ? own : out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
}
export function shopAgg(g) {
  const rs = revsAll(g),
    st = rs.filter((r) => r.stars > 0),
    pps = rs
      .filter((r) => r.price != null)
      .map(ppOf)
      .filter((x) => x > 0),
    cats = {};
  rs.forEach((r) => {
    if (r.cat) cats[r.cat] = (cats[r.cat] || 0) + 1;
  });
  const menus = new Map();
  rs.forEach((r) =>
    String(r.menu || '')
      .split('\n')
      .map(parseMenu)
      .filter(Boolean)
      .forEach((pm) => {
        const k = normName(pm.name);
        if (!k) return;
        const e = menus.get(k) || { name: pm.name, n: 0 };
        e.n++;
        menus.set(k, e);
      })
  );
  return {
    n: rs.length,
    avg: st.length ? st.reduce((a, r) => a + r.stars, 0) / st.length : 0,
    pp: pps.length ? pps.reduce((a, x) => a + x, 0) / pps.length : null,
    min: pps.length ? Math.min(...pps) : null,
    max: pps.length ? Math.max(...pps) : null,
    cat: Object.entries(cats).sort((a, b) => b[1] - a[1])[0]?.[0] || null,
    photos: rs.flatMap((r) => (r.photos || []).filter(okUrl)).slice(0, 12),
    menus: [...menus.values()].sort((a, b) => b.n - a.n).slice(0, 6),
    people: new Set(rs.map((r) => r.by || r.id)).size,
  };
}
export function allGroups() {
  const k = reviews.length + ':' + (reviews[0] && reviews[0].id) + ':' + (reviews[0] && reviews[0].ts);
  if (GMEMO.k !== k) GMEMO = { k, g: groupShops(reviews) };
  return GMEMO.g;
}
export function groupForPlace(p, line, code) {
  const all = allGroups(),
    gs = all.filter((g) => g.line === line && g.code === code);
  return (
    gs.find((g) => g.place === p.id) ||
    gs.find((g) => !g.place && simName(normName(g.name), normName(p.name)) >= SIM_OK) ||
    // ร้านนี้เคยถูกรีวิวจากสถานีอื่น (ร้านอยู่ระหว่างสองสถานี)
    all.find((g) => g.place === p.id) ||
    all.find(
      (g) =>
        g.plat != null &&
        p.lat != null &&
        dist(+g.plat, +g.plng, +p.lat, +p.lng) < 40 &&
        simName(normName(g.name), normName(p.name)) >= SIM_OK
    ) ||
    null
  );
}
export const RV = {
    sys: null,
    code: '',
    line: null,
    q: '',
    items: [],
    off: 0,
    done: false,
    loading: false,
    seq: 0,
    io: null,
  },
  RV_N = 12;
export const SYS_TH = { BTS: 'BTS', MRT: 'MRT', ARL: 'Airport Link', SRT: 'สายสีแดง' };
export function lineShort(l) {
  return l.name.replace(/^(BTS|MRT)\s*/, '');
}
export function rvChips() {
  const sys = [...new Set(LINES.map((l) => l.sys))];
  $('rvLineSel').innerHTML = sys
    .map(
      (x) =>
        `<optgroup label="${esc(SYS_TH[x] || x)}">${LINES.filter((l) => l.sys === x)
          .map((l) => `<option value="${l.id}">${esc(l.name)}</option>`)
          .join('')}</optgroup>`
    )
    .join('');
  $('rvLineSel').value = RV.line;
  rvStOpts();
}
export function rvStOpts() {
  const l = LBY[$('rvLineSel').value];
  $('rvStSel').innerHTML =
    '<option value="">ทุกสถานีในสายนี้</option>' +
    l.s.map((x) => `<option value="${esc(x.c)}">${esc(x.c)} ${esc(x.t)}</option>`).join('');
  $('rvStSel').value = $('rvLineSel').value === RV.line ? RV.code || '' : '';
}
export async function pageReviews(o) {
  if (online && Store.pageReviews) return Store.pageReviews(o);
  const t = String(o.q || '').toLowerCase();
  return reviews
    .filter(
      (r) =>
        r.line === o.line &&
        (!o.code || r.code === o.code) &&
        (!t || [r.shop, r.menu, r.st, r.stEn, r.note, (r.tags || []).join(' ')].join(' ').toLowerCase().includes(t))
    )
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(o.offset, o.offset + o.limit);
}
export function rvReset() {
  if (RV.line) loadLikes(RV.line).then(renderWall);
  RV.items = [];
  RV.off = 0;
  RV.done = false;
  RV.loading = false;
  RV.seq++;
  renderWall();
  rvLoad();
}
export async function rvLoad() {
  if (RV.loading || RV.done || !RV.line) return;
  RV.loading = true;
  const my = RV.seq;
  $('rvMore').textContent = 'กำลังโหลด...';
  let list = [];
  try {
    list = await pageReviews({ line: RV.line, code: RV.code || '', q: RV.q, offset: RV.off, limit: RV_N });
  } catch (e) {
    if (my !== RV.seq) return;
    RV.loading = false;
    $('rvMore').innerHTML =
      'โหลดไม่สำเร็จ <button type="button" id="rvRetry" style="min-height:32px;font-size:13px">ลองใหม่</button>';
    $('rvRetry').onclick = rvLoad;
    return;
  }
  if (my !== RV.seq) return;
  const have = new Set(RV.items.map((r) => r.id));
  RV.items.push(...list.filter((r) => !have.has(r.id)));
  RV.off += list.length;
  RV.done = list.length < RV_N;
  RV.loading = false;
  renderWall();
  if (!RV.done) setTimeout(rvCheck, 60);
}
export function rvCheck() {
  const sb = $('rvSb'),
    m = $('rvMore');
  if (!open.includes('shRv') || RV.done || RV.loading) return;
  if (m.getBoundingClientRect().top < sb.getBoundingClientRect().bottom + 300) rvLoad();
}
export function rvOpen() {
  if (!RV.line) {
    const l = LBY[S.rvLine] || L();
    RV.line = l.id;
    RV.sys = l.sys;
  }
  rvChips();
  if (!RV.items.length && !RV.done) rvReset();
  else renderWall();
  if (!RV.io && 'IntersectionObserver' in window) {
    RV.io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) rvLoad();
      },
      { root: $('rvSb'), rootMargin: '300px' }
    );
    RV.io.observe($('rvMore'));
  }
}
export function rvTile(g) {
  const l = LBY[g.line] || LINES[0],
    a = shopAgg(g),
    c = CATBY[a.cat] || CATBY.other,
    ph = a.photos[0];
  return `<button type="button" class="rvt" data-shop="${esc(g.id)}" aria-label="${esc(g.name)} สถานี${esc(g.st)}"><span class="rvi" style="--g1:${c.g[0]};--g2:${c.g[1]}">${ph ? `<img src="${esc(ph)}" alt="" loading="lazy">` : catSvg(c, 'ill')}<span class="rvc" style="--c:${l.c}">${esc(g.code)}</span>${a.n > 1 ? `<span class="rvph">${a.n} รีวิว</span>` : ''}${CLD}</span><span class="rvb"><span class="rvn">${esc(g.name)}</span><span class="rvs">${esc(c.th)} · สถานี${esc(g.st)}</span><span class="rvp">${a.avg ? `<span class="rvst">${'★'.repeat(Math.round(a.avg))}<i>${'★'.repeat(5 - Math.round(a.avg))}</i></span>${a.avg.toFixed(1)}` : '<small style="color:var(--mute)">ยังไม่มีดาว</small>'}${(() => {
    const li = likeInfo(g);
    return li.n ? `<small class="rvlk${li.me ? ' on' : ''}">♥ ${li.n}</small>` : '';
  })()}</span></span></button>`;
}
export function openOne(id) {
  oneId = id;
  renderOne();
  showSheet('shOne');
}
export function renderOne() {
  if (!oneId) return;
  const r =
    reviews.find((x) => x.id === oneId) ||
    RV.items.find((x) => x.id === oneId) ||
    (SHOP && revsAll(SHOP.g).find((x) => x.id === oneId));
  if (!r) {
    if (open.includes('shOne')) hideSheet('shOne');
    return;
  }
  $('oneTtl').textContent = r.shop;
  $('oneBody').innerHTML = piHTML(r);
  setTimeout(whoRefresh, 0);
}
export function renderWall() {
  const byId = new Map(reviews.map((r) => [r.id, r]));
  RV.items = RV.items.map((r) => byId.get(r.id) || r);
  $('rvCount').textContent = RV.items.length ? `${groupShops(RV.items).length}${RV.done ? '' : '+'} ร้าน` : '';
  RV.groups = groupShops(RV.items).sort((a, b) => b.last - a.last);
  $('wall').innerHTML = RV.items.length
    ? RV.groups.map(rvTile).join('')
    : RV.loading || !RV.line
      ? ''
      : `<div class="empty">${RV.q ? 'ไม่พบร้านที่ตรงกับคำค้น' : RV.code ? 'สถานีนี้ยังไม่มีรีวิว' : 'สายนี้ยังไม่มีรีวิว ไปทอยเต๋าแล้วแปะใบแรกเลย'}</div>`;
  $('rvMore').textContent = RV.loading ? 'กำลังโหลด...' : RV.done ? (RV.items.length > RV_N ? 'หมดแล้ว' : '') : '';
  if (open.includes('shOne')) renderOne();
  if (SHOP && open.includes('shShop')) {
    const k = SHOP.line + ':' + SHOP.code;
    delete STC[k];
    const gs = groupShops(
      reviews
        .filter((r) => r.line === SHOP.line && r.code === SHOP.code)
        .concat(SHOP.g.revs.filter((r) => !reviews.some((x) => x.id === r.id)))
    );
    const ng =
      gs.find((x) => x.id === SHOP.id) || gs.find((x) => simName(normName(x.name), normName(SHOP.name)) >= SIM_OK);
    if (ng) {
      SHOP.g = ng;
      renderShop();
    }
  }
}
export function wallClick(e) {
  const rp = e.target.closest('[data-rp]');
  if (rp) {
    reportReview(rp.dataset.rp);
    return;
  }
  const im = e.target.closest('.ph img');
  if (im) {
    $('lbImg').src = im.src;
    $('lb').classList.add('show');
    return;
  }
  const ed = e.target.closest('[data-e]');
  if (ed) {
    const r = reviews.find((r) => r.id === ed.dataset.e);
    if (r && canMod(r)) openForm(r);
    return;
  }
  const d = e.target.closest('[data-d]');
  if (d) {
    const id = d.dataset.d,
      dr = reviews.find((r) => r.id === id);
    if (!dr || !canMod(dr)) return;
    if (armed === id) {
      set_armed(null);
      delReview(id);
    } else {
      set_armed(id);
      renderWall();
      renderStWall();
      setTimeout(() => {
        if (armed === id) {
          set_armed(null);
          renderWall();
          renderStWall();
        }
      }, 4000);
    }
  }
}

export function init() {
  MERGES = {};
  GMEMO = { k: '', g: [] };
  $('rvLineSel').addEventListener('change', rvStOpts);
  $('rvForm').addEventListener('submit', (e) => {
    e.preventDefault();
    RV.line = $('rvLineSel').value;
    RV.sys = LBY[RV.line].sys;
    RV.code = $('rvStSel').value;
    RV.q = $('fq').value.trim().slice(0, 40);
    S.rvLine = RV.line;
    saveLocal();
    $('fq').blur();
    rvReset();
  });
  $('rvSb').addEventListener(
    'scroll',
    () => {
      if (!RV.io) rvCheck();
    },
    { passive: true }
  );
  oneId = null;
  $('wall').addEventListener('click', (e) => {
    const t = e.target.closest('[data-shop]');
    if (!t) return;
    const g = (RV.groups || []).find((x) => x.id === t.dataset.shop);
    if (g) openShop(g);
  });
  $('oneBody').addEventListener('click', wallClick);
  $('stWall').addEventListener('click', (e) => {
    const t = e.target.closest('[data-shop]');
    if (!t || !view) return;
    const g = (view.groups || []).find((x) => x.id === t.dataset.shop);
    if (g) openShop(g);
  });
  $('lb').addEventListener('click', () => $('lb').classList.remove('show'));
}
