export let Store;

/* Store: ตัวเชื่อมข้อมูล (เวอร์ชัน Vercel + Supabase)
   ใส่ค่า 2 บรรทัดนี้จาก Supabase > Project Settings > API (anon key เปิดเผยได้ ปลอดภัยด้วย RLS ใน setup.sql) */
export const SUPABASE_URL = __SUPABASE_URL__;
export const SUPABASE_ANON_KEY = __SUPABASE_ANON_KEY__;

export function init() {
  Store = (() => {
    let sb = null,
      me = null,
      cbs = null,
      seq = 0,
      timer = null;
    const iso = (ts) => new Date(ts || Date.now()).toISOString();
    const toRow = (r) => ({
      id: r.id,
      line_id: r.line,
      station_code: r.code,
      station_name: r.st,
      station_en: r.stEn || null,
      shop: r.shop,
      menu: r.menu || null,
      price: r.price == null ? null : r.price,
      price_mode: r.pm === 'total' ? 'total' : 'pp',
      people: r.pm === 'total' ? r.ppl || 1 : null,
      exit_label: r.exit || null,
      walk_min: r.walk == null ? null : r.walk,
      stars: r.stars || 0,
      tags: r.tags || [],
      note: r.note || null,
      photos: (r.photos || []).filter((u) => /^https:\/\//.test(u)).slice(0, 4),
      mission: r.mission || null,
      tilt: r.r || 0,
      cat: r.cat || null,
      here: !!r.here,
      place_id: r.place || null,
      place_lat: r.place ? (r.plat ?? null) : null,
      place_lng: r.place ? (r.plng ?? null) : null,
      ...(r.video && /^https:\/\//.test(r.video) ? { video: r.video } : {}),
      created_at: iso(r.ts),
    });
    /* ทริปเที่ยว: ที่เที่ยวแต่ละจุดเก็บเป็น jsonb (ตัดค่าที่ไม่ปลอดภัยออกก่อนส่ง) */
    const tvStop = (p) => ({
      title: String(p.title || '').slice(0, 80),
      kind: ['see', 'eat', 'stay'].includes(p.kind) ? p.kind : 'see',
      day: Math.max(1, Math.min(60, +p.day || 1)),
      note: String(p.note || '').slice(0, 500),
      cost: p.cost == null || p.cost === '' ? null : Math.max(0, Math.min(1e6, Math.round(+p.cost) || 0)),
      dur: String(p.dur || '').slice(0, 20),
      lat: typeof p.lat === 'number' ? +p.lat.toFixed(6) : null,
      lng: typeof p.lng === 'number' ? +p.lng.toFixed(6) : null,
      photos: (p.photos || []).filter((u) => /^https:\/\//.test(u)).slice(0, 4),
    });
    const tvRow = (t) => ({
      id: t.id,
      from_prov: t.from,
      to_prov: t.to,
      transport: t.tr,
      start_date: t.d0,
      end_date: t.d1,
      title: String(t.title || '').slice(0, 80),
      stops: (t.stops || []).slice(0, 30).map(tvStop),
      travel_cost: t.costTr == null || t.costTr === '' ? null : Math.round(+t.costTr) || 0,
      stay_cost: t.costStay == null || t.costStay === '' ? null : Math.round(+t.costStay) || 0,
      people: Math.max(1, Math.min(50, +t.ppl || 1)),
      status: t.status === 'draft' ? 'draft' : 'public',
      missions: (t.missions || []).slice(0, 5).map((m) => ({
        k: String(m.k || '').slice(0, 20),
        t: String(m.t || '').slice(0, 120),
        done: !!m.done,
      })),
    });
    const tvFrom = (x) => ({
      id: x.id,
      by: x.user_id,
      from: x.from_prov,
      to: x.to_prov,
      tr: x.transport,
      d0: String(x.start_date || '').slice(0, 10),
      d1: String(x.end_date || '').slice(0, 10),
      title: x.title || '',
      stops: Array.isArray(x.stops) ? x.stops : [],
      costTr: x.travel_cost,
      costStay: x.stay_cost,
      ppl: x.people || 1,
      status: x.status || 'public',
      missions: Array.isArray(x.missions) ? x.missions : [],
      ts: Date.parse(x.created_at) || Date.now(),
    });
    const fromRow = (x) => ({
      id: x.id,
      by: x.user_id,
      line: x.line_id,
      code: x.station_code,
      st: x.station_name,
      stEn: x.station_en || '',
      shop: x.shop,
      menu: x.menu || '',
      price: x.price == null ? null : +x.price,
      pm: x.price_mode || 'pp',
      ppl: x.people,
      exit: x.exit_label || '',
      walk: x.walk_min,
      stars: x.stars || 0,
      tags: x.tags || [],
      note: x.note || '',
      photos: x.photos || [],
      mission: x.mission || '',
      r: x.tilt || 0,
      cat: x.cat || null,
      here: !!x.here,
      place: x.place_id || null,
      plat: x.place_lat,
      plng: x.place_lng,
      video: x.video || null,
      ts: Date.parse(x.created_at),
    });
    const tripRow = (t) => ({
      id: t.id,
      line_id: t.line,
      station_code: t.code,
      station_name: t.st,
      roll: t.roll,
      from_name: t.from || null,
      vals: t.vals || [],
      path: t.path || [],
      mission: t.mission || null,
      budget: t.budget == null ? null : t.budget,
      kind: t.kind === 'pin' ? 'pin' : 'roll',
      group_id: t.group || null,
      created_at: iso(t.ts),
    });
    const tripFrom = (x) => ({
      id: x.id,
      by: x.user_id,
      ts: Date.parse(x.created_at),
      line: x.line_id,
      code: x.station_code,
      st: x.station_name,
      roll: x.roll,
      from: x.from_name || '',
      vals: x.vals || [],
      path: x.path || [],
      mission: x.mission || '',
      budget: x.budget,
      kind: x.kind || 'roll',
      group: x.group_id || null,
    });
    function need() {
      if (!me) {
        const e = new Error('ต้องเข้าสู่ระบบก่อน');
        e.code = 'auth';
        throw e;
      }
    }
    function fail(error) {
      const e = new Error(error.message || 'error');
      e.code = /row-level security|permission/i.test(error.message || '') ? 'rls' : error.code;
      return e;
    }
    async function loadReviews() {
      const my = ++seq;
      const { data, error } = await sb
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (my !== seq) return;
      if (error) {
        cbs.onStatus('โหลดรีวิวไม่สำเร็จ: ' + error.message);
        return;
      }
      cbs.onStatus(me ? 'ออนไลน์ · เข้าสู่ระบบแล้ว' : 'ออนไลน์ · เข้าสู่ระบบด้วย Google เพื่อโพสต์รีวิว');
      cbs.onReviews((data || []).map(fromRow), true);
    }
    async function loadTrips() {
      if (!me) {
        cbs.onTrips(null);
        return;
      }
      const { data, error } = await sb.from('trips').select('*').order('created_at', { ascending: false }).limit(800);
      if (error) return;
      cbs.onTrips((data || []).map(tripFrom));
    }
    let admin = false,
      repTimer = null,
      gTimer = null;
    const placeFrom = (x) => ({
      id: x.id,
      name: x.name,
      lat: x.lat,
      lng: x.lng,
      line: x.line_id,
      code: x.station_code,
      photo: x.photo || null,
      status: x.status,
      by: x.created_by,
      ts: Date.parse(x.created_at),
    });
    async function loadMerges() {
      if (!sb) return;
      const { data, error } = await sb.from('shop_merges').select('line_id,station_code,src,dst').limit(5000);
      if (error) return;
      cbs.onMerges &&
        cbs.onMerges((data || []).map((x) => ({ line: x.line_id, code: x.station_code, src: x.src, dst: x.dst })));
    }
    async function loadStationGeo() {
      if (!sb) return;
      const { data, error } = await sb.from('station_geo').select('line_id,station_code,lat,lng').limit(2000);
      if (error) return;
      cbs.onStationGeo &&
        cbs.onStationGeo((data || []).map((x) => ({ line: x.line_id, code: x.station_code, lat: x.lat, lng: x.lng })));
    }
    async function loadPlaces() {
      if (!sb) return;
      const { data, error } = await sb.from('places').select('*').order('created_at', { ascending: false }).limit(3000);
      if (error) return;
      cbs.onPlaces && cbs.onPlaces((data || []).map(placeFrom));
    }
    async function loadGroups() {
      if (!me) {
        cbs.onGroups && cbs.onGroups([]);
        return;
      }
      const { data: mm, error } = await sb.from('trip_members').select('group_id').eq('user_id', me.id);
      if (error) return;
      const ids = (mm || []).map((x) => x.group_id);
      if (!ids.length) {
        cbs.onGroups && cbs.onGroups([]);
        return;
      }
      const [g, m] = await Promise.all([
        sb.from('trip_groups').select('*').in('id', ids),
        sb.from('trip_members').select('*').in('group_id', ids),
      ]);
      if (g.error || m.error) return;
      cbs.onGroups &&
        cbs.onGroups(
          (g.data || []).map((x) => ({
            id: x.id,
            name: x.name,
            owner: x.owner_id,
            ts: Date.parse(x.created_at),
            members: (m.data || [])
              .filter((y) => y.group_id === x.id)
              .sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at))
              .map((y) => ({ uid: y.user_id, nick: y.nick, face: y.face || null, ch: y.ch || 0 })),
          }))
        );
    }
    function gErr(error) {
      const e = fail(error);
      if (/ไม่พบทริป/.test(error.message || '')) e.code = 'notfound';
      else if (/เต็ม/.test(error.message || '')) e.code = 'full';
      return e;
    }
    async function setUser(u) {
      me = u || null;
      A.signedIn = !!me;
      const md = (me && me.user_metadata) || {};
      admin = false;
      if (me) {
        try {
          const { data } = await sb.from('profiles').select('role').eq('id', me.id).maybeSingle();
          admin = !!data && data.role === 'admin';
        } catch (e) {}
      }
      cbs.onMe(
        me
          ? { id: me.id, name: md.full_name || md.name || '', owner: false, admin }
          : { id: null, name: '', owner: false, admin: false }
      );
      await loadTrips();
      await loadGroups();
      await loadPlaces();
      clearInterval(gTimer);
      if (me)
        gTimer = setInterval(() => {
          loadTrips();
          loadGroups();
        }, 20000);
      clearInterval(repTimer);
      if (admin) {
        await loadReports();
        repTimer = setInterval(loadReports, 30000);
      } else cbs.onReports([]);
    }
    async function loadReports() {
      if (!admin) return;
      const { data, error } = await sb.from('reports').select('*').order('created_at', { ascending: false }).limit(300);
      if (error) return;
      cbs.onReports(
        (data || []).map((x) => ({
          id: x.id,
          reviewId: x.review_id,
          category: x.category,
          reason: x.reason || '',
          src: x.source,
          by: x.reporter_id,
          ts: Date.parse(x.created_at),
        }))
      );
    }
    const A = {
      name: 'supabase',
      canSignIn: !!(SUPABASE_URL && SUPABASE_ANON_KEY),
      canSave: true,
      canGroup: !!(SUPABASE_URL && SUPABASE_ANON_KEY),
      signedIn: false,
      async start(cb) {
        cbs = cb;
        if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !window.supabase) {
          cb.onStatus('โหมดทดลอง: ยังไม่ได้ใส่ค่า Supabase · บันทึกในเครื่องนี้');
          A.canSignIn = false;
          return false;
        }
        sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' },
        });
        const {
          data: { session },
        } = await sb.auth.getSession();
        await setUser(session && session.user);
        sb.auth.onAuthStateChange((_e, s) => {
          const u = s && s.user;
          if ((u && u.id) !== (me && me.id)) setUser(u);
        });
        loadStationGeo();
        loadMerges();
        await loadReviews();
        if (!me) loadPlaces();
        setInterval(loadPlaces, 60000);
        sb.channel('reviews-live')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
            clearTimeout(timer);
            timer = setTimeout(loadReviews, 300);
          })
          .subscribe();
        setInterval(loadReviews, 30000);
        return true;
      },
      async saveReview(r) {
        need();
        let { error } = await sb.from('reviews').upsert(toRow(r));
        if (error && error.code === '23514' && /^mt:/.test(r.place || '')) {
          // ฐานข้อมูลยังไม่รู้จักรหัสร้านแบบ mt: (ยังไม่ได้รัน setup.sql v3.4) — เก็บรีวิวไว้ก่อนโดยไม่ผูกรหัสร้าน
          ({ error } = await sb.from('reviews').upsert(toRow({ ...r, place: null })));
        }
        if (error) throw fail(error);
        await loadReviews();
      },
      async deleteReview(id) {
        need();
        const { error } = await sb.from('reviews').delete().eq('id', id);
        if (error) throw fail(error);
        await loadReviews();
      },
      async saveTrip(t) {
        if (!me) return;
        const { error } = await sb.from('trips').upsert(tripRow(t));
        if (error) throw fail(error);
      },
      async deleteTrip(id) {
        if (!me) return;
        const { error } = await sb.from('trips').delete().eq('id', id);
        if (error) throw fail(error);
        await loadTrips();
      },
      /* ---------- v4.0 เที่ยวประเทศไทย ---------- */
      async travelCounts() {
        if (!sb) return {};
        const { data, error } = await sb.from('travel_counts').select('to_prov,n');
        if (error) throw fail(error);
        const o = {};
        (data || []).forEach((x) => (o[x.to_prov] = +x.n || 0));
        return o;
      },
      async listTravels(prov) {
        if (!sb) return [];
        const { data, error } = await sb
          .from('travels')
          .select('*')
          .eq('to_prov', prov)
          .eq('status', 'public')
          .order('created_at', { ascending: false })
          .range(0, 49);
        if (error) throw fail(error);
        return (data || []).map(tvFrom);
      },
      async myTravels() {
        if (!sb || !me) return [];
        const { data, error } = await sb
          .from('travels')
          .select('*')
          .eq('user_id', me.id)
          .order('created_at', { ascending: false })
          .range(0, 99);
        if (error) throw fail(error);
        return (data || []).map(tvFrom);
      },
      async getTravel(id) {
        if (!sb) return null;
        const { data, error } = await sb.from('travels').select('*').eq('id', id).maybeSingle();
        if (error) throw fail(error);
        return data ? tvFrom(data) : null;
      },
      async saveTravel(t) {
        need();
        const { error } = await sb.from('travels').upsert(tvRow(t));
        if (error) throw fail(error);
      },
      async deleteTravel(id) {
        need();
        const { error } = await sb.from('travels').delete().eq('id', id);
        if (error) throw fail(error);
      },
      async reportTravel(travelId, category, reason) {
        need();
        const { error } = await sb.from('travel_reports').upsert(
          {
            id: `${travelId}:${me.id}`.slice(0, 160),
            travel_id: travelId,
            category,
            reason: reason ? String(reason).slice(0, 200) : null,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (error) throw fail(error);
      },
      async travelReports() {
        if (!sb || !admin) return [];
        const { data, error } = await sb
          .from('travel_reports')
          .select('*')
          .order('created_at', { ascending: false })
          .range(0, 199);
        if (error) throw fail(error);
        return (data || []).map((x) => ({
          id: x.id,
          travelId: x.travel_id,
          category: x.category,
          reason: x.reason || '',
          by: x.reporter_id,
          ts: Date.parse(x.created_at) || Date.now(),
        }));
      },
      async setTravelStatus(id, status) {
        need();
        const { error } = await sb.from('travels').update({ status }).eq('id', id);
        if (error) throw fail(error);
      },
      async clearTravelReports(travelId) {
        need();
        const { error } = await sb.from('travel_reports').delete().eq('travel_id', travelId);
        if (error) throw fail(error);
      },
      async uploadVideo(blob) {
        need();
        const path = `${me.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.mp4`;
        const { error } = await sb.storage.from('review-videos').upload(path, blob, {
          contentType: blob.type && /quicktime/.test(blob.type) ? 'video/quicktime' : 'video/mp4',
          upsert: false,
        });
        if (error) throw fail(error);
        return sb.storage.from('review-videos').getPublicUrl(path).data.publicUrl;
      },
      async uploadPhoto(blob) {
        need();
        const path = `${me.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.jpg`;
        const { error } = await sb.storage
          .from('review-photos')
          .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw fail(error);
        return sb.storage.from('review-photos').getPublicUrl(path).data.publicUrl;
      },
      async profiles(ids) {
        if (!sb || !ids.length) return {};
        const { data } = await sb.from('reviewer_names').select('id,masked_name').in('id', ids);
        const o = {};
        (data || []).forEach((x) => {
          o[x.id] = x.masked_name || '';
        });
        if (me && ids.includes(me.id)) {
          const md = me.user_metadata || {};
          o[me.id] = md.full_name || md.name || o[me.id] || '';
        }
        return o;
      },
      async report(rp) {
        need();
        const { error } = await sb.from('reports').upsert(
          {
            id: rp.id,
            review_id: rp.reviewId,
            category: rp.category,
            reason: rp.reason || null,
            source: rp.src === 'user' ? 'user' : 'rule',
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (error) throw fail(error);
        if (admin) loadReports();
      },
      async deleteReport(id) {
        const { error } = await sb.from('reports').delete().eq('id', id);
        if (error) throw fail(error);
        if (admin) loadReports();
      },
      async moderate(r) {
        if (!me) return null;
        try {
          const { data, error } = await sb.functions.invoke('moderate-review', { body: { review_id: r.id } });
          if (error || !data || typeof data.flag !== 'boolean') return null;
          if (admin && data.flag) setTimeout(loadReports, 500);
          return {
            flag: data.flag,
            category: data.category,
            reason: data.reason,
            src: data.source || 'ai',
            reported: !!data.flag,
          };
        } catch (e) {
          return null;
        }
      },
      async createGroup(o) {
        need();
        const { data, error } = await sb.rpc('create_trip_group', {
          p_name: o.name || '',
          p_nick: o.nick || '',
          p_face: o.face || null,
          p_ch: o.ch || 0,
        });
        if (error) throw gErr(error);
        await loadGroups();
        return data;
      },
      async joinGroup(code, o) {
        need();
        const { data, error } = await sb.rpc('join_trip_group', {
          p_code: code,
          p_nick: o.nick || '',
          p_face: o.face || null,
          p_ch: o.ch || 0,
        });
        if (error) throw gErr(error);
        await loadGroups();
        await loadTrips();
        return data;
      },
      async updateMember(gid, o) {
        if (!me) return;
        const { error } = await sb
          .from('trip_members')
          .update({ nick: o.nick, face: o.face || null, ch: o.ch || 0 })
          .eq('group_id', gid)
          .eq('user_id', me.id);
        if (error) throw fail(error);
        await loadGroups();
      },
      async leaveGroup(gid) {
        need();
        const { error } = await sb.from('trip_members').delete().eq('group_id', gid).eq('user_id', me.id);
        if (error) throw fail(error);
        await loadGroups();
      },
      async addPlace(p) {
        need();
        const { error } = await sb.from('places').insert({
          id: p.id,
          name: p.name,
          lat: p.lat,
          lng: p.lng,
          line_id: p.line,
          station_code: p.code,
          photo: /^https:\/\//.test(p.photo || '') ? p.photo : null,
        });
        if (error) {
          const e = fail(error);
          if (/วันละ/.test(error.message || '')) e.code = 'limit';
          else if (/ยังไม่มีพิกัด/.test(error.message || '')) e.code = 'nogeo';
          else if (/ไม่เกิน/.test(error.message || '')) e.code = 'far';
          throw e;
        }
        await loadPlaces();
      },
      async setPlaceStatus(id, status) {
        const { error } = await sb.from('places').update({ status }).eq('id', id);
        if (error) throw fail(error);
        await loadPlaces();
      },
      async deletePlace(id) {
        const { error } = await sb.from('places').delete().eq('id', id);
        if (error) throw fail(error);
        await loadPlaces();
      },
      async pageReviews(o) {
        if (!sb) return [];
        let q = sb.from('reviews').select('*').eq('line_id', o.line);
        if (o.code) q = q.eq('station_code', o.code);
        q = q.order('created_at', { ascending: false }).range(o.offset, o.offset + o.limit - 1);
        const t = String(o.q || '')
          .replace(/[%_,()*\\:"']/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (t) {
          const p = '%' + t + '%';
          q = q.or(`shop.ilike.${p},menu.ilike.${p},station_name.ilike.${p},note.ilike.${p}`);
        }
        const { data, error } = await q;
        if (error) throw fail(error);
        return (data || []).map(fromRow);
      },
      async likes(line) {
        if (!sb) return [];
        const { data, error } = await sb
          .from('shop_likes')
          .select('station_code,shop_key,user_id')
          .eq('line_id', line)
          .limit(20000);
        if (error) throw fail(error);
        return (data || []).map((x) => ({ line, code: x.station_code, k: x.shop_key, u: x.user_id }));
      },
      async like(line, code, k) {
        need();
        const { error } = await sb
          .from('shop_likes')
          .upsert({ line_id: line, station_code: code, shop_key: k }, { ignoreDuplicates: true });
        if (error) throw fail(error);
      },
      async unlike(line, code, k) {
        need();
        const { error } = await sb
          .from('shop_likes')
          .delete()
          .eq('line_id', line)
          .eq('station_code', code)
          .eq('shop_key', k)
          .eq('user_id', me.id);
        if (error) throw fail(error);
      },
      async mergeShops(rows) {
        if (!rows.length) return;
        const { error } = await sb
          .from('shop_merges')
          .upsert(rows.map((r) => ({ line_id: r.line, station_code: r.code, src: r.src, dst: r.dst })));
        if (error) throw fail(error);
        await loadMerges();
      },
      async setStationGeo(line, code, lat, lng) {
        const { error } = await sb.from('station_geo').upsert({ line_id: line, station_code: code, lat, lng });
        if (error) throw fail(error);
        await loadStationGeo();
      },
      async refreshGroups() {
        if (!me) return;
        await loadTrips();
        await loadGroups();
      },
      async saveFile(blob, name) {
        const u = URL.createObjectURL(blob),
          a = document.createElement('a');
        a.href = u;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 5000);
        return { status: 'saved' };
      },
      async signIn() {
        if (!sb) {
          const e = new Error('ยังไม่ได้เชื่อม Supabase');
          e.code = 'nosb';
          throw e;
        }
        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: location.origin + location.pathname },
        });
        if (error) throw error;
      },
      async signOut() {
        if (!sb) return;
        await sb.auth.signOut();
        await setUser(null);
      },
    };
    return A;
  })();
}
