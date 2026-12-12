import { $ } from '../core.js';
import { openPicker } from '../rail/dock.js';
import { rvOpen } from '../reviews/shops.js';
import { renderPass } from '../passport.js';
import { ME } from '../account.js';
import { areaOpen, closeArea } from '../area/map.js';
import { drawAdmin, renderAdmin } from '../admin.js';
import { loadTravelReps } from '../thai/mod.js';

export let open;

export function showSheet(id) {
  const el = $(id);
  if (!open.includes(id)) open.push(id);
  el.classList.add('show');
  $('scrim').classList.add('show');
}
export function hideSheet(id) {
  const el = $(id);
  el.classList.remove('show');
  open = open.filter((x) => x !== id);
  if (!open.length) {
    $('scrim').classList.remove('show');
    setTab('map');
  }
}
export function hideTop() {
  if (open.length) hideSheet(open[open.length - 1]);
}
export function setTab(t) {
  document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.t === t)));
}

export function init() {
  /* sheets */
  open = [];
  $('scrim').addEventListener('click', hideTop);
  document
    .querySelectorAll('[data-close]')
    .forEach((b) => b.addEventListener('click', () => hideSheet(b.closest('.sheet').id)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('lb').classList.contains('show')) $('lb').classList.remove('show');
      else if (open.length) hideTop();
      else if (areaOpen()) closeArea();
    }
  });
  $('nav').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = b.dataset.t;
    [...open].forEach((id) => {
      $(id).classList.remove('show');
    });
    open = [];
    $('scrim').classList.remove('show');
    setTab(t);
    if (t === 'map' && areaOpen()) closeArea();
    if (t === 'reviews') {
      showSheet('shRv');
      rvOpen();
    }
    if (t === 'pass') {
      renderPass();
      showSheet('shPass');
    }
    if (t === 'set') showSheet('shSet');
    if (t === 'admin' && ME.admin) {
      renderAdmin();
      loadTravelReps(drawAdmin);
      showSheet('shAdmin');
    }
    if (t === 'clip') openPicker();
  });
}
