/* อ่านวันที่ถ่ายและพิกัดจากรูป JPEG (EXIF) แบบเบา ๆ ไม่ต้องใช้ไลบรารี
   คืนค่า { date: 'yyyy-mm-dd' | null, lat: number | null, lng: number | null }
   รูปที่ไม่มีข้อมูล (หรือมือถือตัดพิกัดออก) ได้ค่า null — ผู้ใช้ใส่เองได้เหมือนเดิม */
export async function readExif(file) {
  const out = { date: null, lat: null, lng: null };
  try {
    const buf = await file.slice(0, 256 * 1024).arrayBuffer();
    const v = new DataView(buf);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return out;
    let o = 2;
    while (o + 4 < v.byteLength) {
      const mk = v.getUint16(o),
        len = v.getUint16(o + 2);
      if (mk === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return parseTiff(v, o + 10, out);
      if ((mk & 0xff00) !== 0xff00 || mk === 0xffda) break;
      o += 2 + len;
    }
  } catch (e) {}
  return out;
}

function parseTiff(v, t, out) {
  const le = v.getUint16(t) === 0x4949;
  const u16 = (p) => v.getUint16(p, le),
    u32 = (p) => v.getUint32(p, le);
  const ifd = (p) => {
    const n = u16(p),
      m = {};
    for (let i = 0; i < n; i++) {
      const e = p + 2 + i * 12;
      m[u16(e)] = { type: u16(e + 2), count: u32(e + 4), at: e + 8 };
    }
    return m;
  };
  const off = (en) => t + u32(en.at);
  const ascii = (en) => {
    const p = en.count > 4 ? off(en) : en.at;
    let s = '';
    for (let i = 0; i < en.count - 1; i++) s += String.fromCharCode(v.getUint8(p + i));
    return s;
  };
  const rat3 = (en) => {
    const p = off(en),
      r = (k) => u32(p + k * 8) / (u32(p + k * 8 + 4) || 1);
    return r(0) + r(1) / 60 + r(2) / 3600;
  };
  const ifd0 = ifd(t + u32(t + 4));
  // วันที่ถ่าย: DateTimeOriginal (0x9003) ใน Exif IFD ถ้าไม่มีใช้ DateTime (0x0132)
  let ds = null;
  if (ifd0[0x8769]) {
    const ex = ifd(t + u32(ifd0[0x8769].at));
    if (ex[0x9003]) ds = ascii(ex[0x9003]);
  }
  if (!ds && ifd0[0x0132]) ds = ascii(ifd0[0x0132]);
  const m = ds && ds.match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (m && m[1] !== '0000') out.date = `${m[1]}-${m[2]}-${m[3]}`;
  if (ifd0[0x8825]) {
    const g = ifd(t + u32(ifd0[0x8825].at));
    if (g[2] && g[4]) {
      let lat = rat3(g[2]),
        lng = rat3(g[4]);
      const ref = (k) => (g[k] ? String.fromCharCode(v.getUint8(g[k].at)) : '');
      if (ref(1) === 'S') lat = -lat;
      if (ref(3) === 'W') lng = -lng;
      if (isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat || lng)) {
        out.lat = +lat.toFixed(6);
        out.lng = +lng.toFixed(6);
      }
    }
  }
  return out;
}
