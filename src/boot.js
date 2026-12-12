import { Store } from '@store';
import {
  $,
  GROUPS,
  L,
  PLACES,
  S,
  busy,
  esc,
  online,
  reviews,
  saveLocal,
  set_GROUPS,
  set_PLACES,
  set_online,
  set_reviews,
  set_trips,
  set_tripsRemote,
  trips,
  tripsRemote,
  view,
} from './core.js';
import { open } from './ui/sheets.js';
import { centerNet, setLineColor } from './rail/network.js';
import { arrive, drawClipLbl, drawMission, renderPicker } from './rail/dock.js';
import { renderStWall } from './station.js';
import { prunePend } from './reviews/data.js';
import { renderWall, setMerges } from './reviews/shops.js';
import { renderAll, renderPass } from './passport.js';
import { idleDice } from './settings.js';
import { ME, nameCache, renderAcct } from './account.js';
import { drawGroupUI, followLeader, onGroupsLoaded, openTrip } from './trip.js';
import { STA_DB, arRender, areaOpen, set_STA_DB } from './area/map.js';
import { drawAdmin, reportsList, set_reportsList } from './admin.js';
import { resumeWrite } from './auth.js';
import { hubOnMe, hubRefresh } from './hub.js';

export let netRO;

export function init() {
  /* init */
  setLineColor();
  idleDice();
  renderAll();
  if (S.last && S.last.line === S.line && S.mission) arrive();
  else $('result').innerHTML = `${S.dice} ลูก · เริ่มที่สถานีกลาง <em>${esc(L().s[S.pos].t)}</em>`;
  requestAnimationFrame(() => centerNet(false));
  netRO = new ResizeObserver(() => {
    if (!busy) centerNet(false);
  });
  netRO.observe($('net'));
  {
    const localR = reviews.slice(),
      localT = trips.slice();
    let migrated = false;
    Store.start({
      onStatus: (t) => {
        $('sync').textContent = t;
        renderAcct();
      },
      onMe: (m) => {
        ME.id = m.id;
        ME.name = m.name || '';
        ME.owner = !!m.owner;
        ME.admin = !!m.admin;
        drawAdmin();
        resumeWrite();
        if (ME.id) nameCache[ME.id] = ME.name;
        renderAcct();
        hubOnMe();
        drawGroupUI();
        if (S.joinCode && !ME.id && Store.canSignIn && !open.includes('shTrip')) openTrip();
        renderWall();
        renderStWall();
        drawClipLbl();
        drawMission();
      },
      onReviews: (list, fresh) => {
        set_online(true);
        set_reviews(list);
        if (!migrated && fresh && Store.name === 'claude') {
          migrated = true;
          const have = new Set(list.map((r) => r.id));
          localR.filter((r) => !have.has(r.id)).forEach((r) => Store.saveReview(r).catch(() => {}));
          localT.forEach((t) => Store.saveTrip(t).catch(() => {}));
          saveLocal();
        }
        renderAll();
        hubRefresh();
      },
      onTrips: (list) => {
        if (list === null) {
          set_tripsRemote(false);
          return;
        }
        set_tripsRemote(true);
        prunePend();
        const ids = new Set(list.map((x) => x.id));
        S.pend = S.pend.filter((t) => !ids.has(t.id));
        set_trips([...S.pend, ...list]);
        saveLocal();
        followLeader();
        drawClipLbl();
        drawMission();
        if (open.includes('shPass')) renderPass();
        if (open.includes('shClip')) renderPicker();
      },
      onGroups: (list) => {
        set_GROUPS({});
        (list || []).forEach((g) => {
          GROUPS[g.id] = g;
        });
        drawGroupUI();
        followLeader();
        drawClipLbl();
        drawMission();
        onGroupsLoaded();
        if (open.includes('shClip')) renderPicker();
      },
      onReports: (list) => {
        set_reportsList(list || []);
        drawAdmin();
      },
      onPlaces: (list) => {
        set_PLACES(list || []);
        drawAdmin();
        if (areaOpen()) arRender();
      },
      onMerges: (rows) => {
        setMerges(rows);
        renderWall();
        if (view && open.includes('shSt')) renderStWall();
      },
      onStationGeo: (rows) => {
        set_STA_DB({});
        (rows || []).forEach((r) => {
          if (typeof r.lat === 'number' && typeof r.lng === 'number') STA_DB[r.line + ':' + r.code] = [r.lat, r.lng];
        });
      },
      onOffline: () => {
        set_online(false);
      },
    }).catch(() => {});
  }
}
