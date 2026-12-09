import { Store } from '@store';
import { $, S, ac, set_ac } from '../core.js';
import {
  CH,
  CW,
  ENC,
  recBlob,
  recBusy,
  recDest,
  recExt,
  set_ENC,
  set_recBlob,
  set_recBusy,
  set_recDest,
  set_recExt,
  set_story,
  story,
} from './story.js';
import { buildStory, curSel, playStory } from './map.js';

export let MUXP, inApp, sharing, shareT;

export function loadMuxer() {
  if (window.Mp4Muxer) return Promise.resolve(window.Mp4Muxer);
  if (MUXP) return MUXP;
  MUXP = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.js';
    sc.onload = () => (window.Mp4Muxer ? res(window.Mp4Muxer) : rej(new Error('muxer')));
    sc.onerror = () => {
      MUXP = null;
      rej(new Error('muxer'));
    };
    document.head.appendChild(sc);
  });
  return MUXP;
}
export async function pickAvc(w = CW, h = CH, br = 5e6) {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  for (const codec of ['avc1.42001f', 'avc1.4d001f', 'avc1.42002a', 'avc1.640028', 'avc1.640032']) {
    try {
      const c = { codec, width: w, height: h, bitrate: br, framerate: 30, avc: { format: 'avc' } };
      const r = await VideoEncoder.isConfigSupported(c);
      if (r && r.supported) return c;
    } catch (e) {}
  }
  return null;
}
export async function pickAac(force) {
  if (!window.AudioEncoder || !window.AudioData || (!S.snd && !force)) return null;
  try {
    const c = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 96000, aac: { format: 'aac' } };
    const r = await AudioEncoder.isConfigSupported(c);
    return r && r.supported ? c : null;
  } catch (e) {
    return null;
  }
}
export async function renderCues(cues, dur, sr, aud) {
  const oc = new OfflineAudioContext(1, Math.ceil(sr * (dur + 0.3)), sr);
  for (const a of aud || []) {
    try {
      const ab = await (await fetch(a.src)).arrayBuffer(),
        b = await oc.decodeAudioData(ab),
        src = oc.createBufferSource(),
        g = oc.createGain();
      src.buffer = b;
      g.gain.value = 0.9;
      src.connect(g);
      g.connect(oc.destination);
      src.start(a.t, 0, Math.min(a.dur, b.duration));
    } catch (e) {}
  }
  cues.forEach((q) => {
    const o = oc.createOscillator(),
      g = oc.createGain();
    o.frequency.value = q.f;
    g.gain.setValueAtTime(q.v || 0.08, q.t);
    g.gain.exponentialRampToValueAtTime(0.0001, q.t + q.d);
    o.connect(g);
    g.connect(oc.destination);
    o.start(q.t);
    o.stop(q.t + q.d + 0.02);
  });
  return (await oc.startRendering()).getChannelData(0);
}
/* เขียนเสียง AAC ลง MP4 · Safari 26 ส่ง description ของ AAC ผิด (WebKit bug 302253) เลยใส่ AudioSpecificConfig ที่ถูกเอง (AAC-LC 48kHz โมโน = 0x11 0x88) */
export async function encPcm(mux, ac2, pcm, sr) {
  let err = null;
  const dc = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, description: new Uint8Array([0x11, 0x88]) };
  const ae = new AudioEncoder({
    output: (ch, meta) => mux.addAudioChunk(ch, { ...(meta || {}), decoderConfig: dc }),
    error: (e) => {
      err = e;
    },
  });
  ae.configure(ac2);
  for (let o = 0; o < pcm.length; o += 4800) {
    const n = Math.min(4800, pcm.length - o);
    const ad = new AudioData({
      format: 'f32-planar',
      sampleRate: sr,
      numberOfFrames: n,
      numberOfChannels: 1,
      timestamp: Math.round((o / sr) * 1e6),
      data: pcm.slice(o, o + n),
    });
    ae.encode(ad);
    ad.close();
  }
  await ae.flush();
  ae.close();
  if (err) throw err;
}
export function seekV(v, t) {
  return new Promise((res) => {
    if (Math.abs(v.currentTime - t) < 1e-3 && v.readyState >= 2) return res();
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      v.removeEventListener('seeked', fin);
      clearTimeout(to);
      res();
    };
    const to = setTimeout(fin, 2500);
    v.addEventListener('seeked', fin);
    try {
      v.currentTime = t;
    } catch (e) {
      fin();
    }
  });
}
export async function compressVideo(file, start, dur, onProg) {
  try {
    const b = await compressVideo0(file, start, dur, onProg, true);
    if (b) return b;
  } catch (e) {
    console.warn('rt compress', (e && (e.stack || e.message)) || e);
  }
  return compressVideo0(file, start, dur, onProg, false);
}
export async function compressVideo0(file, start, dur, onProg, rtOk) {
  if (!window.VideoEncoder) return null;
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  const url = URL.createObjectURL(file);
  v.src = url;
  try {
    await new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('load')), 15000);
      v.onloadeddata = () => {
        clearTimeout(to);
        res();
      };
      v.onerror = () => {
        clearTimeout(to);
        rej(new Error('decode'));
      };
      v.load();
    });
    try {
      await v.play();
      v.pause();
    } catch (e) {}
    const D = Math.max(0.5, Math.min(dur, (isFinite(v.duration) ? v.duration : dur) - start)),
      k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight)),
      w = Math.max(16, Math.round((v.videoWidth * k) / 2) * 2),
      h = Math.max(16, Math.round((v.videoHeight * k) / 2) * 2);
    const vc = await pickAvc(w, h, 2.2e6);
    if (!vc) return null;
    const M = await loadMuxer();
    let pcm = null;
    const ac2 = await pickAac(true);
    if (ac2 && file.size < 200e6) {
      try {
        const ab = await file.arrayBuffer(),
          oc = new OfflineAudioContext(1, Math.ceil(48000 * D), 48000),
          b = await oc.decodeAudioData(ab),
          src = oc.createBufferSource();
        src.buffer = b;
        src.connect(oc.destination);
        src.start(0, start, D);
        pcm = (await oc.startRendering()).getChannelData(0);
      } catch (e) {
        pcm = null;
      }
    }
    const target = new M.ArrayBufferTarget(),
      mux = new M.Muxer({
        target,
        video: { codec: 'avc', width: w, height: h, frameRate: 30 },
        audio: pcm ? { codec: 'aac', numberOfChannels: 1, sampleRate: 48000 } : undefined,
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });
    let err = null;
    const ve = new VideoEncoder({
      output: (ch, meta) => mux.addVideoChunk(ch, meta),
      error: (e) => {
        err = e;
      },
    });
    ve.configure(vc);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d'),
      N = Math.max(1, Math.floor(D * 30));
    let rt = false;
    if (rtOk && v.requestVideoFrameCallback) {
      /* เล่นจริงแล้วจับทุกเฟรม: ใช้เวลาเท่าความยาววิดีโอ (เร็วกว่าการเลื่อนทีละเฟรม) */ await seekV(v, start);
      let n = 0,
        last = -1;
      rt = await new Promise((res) => {
        const to = setTimeout(() => res(n > D * 10), (D + 8) * 1000);
        const cb = (now, md) => {
          if (err) {
            clearTimeout(to);
            return res(false);
          }
          const mt = md.mediaTime - start;
          if (mt >= D - 0.001 || v.ended) {
            clearTimeout(to);
            return res(n > 0);
          }
          if (mt >= 0 && mt > last + 1 / 30 - 0.006) {
            c.drawImage(v, 0, 0, w, h);
            const fr = new VideoFrame(cv, { timestamp: Math.round((n * 1e6) / 30), duration: Math.round(1e6 / 30) });
            ve.encode(fr, { keyFrame: n % 30 === 0 });
            fr.close();
            n++;
            last = mt;
            onProg && onProg(mt / D);
          }
          v.requestVideoFrameCallback(cb);
        };
        v.requestVideoFrameCallback(cb);
        v.play().catch(() => {
          clearTimeout(to);
          res(false);
        });
      });
      v.pause();
      if (!rt) {
        await ve.flush().catch(() => {});
        ve.close();
        throw new Error('rvfc');
      }
    }
    if (!rt)
      for (let i = 0; i < N; i++) {
        if (err) throw err;
        await seekV(v, start + i / 30);
        c.drawImage(v, 0, 0, w, h);
        const fr = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / 30), duration: Math.round(1e6 / 30) });
        ve.encode(fr, { keyFrame: i % 30 === 0 });
        fr.close();
        {
          const w0 = Date.now();
          while (ve.encodeQueueSize > 6 && !err) {
            if (Date.now() - w0 > 8000) throw new Error('encoder stalled');
            await new Promise((r) => setTimeout(r, 4));
          }
        }
        if (i % 3 === 0) onProg && onProg(i / N);
      }
    await ve.flush();
    ve.close();
    if (pcm) {
      try {
        await encPcm(mux, ac2, pcm, 48000);
      } catch (e) {
        console.warn('vid audio', (e && e.message) || e);
      }
    }
    if (err) throw err;
    mux.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute('src');
    try {
      v.load();
    } catch (e) {}
  }
}
export async function encodeStory(onProg) {
  set_ENC(true);
  try {
    return await encodeStory0(onProg);
  } finally {
    set_ENC(false);
  }
}
export async function encodeStory0(onProg) {
  const vc = await pickAvc();
  if (!vc) return null;
  const M = await loadMuxer();
  const aud = story.aud || [],
    ac2 = await pickAac(aud.length > 0);
  const target = new M.ArrayBufferTarget(),
    mux = new M.Muxer({
      target,
      video: { codec: 'avc', width: CW, height: CH, frameRate: 30 },
      audio: ac2 ? { codec: 'aac', numberOfChannels: 1, sampleRate: 48000 } : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });
  let err = null;
  const ve = new VideoEncoder({
    output: (ch, meta) => mux.addVideoChunk(ch, meta),
    error: (e) => {
      err = e;
    },
  });
  ve.configure(vc);
  const cv = $('stCv'),
    c = cv.getContext('2d'),
    N = Math.ceil(story.dur * 30) + 1;
  for (let i = 0; i < N; i++) {
    if (err) throw err;
    const t = Math.min(i / 30, story.dur);
    if (story.prep) await story.prep(t);
    story.draw(c, t);
    const fr = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / 30), duration: Math.round(1e6 / 30) });
    ve.encode(fr, { keyFrame: i % 60 === 0 });
    fr.close();
    {
      const w0 = Date.now();
      while (ve.encodeQueueSize > 6 && !err) {
        if (Date.now() - w0 > 8000) throw new Error('encoder stalled');
        await new Promise((r) => setTimeout(r, 4));
      }
    }
    if (i % 6 === 0) {
      onProg && onProg(i / N);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  await ve.flush();
  ve.close();
  if (ac2) {
    try {
      const sr = 48000,
        pcm = await renderCues(S.snd ? story.cues : [], story.dur, sr, aud);
      await encPcm(mux, ac2, pcm, sr);
    } catch (e) {
      console.warn('audio', (e && e.message) || e);
    }
  }
  if (err) throw err;
  mux.finalize();
  const out = new Blob([target.buffer], { type: 'video/mp4' });
  out._silent = !ac2 && (!!S.snd || aud.length > 0);
  return out;
}
export async function recLegacy() {
  if (recBusy || !curSel) return;
  const cv = $('stCv');
  if (!window.MediaRecorder || !cv.captureStream) {
    $('stMsg').textContent = 'เบราว์เซอร์นี้อัดวิดีโอในหน้าไม่ได้ ใช้การอัดหน้าจอของมือถือตอนกดเล่นแทน';
    return;
  }
  const types = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mime = types.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  set_recExt(mime.includes('mp4') ? 'mp4' : 'webm');
  set_story(await buildStory(curSel));
  let stream;
  try {
    stream = cv.captureStream(30);
  } catch (e) {
    $('stMsg').textContent = 'อัดวิดีโอไม่ได้ในเบราว์เซอร์นี้ ใช้การอัดหน้าจอของมือถือตอนกดเล่นแทน';
    return;
  }
  try {
    set_ac(ac || new (window.AudioContext || window.webkitAudioContext)());
    await ac.resume();
    set_recDest(ac.createMediaStreamDestination());
    recDest.stream.getAudioTracks().forEach((tk) => stream.addTrack(tk));
  } catch (e) {
    set_recDest(null);
  }
  let mr;
  try {
    mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : {});
  } catch (e) {
    $('stMsg').textContent = 'เริ่มอัดวิดีโอไม่ได้ ใช้การอัดหน้าจอแทน';
    return;
  }
  const chunks = [];
  mr.ondataavailable = (e) => {
    if (e.data && e.data.size) chunks.push(e.data);
  };
  set_recBusy(true);
  $('story').classList.add('rec');
  $('stVid').hidden = true;
  $('stCv').hidden = false;
  $('stSave').hidden = true;
  $('stShare').hidden = true;
  mr.onstop = () => {
    set_recBusy(false);
    set_recDest(null);
    $('story').classList.remove('rec');
    set_recBlob(new Blob(chunks, { type: mime || 'video/webm' }));
    const v = $('stVid');
    if (v.src) URL.revokeObjectURL(v.src);
    v.src = URL.createObjectURL(recBlob);
    v.hidden = false;
    $('stCv').hidden = true;
    afterRec();
    v.onloadedmetadata = () => {
      const d = v.duration;
      if (story && isFinite(d) && d > 0 && d < story.dur * 0.6)
        $('stMsg').textContent +=
          ` · คำเตือน: ไฟล์ยาวแค่ ${d.toFixed(1)} วิ (ควรได้ ${Math.round(story.dur)} วิ) ลองกดอัดใหม่โดยไม่สลับแอประหว่างอัด`;
      v.onloadedmetadata = null;
    };
  };
  mr.start();
  playStory(
    () => setTimeout(() => mr.state !== 'inactive' && mr.stop(), 400),
    (t) => {
      $('stMsg').textContent = `กำลังอัด ${Math.floor(t)}/${Math.round(story.dur)} วิ อย่าปิดหน้านี้`;
    }
  );
}
export function recFile() {
  const nm =
    String((story && story.name) || 'taotoy-clip')
      .replace(/[^\p{L}\p{N} _.-]/gu, '')
      .trim() || 'taotoy-clip';
  return new File([recBlob], `${nm}.${recExt}`, { type: recExt === 'mp4' ? 'video/mp4' : 'video/webm' });
}
export function canShareFile() {
  try {
    return !!(recBlob && navigator.canShare && navigator.share && navigator.canShare({ files: [recFile()] }));
  } catch (e) {
    return false;
  }
}
export function afterRec() {
  const share = canShareFile(),
    mb = (recBlob.size / 1048576).toFixed(1),
    long = story && story.dur > 60 ? ` · ยาว ${Math.round(story.dur)} วิ IG จะแบ่งเป็นหลายสตอรี่ให้เอง` : '';
  $('stShare').hidden = !share;
  $('stSave').hidden = !Store.canSave;
  $('stMsg').textContent = share
    ? `อัดเสร็จแล้ว (${mb} MB) กด "แชร์ไปสตอรี่ / TikTok" แล้วเลือก Instagram หรือ TikTok · อยากเก็บไว้ก่อน เลือก "บันทึกวิดีโอ" ในเมนูแชร์${long}`
    : inApp
      ? 'อัดเสร็จแล้ว แต่เบราว์เซอร์ในแอปนี้แชร์/บันทึกไฟล์ไม่ได้ กด ⋯ มุมขวาบน แล้วเลือก "เปิดใน Safari/Chrome" แล้วทำคลิปอีกครั้ง'
      : Store.canSave
        ? `อัดเสร็จแล้ว (${mb} MB, .${recExt}) กด "บันทึกลงเครื่อง" แล้วอัปโหลดในแอป IG หรือ TikTok${long}`
        : 'อัดเสร็จแล้ว แต่หน้านี้บันทึกไฟล์ไม่ได้ กดค้างที่วิดีโอเพื่อบันทึก หรือใช้การอัดหน้าจอ';
  if (recBlob && recBlob._silent)
    $('stMsg').textContent += ' · เครื่องนี้ใส่เสียงในไฟล์ไม่ได้ (iPhone ต้อง iOS 26 ขึ้นไป) ใส่เพลงเพิ่มในแอป IG / TikTok ได้เลย';
  else if (!S.snd) $('stMsg').textContent += ' · เสียงปิดอยู่ในตั้งค่า คลิปเลยไม่มีเสียง';
  if (recExt !== 'mp4')
    $('stMsg').textContent +=
      ' · หมายเหตุ: เครื่องนี้อัดได้เป็น .webm ซึ่ง IG บน iPhone อาจไม่รับ ถ้าอัปไม่ได้ ลองทำคลิปใน Chrome เวอร์ชันใหม่หรือ Safari';
}

export function init() {
  /* อัดคลิปแบบเรนเดอร์ทีละเฟรม (WebCodecs + mp4-muxer): ได้ MP4 ความยาวครบทุกเครื่องที่รองรับ ไม่ขึ้นกับความเร็วเครื่อง/การสลับแอป
   เครื่องที่ไม่รองรับ จะกลับไปใช้ MediaRecorder แบบเดิม */
  MUXP = null;
  $('stRec').addEventListener('click', async () => {
    if (recBusy || !curSel) return;
    if (window.VideoEncoder) {
      set_recBusy(true);
      $('story').classList.add('rec');
      $('stVid').hidden = true;
      $('stCv').hidden = false;
      $('stSave').hidden = true;
      $('stShare').hidden = true;
      $('stMsg').textContent = 'กำลังสร้างวิดีโอ...';
      let blob = null;
      try {
        set_story(await buildStory(curSel));
        blob = await encodeStory((p) => {
          $('stMsg').textContent = `กำลังสร้างวิดีโอ ${Math.round(p * 100)}%`;
        });
      } catch (e) {
        blob = null;
        console.warn('encodeStory', (e && e.message) || e);
      }
      set_recBusy(false);
      $('story').classList.remove('rec');
      if (blob && blob.size > 1000) {
        set_recBlob(blob);
        set_recExt('mp4');
        const v = $('stVid');
        if (v.src) URL.revokeObjectURL(v.src);
        v.src = URL.createObjectURL(recBlob);
        v.hidden = false;
        $('stCv').hidden = true;
        afterRec();
        return;
      }
    }
    recLegacy();
  });
  /* แชร์คลิปผ่านเมนูแชร์ของมือถือ: เลือก Instagram (สตอรี่/Reels), TikTok, LINE หรือ "บันทึกวิดีโอ" ลงคลังรูป */
  inApp = /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Bytedance/i.test(navigator.userAgent);
  sharing = false;
  shareT = 0;
  $('stShare').addEventListener('click', () => {
    if (!recBlob) return;
    if (sharing) {
      $('stMsg').textContent = 'กำลังเปิดเมนูแชร์อยู่ ถ้าไม่ขึ้น รอสักครู่แล้วกดใหม่';
      return;
    }
    sharing = true;
    clearTimeout(shareT);
    shareT = setTimeout(() => {
      sharing = false;
    }, 2500);
    let p;
    try {
      p = navigator.share({ files: [recFile()] });
    } catch (e) {
      sharing = false;
      $('stMsg').textContent = 'เปิดเมนูแชร์ไม่ได้ ลองอีกครั้ง';
      return;
    }
    p.then(() => {
      $('stMsg').textContent = 'แชร์แล้ว กดแชร์ซ้ำได้ถ้าจะส่งอีกที่';
    })
      .catch((e) => {
        if (e && e.name === 'AbortError') return;
        $('stMsg').textContent =
          e && e.name === 'InvalidStateError'
            ? 'เมนูแชร์อันก่อนยังไม่ปิด รอ 1-2 วิแล้วกดใหม่'
            : Store.canSave
              ? 'แชร์ไม่สำเร็จ ลองกด "บันทึกลงเครื่อง" แล้วอัปเองในแอป'
              : 'แชร์ไม่สำเร็จ';
      })
      .finally(() => {
        sharing = false;
        clearTimeout(shareT);
      });
  });
  $('stSave').addEventListener('click', async () => {
    if (!recBlob || !Store.canSave) return;
    try {
      await Store.saveFile(recBlob, `${story.name}.${recExt}`);
      $('stMsg').textContent = 'บันทึกแล้ว พร้อมอัปลง IG หรือ TikTok';
    } catch (e) {
      $('stMsg').textContent =
        e && e.code === 'declined'
          ? 'ยกเลิกการบันทึก'
          : e && e.code === 'host_unavailable'
            ? 'แอปนี้บันทึกไฟล์ไม่ได้ ลองเปิดในเบราว์เซอร์'
            : 'บันทึกไม่สำเร็จ ลองอีกครั้ง';
    }
  });
}
