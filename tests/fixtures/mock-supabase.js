/* Supabase จำลองสำหรับเทสต์: เก็บข้อมูลใน window.__db (seed ผ่าน window.__seed) */
window.__db = Object.assign(
  {
    reviews: [],
    trips: [],
    reports: [],
    profiles: [],
    reviewer_names: [],
    trip_groups: [],
    trip_members: [],
    places: [],
    station_geo: [],
    shop_merges: [],
    shop_likes: [],
    travels: [],
  },
  JSON.parse(localStorage.getItem('__seed') || '{}'),
  window.__seed || {}
);
window.__files = {};
window.supabase = {
  createClient() {
    const U = window.__user || null;
    const user = U ? { id: U.id, user_metadata: { full_name: U.name } } : null;
    function q(table) {
      let filters = [],
        op = 'select',
        payload = null,
        single = false;
      const b = {
        select() {
          return b;
        },
        order(k, o) {
          b.ord = [k, o];
          return b;
        },
        range(a, c) {
          b.rg = [a, c];
          return b;
        },
        or(str) {
          const t = (str.match(/ilike\.%([^%]*)%/) || [])[1] || '';
          filters.push((r) =>
            ['shop', 'menu', 'station_name', 'note'].some((k) =>
              String(r[k] || '')
                .toLowerCase()
                .includes(t.toLowerCase())
            )
          );
          return b;
        },
        limit() {
          return b;
        },
        eq(k, v) {
          filters.push((r) => r[k] === v);
          return b;
        },
        in(k, vs) {
          filters.push((r) => vs.includes(r[k]));
          return b;
        },
        maybeSingle() {
          single = true;
          return b;
        },
        upsert(r, o) {
          op = 'upsert';
          payload = r;
          b.o = o || {};
          return b;
        },
        update(r) {
          op = 'update';
          payload = r;
          return b;
        },
        insert(r) {
          op = 'insert';
          payload = r;
          return b;
        },
        delete() {
          op = 'delete';
          return b;
        },
        then(res, rej) {
          const T = window.__db[table] || (window.__db[table] = []);
          let out = { data: null, error: null };
          if (table === 'travel_counts') {
            const m = {};
            window.__db.travels
              .filter((t) => (t.status || 'public') === 'public')
              .forEach((t) => (m[t.to_prov] = (m[t.to_prov] || 0) + 1));
            out.data = Object.entries(m).map(([to_prov, n]) => ({ to_prov, n }));
          } else if (op === 'select') {
            out.data = T.filter((r) => filters.every((f) => f(r)));
            if (b.ord && b.ord[0] === 'created_at')
              out.data = out.data
                .slice()
                .sort((x, y) => (y.created_at > x.created_at ? 1 : -1) * (b.ord[1] && b.ord[1].ascending ? -1 : 1));
            if (b.rg) out.data = out.data.slice(b.rg[0], b.rg[1] + 1);
            if (single) out.data = out.data[0] || null;
          } else if (op === 'upsert') {
            const i =
              table === 'shop_likes'
                ? T.findIndex(
                    (x) =>
                      x.shop_key === payload.shop_key && x.station_code === payload.station_code && x.user_id === U.id
                  )
                : T.findIndex((x) =>
                    payload.id != null
                      ? x.id === payload.id
                      : x.line_id === payload.line_id &&
                        x.station_code === payload.station_code &&
                        payload.station_code != null
                  );
            if (i >= 0) {
              if (!b.o.ignoreDuplicates) T[i] = { ...T[i], ...payload };
            } else T.push({ user_id: U.id, created_at: new Date().toISOString(), ...payload });
          } else if (op === 'insert') {
            const adm = (window.__db.profiles.find((p) => p.id === U.id) || {}).role === 'admin';
            T.push({
              created_by: U.id,
              status: adm ? 'approved' : 'pending',
              created_at: new Date().toISOString(),
              ...payload,
            });
          } else if (op === 'update') {
            T.forEach((r, i) => {
              if (filters.every((f) => f(r))) T[i] = { ...r, ...payload };
            });
          } else if (op === 'delete') {
            const keep = T.filter((r) => !filters.every((f) => f(r)));
            T.length = 0;
            T.push(...keep);
          }
          return Promise.resolve(out).then(res, rej);
        },
      };
      return b;
    }
    return {
      auth: {
        getSession: async () => ({ data: { session: user ? { user } : null } }),
        onAuthStateChange() {},
        signInWithOAuth: async () => ({}),
        signOut: async () => ({}),
      },
      rpc: async (name, a) => {
        const D = window.__db;
        if (name === 'create_trip_group') {
          const id = 'WHPMV2';
          D.trip_groups.push({ id, name: a.p_name, owner_id: U.id, created_at: new Date().toISOString() });
          D.trip_members.push({
            group_id: id,
            user_id: U.id,
            nick: a.p_nick,
            face: a.p_face,
            ch: a.p_ch,
            joined_at: new Date().toISOString(),
          });
          return { data: id, error: null };
        }
        if (name === 'join_trip_group') {
          const id = a.p_code.toUpperCase().replace(/[^A-Z0-9]/g, '');
          if (!D.trip_groups.some((g) => g.id === id)) return { data: null, error: { message: 'ไม่พบทริปนี้' } };
          D.trip_members = D.trip_members.filter((m) => !(m.group_id === id && m.user_id === U.id));
          D.trip_members.push({
            group_id: id,
            user_id: U.id,
            nick: a.p_nick,
            face: a.p_face,
            ch: a.p_ch,
            joined_at: new Date().toISOString(),
          });
          return { data: id, error: null };
        }
      },
      functions: { invoke: async () => ({ data: null, error: { message: 'x' } }) },
      from: q,
      channel() {
        const c = {
          on() {
            return c;
          },
          subscribe() {
            return c;
          },
        };
        return c;
      },
      storage: {
        from(bucket) {
          return {
            upload: async (p, blob) => {
              window.__files[bucket + '/' + p] = blob;
              return { error: null };
            },
            getPublicUrl: (p) => ({
              data: { publicUrl: 'https://demo.supabase.co/storage/v1/object/public/' + bucket + '/' + p },
            }),
          };
        },
      },
    };
  },
};
