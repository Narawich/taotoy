export let Store;

export function init() {
  /* Store: ตัวเชื่อมข้อมูล (เวอร์ชัน claude.ai artifact) — เวอร์ชัน Supabase ใช้ src/store-supabase.js แทนบล็อกนี้ */
  Store = (() => {
    let LK = [],
      isOwner = false,
      db = null,
      assets = null,
      user = null,
      dl = null,
      samp = null,
      meId = null,
      GS = [],
      MS = [],
      gcb = null;
    const pushG = () => {
      if (!gcb) return;
      const ids = new Set(MS.filter((m) => m.uid === meId).map((m) => m.group));
      gcb(
        GS.filter((g) => ids.has(g.id)).map((g) => ({
          id: g.id,
          name: g.name,
          owner: g.owner,
          ts: g.ts,
          members: MS.filter((m) => m.group === g.id)
            .sort((a, b) => (a.ts || 0) - (b.ts || 0))
            .map((m) => ({ uid: m.uid, nick: m.nick, face: m.face || null, ch: m.ch || 0 })),
        }))
      );
    };
    const GA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
      normCode = (c) => {
        c = String(c || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '');
        if (c.length === 9 && c.startsWith('TOY')) c = c.slice(3);
        return c;
      };
    const A = {
      name: 'claude',
      canSignIn: false,
      canSave: false,
      canGroup: false,
      signedIn: false,
      async start(cb) {
        samp = claude.use('sample').catch(() => null);
        try {
          dl = await claude.use('downloads');
          A.canSave = !!dl;
        } catch (e) {}
        let owner = false;
        try {
          user = await claude.use('user');
          if (user) {
            const v = await user.me();
            A.signedIn = !!v.id;
            owner = !!v.isOwner;
            meId = v.id;
            cb.onMe({ id: v.id, name: v.name || '', owner, admin: owner });
          }
        } catch (e) {}
        let cw = null;
        try {
          cw = user ? await user.can('data.write') : null;
        } catch (e) {}
        if (cw === false) {
          cb.onStatus('โหมดลองเล่น: คุณมีสิทธิ์ดูอย่างเดียว ข้อมูลที่เล่นเก็บในเครื่องของคุณ');
          return false;
        }
        try {
          db = await claude.use('db');
        } catch (e) {
          db = null;
        }
        if (!db) {
          cb.onStatus('โหมดลองเล่น: ข้อมูลเก็บในเครื่องนี้');
          return false;
        }
        try {
          assets = await claude.use('assets');
        } catch (e) {}
        const tm = setTimeout(() => cb.onStatus('เชื่อมต่อช้า ใช้ข้อมูลในเครื่อง'), 10000);
        db.collection('reviews').onSnapshot(
          (s) => {
            clearTimeout(tm);
            cb.onStatus('บันทึกออนไลน์แล้ว · แชร์ลิงก์ให้ทีมเห็นบอร์ดเดียวกัน');
            cb.onReviews(
              s.docs.map((d) => ({ ...d.data(), id: d.id })),
              !(s.metadata && s.metadata.fromCache)
            );
          },
          () => {
            clearTimeout(tm);
            cb.onOffline();
          }
        );
        db.collection('trips').onSnapshot(
          (s) => cb.onTrips(s.docs.map((d) => d.data())),
          () => {}
        );
        gcb = cb.onGroups;
        A.canGroup = !!meId;
        db.collection('groups').onSnapshot(
          (s) => {
            GS = s.docs.map((d) => ({ ...d.data(), id: d.id }));
            pushG();
          },
          () => {}
        );
        db.collection('members').onSnapshot(
          (s) => {
            MS = s.docs.map((d) => d.data());
            pushG();
          },
          () => {}
        );
        db.collection('likes').onSnapshot(
          (s) => {
            LK = s.docs.map((d) => d.data());
          },
          () => {}
        );
        db.collection('shopMerges').onSnapshot(
          (s) => cb.onMerges && cb.onMerges(s.docs.map((d) => d.data())),
          () => {}
        );
        db.collection('stationGeo').onSnapshot(
          (s) => cb.onStationGeo && cb.onStationGeo(s.docs.map((d) => d.data())),
          () => {}
        );
        db.collection('places').onSnapshot(
          (s) =>
            cb.onPlaces &&
            cb.onPlaces(
              s.docs
                .map((d) => ({ ...d.data(), id: d.id }))
                .filter((x) => x.status === 'approved' || x.by === meId || owner)
            ),
          () => {}
        );
        isOwner = owner;
        if (owner)
          db.collection('reports').onSnapshot(
            (s) => cb.onReports(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
            () => {}
          );
        return true;
      },
      async saveReview(r) {
        await db.collection('reviews').doc(r.id).set(r);
      },
      async deleteReview(id) {
        await db.collection('reviews').doc(id).delete();
      },
      async saveTrip(t) {
        await db.collection('trips').doc(t.id).set(t);
      },
      async deleteTrip(id) {
        await db.collection('trips').doc(id).delete();
      },
      async uploadPhoto(blob) {
        if (!assets) return null;
        const a = await assets.upload(blob);
        return a.url || '/_blob/' + a.id;
      },
      /* เที่ยวประเทศไทย (โหมด claude.ai: เก็บในเครื่องนี้) */
      _tv() {
        try {
          return JSON.parse(localStorage.getItem('taotoy.travels') || '[]');
        } catch (e) {
          return [];
        }
      },
      async travelCounts() {
        const o = {};
        A._tv().forEach((t) => (o[t.to] = (o[t.to] || 0) + 1));
        return o;
      },
      async listTravels(prov) {
        return A._tv().filter((t) => t.to === prov);
      },
      async myTravels() {
        return A._tv();
      },
      async getTravel(id) {
        return A._tv().find((t) => t.id === id) || null;
      },
      async saveTravel(t) {
        const l = A._tv().filter((x) => x.id !== t.id);
        l.unshift({ ...t, by: meId, ts: t.ts || Date.now() });
        localStorage.setItem('taotoy.travels', JSON.stringify(l.slice(0, 200)));
      },
      async deleteTravel(id) {
        localStorage.setItem('taotoy.travels', JSON.stringify(A._tv().filter((x) => x.id !== id)));
      },
      async reportTravel() {},
      async travelReports() {
        return [];
      },
      async setTravelStatus(id, status) {
        const l = A._tv().map((x) => (x.id === id ? { ...x, status } : x));
        localStorage.setItem('taotoy.travels', JSON.stringify(l));
      },
      async clearTravelReports() {},
      async uploadVideo(blob) {
        if (!assets) return null;
        const a = await assets.upload(blob);
        return a.url || '/_blob/' + a.id;
      },
      async profiles(ids) {
        if (!user || !ids.length) return {};
        const ps = await user.profiles(ids);
        const o = {};
        for (const id of ids) o[id] = (ps[id] && ps[id].name) || '';
        return o;
      },
      async report(rp) {
        await db.collection('reports').doc(rp.id).set(rp);
      },
      async deleteReport(id) {
        await db.collection('reports').doc(id).delete();
      },
      async moderate(r, prompt) {
        const s = await samp;
        if (!s) return null;
        try {
          const v = await s.json(prompt, { modelTier: 'quick' });
          return v && typeof v.flag === 'boolean'
            ? { flag: v.flag, category: String(v.category || 'other'), reason: String(v.reason || ''), src: 'ai' }
            : null;
        } catch (e) {
          return null;
        }
      },
      async createGroup(o) {
        if (!db || !meId) throw { code: 'auth' };
        let code = '';
        for (let k = 0; k < 8; k++) {
          code = Array.from({ length: 6 }, () => GA[Math.floor(Math.random() * GA.length)]).join('');
          const s = await db.collection('groups').doc(code).get();
          if (!s.exists) break;
        }
        await db
          .collection('groups')
          .doc(code)
          .set({ id: code, name: String(o.name || 'ทริปตะลุยกิน').slice(0, 40), owner: meId, ts: Date.now() });
        await db
          .collection('members')
          .doc(code + '_' + meId)
          .set({
            group: code,
            uid: meId,
            nick: String(o.nick || 'หัวหน้า').slice(0, 20),
            face: o.face || null,
            ch: o.ch || 0,
            ts: Date.now(),
          });
        return code;
      },
      async joinGroup(c, o) {
        if (!db || !meId) throw { code: 'auth' };
        const code = normCode(c);
        const s = code.length === 6 ? await db.collection('groups').doc(code).get() : null;
        if (!s || !s.exists) throw { code: 'notfound' };
        const old = MS.find((m) => m.group === code && m.uid === meId);
        if (!old && MS.filter((m) => m.group === code).length >= 12) throw { code: 'full' };
        await db
          .collection('members')
          .doc(code + '_' + meId)
          .set({
            group: code,
            uid: meId,
            nick: String(o.nick || 'เพื่อน').slice(0, 20),
            face: o.face || null,
            ch: o.ch || 0,
            ts: old ? old.ts : Date.now(),
          });
        return code;
      },
      async updateMember(gid, o) {
        if (!db || !meId) return;
        const old = MS.find((m) => m.group === gid && m.uid === meId);
        if (!old) return;
        await db
          .collection('members')
          .doc(gid + '_' + meId)
          .set({ ...old, nick: String(o.nick || old.nick).slice(0, 20), face: o.face || null, ch: o.ch || 0 });
      },
      async leaveGroup(gid) {
        if (!db || !meId) return;
        await db
          .collection('members')
          .doc(gid + '_' + meId)
          .delete();
      },
      async refreshGroups() {},
      async addPlace(p) {
        if (!db || !meId) throw { code: 'auth' };
        await db
          .collection('places')
          .doc(p.id)
          .set({
            name: String(p.name).slice(0, 80),
            lat: +p.lat,
            lng: +p.lng,
            line: p.line,
            code: p.code,
            photo: p.photo || null,
            status: isOwner ? 'approved' : 'pending',
            by: meId,
            ts: Date.now(),
          });
      },
      async setPlaceStatus(id, status) {
        if (!db || !isOwner) return;
        const s = await db.collection('places').doc(id).get();
        if (s.exists)
          await db
            .collection('places')
            .doc(id)
            .set({ ...s.data(), status });
      },
      async likes(line) {
        return LK.filter((x) => x.line === line).map((x) => ({ line: x.line, code: x.code, k: x.k, u: x.u }));
      },
      async like(line, code, k) {
        if (!db || !meId) throw { code: 'auth' };
        const id = (line + '_' + code + '_' + k + '_' + meId).replace(/[^\w:-]/g, '_').slice(0, 200);
        const r = { line, code, k, u: meId, ts: Date.now() };
        LK.push(r);
        await db.collection('likes').doc(id).set(r);
      },
      async unlike(line, code, k) {
        if (!db || !meId) return;
        const id = (line + '_' + code + '_' + k + '_' + meId).replace(/[^\w:-]/g, '_').slice(0, 200);
        LK = LK.filter((x) => !(x.line === line && x.code === code && x.k === k && x.u === meId));
        await db.collection('likes').doc(id).delete();
      },
      async mergeShops(rows) {
        if (!db || !isOwner) throw { code: 'auth' };
        for (const r of rows)
          await db
            .collection('shopMerges')
            .doc((r.line + '_' + r.code + '_' + r.src).replace(/[^\w:-]/g, '_').slice(0, 140))
            .set(r);
      },
      async setStationGeo(line, code, lat, lng) {
        if (!db || !isOwner) throw { code: 'auth' };
        await db
          .collection('stationGeo')
          .doc(line + '_' + code)
          .set({ line, code, lat, lng, ts: Date.now() });
      },
      async deletePlace(id) {
        if (db) await db.collection('places').doc(id).delete();
      },
      async saveFile(blob, name) {
        if (!dl) throw { code: 'unavailable' };
        return dl.save({ filename: name, data: blob });
      },
      async signIn() {},
      async signOut() {},
    };
    return A;
  })();
}
