'use strict';
// Jembatan ke backend Python:
//  - Android (Chaquopy): window.NetbacaPy.invoke(cmd, jsonArgs) → '{"ok":true,"value":...}'
//  - Windows (pywebview): window.pywebview.api.invoke(cmd, args) → Promise
const pyReady = new Promise(res => {
  if (window.pywebview && window.pywebview.api) res();
  else window.addEventListener('pywebviewready', () => res(), { once: true });
});
async function invoke(cmd, args = {}) {
  if (window.NetbacaPy) {
    const r = JSON.parse(window.NetbacaPy.invoke(cmd, JSON.stringify(args)));
    if (!r.ok) throw r.error;
    return r.value;
  }
  await pyReady;
  try { return await window.pywebview.api.invoke(cmd, args); }
  catch (e) { throw (e && e.message) || String(e); }
}
if (window.NetbacaOcr) document.documentElement.classList.add('android');
const $app = document.getElementById('app');

const NAME = 'Netbaca';
const SPEEDS = [0.8, 1.0, 1.25, 1.5, 2.0];

// ---------- ikon ----------
const A = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const ico = {
  check: (s = 24, c = 'var(--ok)') => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>`,
  sliders: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${A}><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>`,
  bolt: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${A}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`,
  speaker: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#FFD60A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>`,
  camera: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${A}><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
  home: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${A}><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>`,
  book: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" ${A}><path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z"/><path d="M12 6v14"/></svg>`,
  back: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`,
  chev: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>`,
  x: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  search: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="var(--muted)" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>`,
  play: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>`,
  pause: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
  prev: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 5v14" fill="none"/><path d="M19 5l-10 7 10 7z"/></svg>`,
  next: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 5v14" fill="none"/><path d="M5 5l10 7-10 7z"/></svg>`,
  spin: s => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#FFD60A" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></path></svg>`,
  dotOn: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#FFD60A" stroke-width="3"/><circle cx="12" cy="12" r="4.5" fill="#FFD60A"/></svg>',
  dotOff: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#C4C4CE" stroke-width="2.5"/></svg>',
};

// ---------- state ----------
const S = {
  view: 'home',        // home | library | settings | license
  phase: 'ready',      // ready | processing | listening
  settings: { speed: 1, voice: 'female', voice_engine: 'natural', text_size: 'large', theme: 'yellow', camera_guide: true, vibrate: true },
  vp: { installed: false, state: 'idle', percent: 0, error: '', mb: 64 },   // paket suara natural (Android)
  docs: [],
  doc: null,
  page: 0,
  sentences: [],
  idx: 0,
  playing: false,
  showPhoto: false,
  shot: null,
  scanner: !!window.NetbacaScanner,  // Android: pakai pemindai Google selama tersedia
  shots: {},           // foto per halaman (hanya sesi ini)
  step: 0,
  progress: 0,
  camError: '',
  retake: null,        // indeks halaman yang sedang difoto ulang
  pending: null,       // hasil pindai yang menunggu tinjauan {text, shot, reason}
  confirm: null,       // dialog konfirmasi {msg, yesLabel, onYes}
  torch: false,
  q: '',
  version: '0.1.0',
};
let stream = null, video = null, cancelled = false, speakToken = 0, tick = null;

// ---------- util ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const live = msg => { document.getElementById('live').textContent = msg; };
const fmtSpeed = v => String(v).replace('.', ',') + '×';
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'alert'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 4500);
}
function buzz(p) { if (S.settings.vibrate && navigator.vibrate) navigator.vibrate(p); }
function when(ms) {
  const d = new Date(ms), n = new Date();
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / 86400000);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}
function splitSentences(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t ? (t.match(/[^.!?…]+[.!?…]*\s*/g) || [t]).map(s => s.trim()).filter(Boolean) : [];
}
// Teks halaman berstruktur: "# Judul", paragraf (dipisah baris kosong), butir "- x" / "1. x".
const ITEM_RE = /^(?:- |\d{1,2}\. |[A-Za-z]\) )/;
function parsePage(text) {
  return String(text || '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    if (b.startsWith('# ')) return { k: 'h', items: [b.slice(2).replace(/\s+/g, ' ').trim()] };
    const lines = b.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length && lines.every(l => ITEM_RE.test(l)))
      return { k: 'li', items: lines.map(l => l.startsWith('- ') ? l.slice(2) : l), bullet: lines.map(l => l.startsWith('- ')) };
    return { k: 'p', items: splitSentences(lines.join(' ')) };
  });
}
// Daftar kalimat bacaan: {t: teks, k: jenis, b: indeks blok}
function sentencesOf(text) {
  const out = [];
  parsePage(text).forEach((blk, b) => blk.items.forEach(t => out.push({ t, k: blk.k, b })));
  return out;
}
function applyLook() {
  document.documentElement.dataset.theme = S.settings.theme;
  document.documentElement.dataset.size = S.settings.text_size;
}
async function saveSettings() { applyLook(); try { await invoke('save_settings', { settings: S.settings }); } catch (e) { toast(String(e)); } }
async function reloadDocs() { try { S.docs = await invoke('list_documents'); } catch (e) { S.docs = []; } }

// ---------- suara (Web Speech API bawaan sistem) ----------
// Android: WebView tidak punya Web Speech API → pakai TextToSpeech Android lewat jembatan Kotlin (NetbacaTts).
const hasWebSpeech = typeof speechSynthesis !== 'undefined';
const ttsWait = {}; let ttsSeq = 0;
window.__ttsDone = id => { const f = ttsWait[id]; if (f) { delete ttsWait[id]; f(); } };
function sysCancel() {
  if (window.NetbacaTts) { try { window.NetbacaTts.stop(); } catch (_) { } for (const k in ttsWait) delete ttsWait[k]; }
  else if (hasWebSpeech) speechSynthesis.cancel();
}
function pickVoice() {
  if (!hasWebSpeech) return null;
  const vs = speechSynthesis.getVoices().filter(v => /^id/i.test(v.lang));
  if (!vs.length) return null;
  const female = /gadis|female|perempuan|wanita|damayanti/i, male = /andika|male|laki|pria|rizki/i;
  const want = S.settings.voice === 'female' ? female : male;
  return vs.find(v => want.test(v.name)) || vs[0];
}
// Suara utama: Piper (bahasa Indonesia, offline).
//  - Windows: lewat backend Python (invoke 'tts_speak').
//  - Android: lewat paket suara yang diunduh pengguna (window.NetbacaPiper, sherpa-onnx).
// Cadangan: suara bawaan sistem (Android TextToSpeech / Web Speech). Aplikasi tidak boleh macet bila Piper gagal.
let audio = null, ttsBroken = false, warnedFallback = false;   // ttsBroken: hanya untuk Windows (Android memakai NetbacaPiper.available())
const ttsCache = new Map();   // teks → Promise<url blob WAV>

// Piper dipakai? Android: pilihan "Suara natural" + paket terpasang + belum gagal. Windows: selama belum gagal.
function naturalOn() {
  if (window.NetbacaPiper) {
    try { return S.settings.voice_engine !== 'system' && window.NetbacaPiper.available(); } catch (_) { return false; }
  }
  return !ttsBroken;
}

// Android: sintesis berjalan asinkron di Kotlin; hasil datang lewat window.__piperDone.
const piperWait = {}; let piperSeq = 0;
window.__piperDone = (id, b64, err) => {
  const w = piperWait[id]; if (!w) return;
  delete piperWait[id]; clearTimeout(w.timer);
  if (err || !b64) w.rej(err || 'Suara kosong'); else w.res(b64);
};
function piperSynth(text) {
  return new Promise((res, rej) => {
    const id = ++piperSeq;
    // Batas waktu: bila Kotlin tidak menjawab, jangan menggantung selamanya → jatuh ke suara bawaan.
    const timer = setTimeout(() => { delete piperWait[id]; rej('Suara natural terlalu lama'); }, 45000);
    piperWait[id] = { res, rej, timer };
    try { window.NetbacaPiper.synth(id, text); } catch (e) { clearTimeout(timer); delete piperWait[id]; rej(String(e)); }
  });
}

// Android: pecah per kalimat (dan potong kalimat panjang) supaya suara mulai cepat di HP kelas bawah.
const CHUNK_MAX = 180;
function chunkText(text) {
  const out = [];
  for (const s of splitSentences(String(text))) {
    let r = s;
    while (r.length > CHUNK_MAX) {
      let cut = Math.max(r.lastIndexOf(', ', CHUNK_MAX), r.lastIndexOf('; ', CHUNK_MAX), r.lastIndexOf(': ', CHUNK_MAX));
      if (cut < 60) cut = r.lastIndexOf(' ', CHUNK_MAX);
      if (cut < 1) cut = CHUNK_MAX;
      out.push(r.slice(0, cut + 1).trim()); r = r.slice(cut + 1).trim();
    }
    if (r) out.push(r);
  }
  return out.filter(p => /[\p{L}\p{N}]/u.test(p));   // buang potongan tanpa huruf/angka (mis. "...")
}

function ttsFetch(text) {
  if (!ttsCache.has(text)) {
    const raw = window.NetbacaPiper ? piperSynth(text) : invoke('tts_speak', { text });
    const p = raw.then(b64 => {
      const bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
    });
    p.catch(() => ttsCache.delete(text));
    ttsCache.set(text, p);
    if (ttsCache.size > 12) { const k = ttsCache.keys().next().value; ttsCache.get(k).then(URL.revokeObjectURL, () => { }); ttsCache.delete(k); }
  }
  return ttsCache.get(text);
}
function prefetchNext() {
  const nxt = S.sentences[S.idx + 1];
  if (!nxt || !naturalOn()) return;
  const first = window.NetbacaPiper ? chunkText(nxt.t)[0] : nxt.t;
  if (first) ttsFetch(first).catch(() => { });
}
function stopSpeech() {
  speakToken++; sysCancel();
  if (audio) { audio.onended = null; audio.pause(); audio = null; }
}
function speakText(text, onEnd) {
  if (!naturalOn()) return speakSystem(text, onEnd);
  const token = ++speakToken;
  sysCancel();
  if (audio) { audio.onended = null; audio.pause(); audio = null; }
  const parts = window.NetbacaPiper ? chunkText(text) : [text];
  const playPart = i => {
    if (token !== speakToken) return;
    if (i >= parts.length) { if (onEnd) onEnd(); return; }
    ttsFetch(parts[i]).then(url => {
      if (token !== speakToken) return;
      const a = new Audio(url);
      a.playbackRate = S.settings.speed; a.preservesPitch = true;
      const next = () => { if (token === speakToken) playPart(i + 1); };
      a.onended = next; a.onerror = next;
      audio = a;
      a.play().catch(next);
      if (i + 1 < parts.length) ttsFetch(parts[i + 1]).catch(() => { }); else prefetchNext();
    }).catch(e => {
      if (token !== speakToken) return;
      // Piper gagal → suara bawaan membacakan sisanya; Android: Kotlin menandai gagal sehingga kalimat berikutnya langsung ke suara bawaan.
      if (!window.NetbacaPiper) ttsBroken = true;
      if (!warnedFallback) { warnedFallback = true; toast(window.NetbacaPiper ? 'Suara natural bermasalah, memakai suara bawaan HP.' : 'Suara Indonesia (Piper) tidak tersedia, memakai suara sistem.'); }
      speakSystem(parts.slice(i).join(' '), onEnd);
    });
  };
  playPart(0);
}
function speakSystem(text, onEnd) {
  const token = ++speakToken;
  sysCancel();
  if (window.NetbacaTts) {
    const id = ++ttsSeq;
    ttsWait[id] = () => { if (token === speakToken && onEnd) onEnd(); };
    // Suara bawaan HP: nada normal (1.0) dan sedikit lebih pelan (×0.9) supaya jelas; pilihan Perempuan/Laki-laki tidak lagi mengubah nada.
    try { window.NetbacaTts.speak(id, text, S.settings.speed * 0.9, 1.0); } catch (_) { delete ttsWait[id]; if (onEnd) onEnd(); }
    return;
  }
  if (!hasWebSpeech) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'id-ID';
  u.rate = S.settings.speed;
  u.pitch = S.settings.voice === 'female' ? 1.1 : 0.85;
  const v = pickVoice(); if (v) u.voice = v;
  u.onend = () => { if (token === speakToken && onEnd) onEnd(); };
  u.onerror = () => { };
  speechSynthesis.speak(u);
}
function guide(msg) { live(msg); if (S.settings.camera_guide) speakText(msg); }

function readCurrent() {
  if (!S.playing) return;
  const cur = S.sentences[S.idx];
  if (cur === undefined) {
    // lanjut otomatis ke halaman berikutnya bila ada
    if (S.doc && S.page < S.doc.pages.length - 1) { openPage(S.page + 1, 'start', true); return; }
    S.playing = false; render(); guide('Selesai membaca. Tidak ada halaman berikutnya.'); return;
  }
  highlight();
  speakText(cur.t, () => { S.idx++; readCurrent(); });
}
function highlight() {
  document.querySelectorAll('.s').forEach(el => { el.classList.toggle('on', +el.dataset.i === S.idx); el.classList.toggle('done', +el.dataset.i < S.idx); });
  const on = document.querySelector('.s.on'); if (on) on.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  updateProgress();
}
function updateProgress() {
  const n = S.sentences.length, bar = document.getElementById('pbar'), a = document.getElementById('pa');
  if (bar) bar.style.width = (n ? Math.min(100, Math.round((S.idx / n) * 100)) : 0) + '%';
  if (a) a.textContent = `Kalimat ${Math.min(S.idx + 1, n)}`;
}
function togglePlay() {
  if (S.playing) { S.playing = false; stopSpeech(); } else { S.playing = true; readCurrent(); }
  render();
}
// Pindah posisi baca. unit: 'kalimat' | 'bagian'. dir: -1 | +1. Status putar/jeda dipertahankan.
async function step(dir, unit = 'kalimat') {
  const wasPlaying = S.playing;
  stopSpeech();
  const n = S.sentences.length;
  let i;
  if (unit === 'bagian') {
    const b = n ? S.sentences[Math.min(S.idx, n - 1)].b : 0;
    if (dir > 0) i = S.sentences.findIndex(s => s.b > b);
    else {
      const startOfCur = S.sentences.findIndex(s => s.b === b);
      // jika sudah di awal bagian → ke bagian sebelumnya; jika tidak → ke awal bagian ini
      i = S.idx > startOfCur ? startOfCur : (startOfCur > 0 ? S.sentences.findIndex(s => s.b === S.sentences[startOfCur - 1].b) : -1);
    }
  } else i = S.idx + dir;

  if (i < 0 || i >= n) {
    if (dir < 0 && S.page > 0) { await openPage(S.page - 1, unit === 'bagian' ? 'lastblock' : 'end', wasPlaying); return; }
    if (dir > 0 && S.doc && S.page < S.doc.pages.length - 1) { await openPage(S.page + 1, 'start', wasPlaying); return; }
    guide(dir < 0 ? 'Ini awal dokumen.' : 'Ini akhir dokumen.');
    if (wasPlaying) readCurrent(); else highlight();
    return;
  }
  S.idx = i;
  if (wasPlaying) readCurrent(); else highlight();
}
// where: 'start' | 'end' (kalimat terakhir) | 'lastblock' (awal bagian terakhir)
async function openPage(p, where = 'start', play = true) {
  stopSpeech();
  S.page = p; S.sentences = sentencesOf(S.doc.pages[p]);
  const n = S.sentences.length;
  S.idx = where === 'end' ? Math.max(0, n - 1)
    : where === 'lastblock' ? Math.max(0, S.sentences.findIndex(s => n && s.b === S.sentences[n - 1].b))
    : 0;
  S.doc.last_page = p;
  try { S.doc = await invoke('save_document', { doc: S.doc }); } catch (_) { }
  S.playing = play; S.showPhoto = false; render(); live(`Halaman ${p + 1} dari ${S.doc.pages.length}`);
  if (play) readCurrent();
}
function cycleSpeed() {
  const i = SPEEDS.indexOf(S.settings.speed);
  S.settings.speed = SPEEDS[(i + 1) % SPEEDS.length];
  saveSettings();
  const was = S.playing; if (was) { stopSpeech(); readCurrent(); }
  render(); live('Kecepatan ' + fmtSpeed(S.settings.speed));
}

// ---------- kamera ----------
async function startCamera() {
  if (stream) return;
  S.camError = '';
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    video = document.createElement('video');
    video.autoplay = true; video.muted = true; video.playsInline = true; video.srcObject = stream;
    await video.play().catch(() => { });
    mountVideo();
    const cs = document.getElementById('camstat'); if (cs) cs.textContent = 'Kamera siap';
    guide(S.retake != null ? `Foto ulang halaman ${S.retake + 1}. Arahkan ke halaman, lalu tekan Pindai.` : 'Kamera siap. Arahkan ke halaman, lalu tekan Pindai.');
    startAnalyzer();
  } catch (e) {
    S.camError = 'Kamera tidak bisa dibuka. Periksa izin kamera.';
    render(); guide(S.camError);
  }
}
function stopCamera() { stopAnalyzer(); if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; video = null; S.torch = false; } }

// ---------- panduan posisi kamera (analisis frame di perangkat, tanpa internet) ----------
let anaTimer = null, anaCanvas = null, lastGuide = '', lastGuideAt = 0, sharpHist = [], goodCount = 0;
function stopAnalyzer() { clearInterval(anaTimer); anaTimer = null; lastGuide = ''; sharpHist = []; goodCount = 0; }
function startAnalyzer() { stopAnalyzer(); anaTimer = setInterval(analyzeFrame, 700); }

// Mengukur cahaya, ketajaman, dan posisi halaman (area terang) pada frame kamera.
function measureFrame(src, sw, sh) {
  if (!src) { src = video; if (!video || !video.videoWidth) return null; sw = video.videoWidth; sh = video.videoHeight; }
  const W = 192, H = Math.max(2, Math.round(W * sh / sw));
  anaCanvas = anaCanvas || document.createElement('canvas');
  anaCanvas.width = W; anaCanvas.height = H;
  const ctx = anaCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data, n = W * H, Y = new Uint8Array(n), hist = new Array(256).fill(0);
  let sum = 0;
  for (let i = 0; i < n; i++) { const v = (px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8; Y[i] = v; hist[v]++; sum += v; }
  const mean = sum / n;
  // ambang Otsu → area terang (kertas)
  let wB = 0, sB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thr = t; }
  }
  const contrast = best > 0 ? Math.sqrt(best) / n : 0;
  const colN = new Uint16Array(W), rowN = new Uint16Array(H);
  let bright = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Y[y * W + x] > thr) { colN[x]++; rowN[y]++; bright++; }
  const minC = Math.max(2, H * 0.04), minR = Math.max(2, W * 0.04);
  let x0 = 0, x1 = W - 1, y0 = 0, y1 = H - 1;
  while (x0 < W - 1 && colN[x0] < minC) x0++;
  while (x1 > 0 && colN[x1] < minC) x1--;
  while (y0 < H - 1 && rowN[y0] < minR) y0++;
  while (y1 > 0 && rowN[y1] < minR) y1--;
  // Dua halaman terbuka (buku terbentang): cari lipatan (lembah terang di tengah) dan pilih halaman
  // yang paling dekat ke tengah bingkai, supaya halaman di sebelahnya tidak ikut terbaca.
  let split = false;
  const bw0 = x1 - x0 + 1, bh0 = y1 - y0 + 1;
  if (bw0 > 40 && bw0 / bh0 > 1.15) {
    const a = Math.round(x0 + bw0 * 0.35), b = Math.round(x0 + bw0 * 0.65);
    let gx = a, gmin = Infinity;
    for (let x = a; x <= b; x++) { const v = colN[x] + (colN[x - 1] || 0) + (colN[x + 1] || 0); if (v < gmin) { gmin = v; gx = x; } }
    const sorted = Array.from(colN.slice(x0, x1 + 1)).sort((p, q) => p - q), med = sorted[sorted.length >> 1] * 3;
    if (gmin < 0.6 * med) {
      const lc = (x0 + gx) / 2, rc = (gx + x1) / 2;
      if (Math.abs(lc - W / 2) <= Math.abs(rc - W / 2)) x1 = gx - 2; else x0 = gx + 2;
      split = true;
    }
  }
  const coverage = x1 > x0 && y1 > y0 ? ((x1 - x0 + 1) * (y1 - y0 + 1)) / n : 0;
  let g = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, gx = Y[i + 1] - Y[i - 1], gy = Y[i + W] - Y[i - W]; g += gx * gx + gy * gy;
  }
  const edge = 2;
  return {
    mean, contrast, coverage, sharp: g / n, brightFrac: bright / n, split,
    // pada buku terbentang, tepi kiri/kanan wajar menyentuh bingkai
    left: !split && x0 <= edge, right: !split && x1 >= W - 1 - edge, top: y0 <= edge, bottom: y1 >= H - 1 - edge,
    box: { x0: x0 / W, y0: y0 / H, x1: (x1 + 1) / W, y1: (y1 + 1) / H },
  };
}
function guidanceFor(m, final = false) {
  if (m.mean < 55) return { msg: 'Terlalu gelap. Nyalakan lampu kilat atau cari tempat lebih terang.', good: false };
  if (m.contrast < 0.12 || m.brightFrac < 0.08 || m.coverage < 0.15) return { msg: 'Halaman belum terlihat. Arahkan kamera ke halaman.', good: false };
  if (m.coverage < 0.4) return { msg: 'Dekatkan kamera ke halaman.', good: false };
  const cut = [];
  if (m.left && !m.right) cut.push('kiri'); else if (m.right && !m.left) cut.push('kanan');
  if (m.top && !m.bottom) cut.push('atas'); else if (m.bottom && !m.top) cut.push('bawah');
  if (cut.length) return { msg: 'Halaman terpotong. Geser kamera ke ' + cut.join(' dan ') + '.', good: false };
  if (final) { if (m.sharp < 6) return { msg: 'Gambar buram. Tahan kamera tetap lalu pindai lagi.', good: false }; return { msg: 'ok', good: true }; }
  sharpHist.push(m.sharp); if (sharpHist.length > 8) sharpHist.shift();
  if (m.sharp < 6 || m.sharp < 0.5 * Math.max(...sharpHist)) return { msg: 'Gambar buram. Tahan kamera tetap.', good: false };
  return { msg: 'Posisi bagus. Tekan Pindai.', good: true };
}
function analyzeFrame() {
  if (S.view !== 'home' || S.phase !== 'ready') return;
  let m; try { m = measureFrame(); } catch (_) { return; }
  if (!m) return;
  const { msg, good } = guidanceFor(m);
  goodCount = good ? goodCount + 1 : 0;
  const tip = document.getElementById('tip'); if (tip) tip.textContent = msg;
  const now = Date.now();
  // ucapkan hanya saat pesan berubah (atau diulang tiap 6 dtk untuk masalah yang sama); "bagus" butuh 2 frame berturut-turut
  if (msg !== lastGuide && (!good || goodCount >= 2)) {
    if (now - lastGuideAt > 1800) { lastGuide = msg; lastGuideAt = now; live(msg); if (S.settings.camera_guide) speakText(msg); if (good) buzz(40); }
  } else if (!good && msg === lastGuide && now - lastGuideAt > 6000) {
    lastGuideAt = now; if (S.settings.camera_guide) speakText(msg);
  }
}
function mountVideo() {
  const slot = document.querySelector('.cam'); if (video && slot && !slot.contains(video)) slot.prepend(video);
}
async function toggleTorch() {
  const track = stream && stream.getVideoTracks()[0];
  const caps = track && track.getCapabilities ? track.getCapabilities() : {};
  if (!caps.torch) { toast('Lampu kilat tidak tersedia di perangkat ini.'); return; }
  S.torch = !S.torch;
  try { await track.applyConstraints({ advanced: [{ torch: S.torch }] }); } catch (_) { S.torch = false; }
  render(); mountVideo();
}

// ---------- pindai ----------
// Status selalu diucapkan (tidak bergantung pada pengaturan "Panduan suara kamera"), karena pengguna tunanetra.
function announce(msg) { live(msg); speakText(msg); }

// Catatan diagnosis: tampil di logcat (tag "Netbaca") lewat onConsoleMessage di Android.
function dbg(msg) { try { console.log('[netbaca] ' + msg); } catch (_) { } }

// Android: pemindai dokumen Google (ML Kit Document Scanner). Hasilnya 1 halaman yang sudah dipotong.
// Hasil disimpan Kotlin ke file dulu, lalu diambil di sini lewat NetbacaScanner.takePending().
// Ini membuat hasil tetap terproses walau aplikasi sempat dimatikan HP saat pemindai terbuka.
let scanSeq = 0; const scanWait = {};
let appReady = false;  // true setelah init() selesai (pengaturan & Library sudah dimuat)
window.__scanDone = (id, err) => {  // dibatalkan / gagal
  dbg('pindai selesai tanpa gambar: id=' + id + ' ' + err);
  const w = scanWait[id];
  if (w) { delete scanWait[id]; w.rej(new Error(err)); return; }
  // Halaman sudah dimuat ulang (tidak ada yang menunggu) → tetap umumkan, jangan diam-diam.
  if (err === 'CANCELED') announce('Pemindaian dibatalkan. Tekan Pindai untuk mencoba lagi.');
  else if (!String(err).startsWith('UNAVAILABLE')) announce('Pindai gagal, coba lagi. ' + err);
};
window.__scanReady = () => {  // gambar hasil pindai sudah ada di file
  dbg('hasil pindai siap di file');
  const ids = Object.keys(scanWait);
  if (ids.length) { ids.forEach(i => { const w = scanWait[i]; delete scanWait[i]; w.res(); }); return; }
  processPendingScan();  // Activity dibuat ulang: tidak ada yang menunggu → proses langsung
};
// Ambil gambar dari file lalu proses (OCR → Library → suara). Aman dipanggil berkali-kali.
async function processPendingScan() {
  if (!appReady || !window.NetbacaScanner) return;
  let b64 = '';
  try { b64 = window.NetbacaScanner.takePending(); } catch (e) { dbg('takePending gagal: ' + e); }
  if (!b64) return;
  dbg('memproses hasil pindai yang tertunda (' + Math.round(b64.length / 1024) + ' KB base64)');
  S.view = 'home';
  buzz(60);
  await processShot('data:image/jpeg;base64,' + b64);
}
// Petunjuk suara sebelum pemindai Google dibuka. Layar pemindai itu milik Google: aplikasi tidak bisa bersuara
// berdasarkan apa yang dilihat kamera, jadi semua langkah disampaikan SEBELUM layarnya dibuka.
const SCAN_HELP = 'Letakkan HP di tengah buku, layar menghadap Anda. Lalu angkat pelan-pelan, lurus ke atas, lebih tinggi dari satu jengkal. '
  + 'Tahan diam, hitung pelan sampai lima. Kalau belum terpotret, tekan tombol bulat di bawah tengah. '
  + 'Setelah terpotret, tekan tombol Next di kanan bawah layar.';
const SCAN_HELP_SHORT = 'Angkat HP lebih dari satu jengkal dari buku, tahan diam, lalu tekan Next di kanan bawah.';
const SCAN_HELP_FULL_TIMES = 3;   // sesudah ini memakai versi pendek
let skipHelp = null;              // terisi selama petunjuk dibacakan → ketuk PINDAI lagi untuk melewati

// Bacakan petunjuk sampai selesai. false = pengguna pindah layar, jadi pemindai tidak dibuka.
function speakScanHelp() {
  let n = 0; try { n = +localStorage.getItem('scanHelpCount') || 0; } catch (_) { }
  const text = n < SCAN_HELP_FULL_TIMES ? SCAN_HELP + ' Ketuk Pindai sekali lagi untuk langsung membuka.' : SCAN_HELP_SHORT;
  return new Promise(res => {
    const done = ok => {
      if (!skipHelp) return;
      skipHelp = null; clearInterval(watch); clearTimeout(limit);
      if (ok) { try { localStorage.setItem('scanHelpCount', n + 1); } catch (_) { } }
      res(ok);
    };
    const onScreen = () => S.view === 'home' && S.phase === 'ready' && !S.confirm;
    const watch = setInterval(() => { if (!onScreen()) done(false); }, 300);
    const limit = setTimeout(() => done(onScreen()), 45000);   // bila suara tidak pernah selesai, tetap lanjut
    skipHelp = () => { stopSpeech(); done(true); };
    live(text);
    speakText(text, () => done(onScreen()));
  });
}

let scanBusy = false;  // cegah ketuk dua kali membuka pemindai dua kali
async function scanGoogle() {
  if (skipHelp) return skipHelp();
  if (scanBusy) return;
  scanBusy = true;
  try { await scanGoogleOnce(); } finally { scanBusy = false; }
}
async function scanGoogleOnce() {
  if (!await speakScanHelp()) return;
  stopSpeech();
  dbg('membuka pemindai');
  try {
    await new Promise((res, rej) => {
      const id = ++scanSeq; scanWait[id] = { res, rej };
      try { window.NetbacaScanner.start(id); } catch (e) { delete scanWait[id]; rej(e); }
    });
  } catch (e) {
    const m = String((e && e.message) || e);
    if (m === 'CANCELED') { announce('Pemindaian dibatalkan. Tekan Pindai untuk mencoba lagi.'); return; }
    if (m.startsWith('UNAVAILABLE')) {
      // Pemindai Google tidak bisa dipakai → kembali ke kamera lama untuk sesi ini (tidak crash).
      S.scanner = false; render();
      announce('Pemindai Google tidak tersedia. Memakai kamera biasa. Arahkan kamera ke halaman, lalu tekan Pindai.');
      return;
    }
    announce('Pindai gagal, coba lagi. ' + m); return;
  }
  await processPendingScan();
}

async function scan() {
  if (S.scanner) return scanGoogle();
  if (!stream || !video || !video.videoWidth) { toast('Kamera belum siap.'); return; }
  let c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0);
  // Page Boundary Detection: pastikan satu halaman target terdeteksi benar; jika tidak, beri panduan & ulang.
  let m = null; try { m = measureFrame(c, c.width, c.height); } catch (_) { }
  if (m) {
    const gd = guidanceFor(m, true);
    if (!gd.good) { buzz([60, 60, 60]); guide('Halaman belum terdeteksi dengan benar. ' + gd.msg); const tip = document.getElementById('tip'); if (tip) tip.textContent = gd.msg; return; }
    // potong ke halaman target (+ margin kecil) agar halaman lain/latar tidak ikut terbaca
    const mx = 0.015, b = m.box;
    const x0 = Math.max(0, b.x0 - mx) * c.width, y0 = Math.max(0, b.y0 - mx) * c.height;
    const x1 = Math.min(1, b.x1 + mx) * c.width, y1 = Math.min(1, b.y1 + mx) * c.height;
    const cr = document.createElement('canvas'); cr.width = Math.round(x1 - x0); cr.height = Math.round(y1 - y0);
    cr.getContext('2d').drawImage(c, x0, y0, cr.width, cr.height, 0, 0, cr.width, cr.height);
    if (cr.width > 200 && cr.height > 200) c = cr;
  }
  const url = c.toDataURL('image/jpeg', 0.92);
  stopCamera();
  buzz(60);
  await processShot(url);
}

// Gambar halaman (data URL JPEG) → OCR → teks. Dipakai kamera lama maupun pemindai Google.
async function processShot(url) {
  cancelled = false; S.shot = url; S.phase = 'processing'; S.step = 1; S.progress = 15;
  announce(S.scanner ? 'Gambar diterima, sedang membaca.' : 'Halaman diambil. Memproses teks.');
  render();
  tick = setInterval(() => { if (S.progress < 85) { S.progress += 3; paintProgress(); } }, 400);
  S.step = 1; render();
  try {
    dbg('OCR mulai');
    const text = await recognize(url.split(',')[1]);
    clearInterval(tick);
    dbg('OCR selesai: ' + text.length + ' huruf' + (cancelled ? ' (dibatalkan pengguna)' : ''));
    if (cancelled) return;
    if (!text.trim()) throw new Error('Tidak ada teks yang terbaca. Coba lagi dengan cahaya lebih terang.');
    S.step = 2; S.progress = 100;
    // "Hasil teks sesuai?" — jika tidak, tampilkan Scan Review sebelum dijadikan audio
    const q = textQuality(text);
    if (!q.ok) {
      S.pending = { text, shot: url, reason: q.reason }; S.phase = 'review'; render();
      buzz([40, 40, 40]); guide(`Hasil pindai mungkin kurang sesuai. ${q.reason} Pilih Baca sekarang, Foto ulang, atau Hapus.`);
      return;
    }
    await addPage(text, url);
    dbg('halaman tersimpan ke Library');
  } catch (e) {
    clearInterval(tick);
    dbg('pemrosesan gagal: ' + ((e && e.message) || e));
    if (cancelled) return;
    S.phase = 'ready'; S.view = 'home'; render();
    const msg = typeof e === 'string' ? e : (e.message || 'Gagal membaca halaman.');
    toast(msg); announce(S.scanner ? 'Gagal. ' + msg + ' Silakan pindai ulang.' : 'Gagal, coba lagi. ' + msg);
  }
}
// ---------- OCR: ML Kit di Android (via jembatan Kotlin), OCR Windows/ocrs di desktop ----------
let ocrSeq = 0; const ocrWait = {};
window.__ocrDone = (id, json, err) => {
  const w = ocrWait[id]; if (!w) return; delete ocrWait[id];
  if (err) w.rej(new Error(err)); else w.res(json);
};
async function recognize(b64) {
  if (window.NetbacaOcr) {
    const json = await new Promise((res, rej) => {
      const id = ++ocrSeq; ocrWait[id] = { res, rej };
      try { window.NetbacaOcr.recognize(id, b64); } catch (e) { delete ocrWait[id]; rej(e); }
    });
    const r = JSON.parse(json);
    return await invoke('structure_lines', { lines: r.lines, width: r.width, height: r.height });
  }
  return await invoke('ocr_image', { dataBase64: b64 });
}
// Perkiraan apakah hasil OCR layak dibacakan langsung.
function textQuality(text) {
  const plain = text.replace(/^#\s+/gm, '').replace(/^- /gm, '');
  const toks = plain.split(/\s+/).filter(Boolean);
  const letters = (plain.match(/\p{L}/gu) || []).length, total = plain.replace(/\s/g, '').length || 1;
  if (letters < 15 || toks.length < 3) return { ok: false, reason: 'Teks yang terbaca sangat sedikit.' };
  const good = toks.filter(t => /^[\p{L}\p{N}][\p{L}\p{N}'’\-.,;:!?()"”“]*$/u.test(t) && (/[aiueoAIUEO]/.test(t) || t.length <= 2 || /^\d/.test(t))).length;
  if (letters / total < 0.6) return { ok: false, reason: 'Banyak simbol aneh pada hasil.' };
  if (good / toks.length < 0.7) return { ok: false, reason: 'Banyak kata yang tidak terbaca jelas.' };
  return { ok: true };
}
function paintProgress() {
  const b = document.getElementById('procbar'), t = document.getElementById('proctxt');
  if (b) b.style.width = S.progress + '%';
  if (t) t.textContent = 'MEMPROSES ' + S.progress + '%';
}
function cancelScan() { cancelled = true; clearInterval(tick); S.phase = 'ready'; render(); guide('Dibatalkan.'); }

async function addPage(text, shot) {
  const titleOf = t => {
    const first = t.split('\n').map(s => s.replace(/^#\s+/, '').trim()).find(Boolean) || 'Dokumen';
    return first.length > 40 ? first.slice(0, 40) + '…' : first;
  };
  if (!S.doc) S.doc = { id: 0, title: titleOf(text), pages: [], last_page: 0, updated_ms: 0 };
  const retaking = S.retake != null && S.retake < S.doc.pages.length;
  if (retaking) { S.doc.pages[S.retake] = text.trim(); S.page = S.retake; if (S.page === 0) S.doc.title = titleOf(text); }
  else { S.doc.pages.push(text.trim()); S.page = S.doc.pages.length - 1; }
  S.retake = null;
  S.doc.last_page = S.page;
  S.shotCurrent = shot;
  try { S.doc = await invoke('save_document', { doc: S.doc }); } catch (e) { toast(String(e)); }
  S.sentences = sentencesOf(S.doc.pages[S.page]); S.idx = 0;
  S.phase = 'listening'; S.showPhoto = false; S.playing = true;
  buzz([80, 40, 80]);
  render();
  if (S.scanner) { live('Berhasil. Mulai membacakan.'); speakText('Berhasil. Mulai membacakan.', () => readCurrent()); }
  else readCurrent();
}

// ---------- foto ulang & hapus ----------
function retakePage() {
  stopSpeech(); S.playing = false;
  S.retake = S.page; S.phase = 'ready'; render();
}
function backToReading() {
  if (!S.doc) return;
  S.retake = null; S.phase = 'listening'; S.playing = false; stopCamera(); render();
  guide('Kembali ke bacaan.');
}
function askConfirm(msg, yesLabel, onYes, onNo, noLabel = 'Batal') {
  stopSpeech(); S.playing = false;
  S.confirm = { msg, yesLabel, onYes, onNo, noLabel }; render(); live(msg); speakText(msg + ' Pilih ' + yesLabel + ' atau ' + noLabel + '.');
}
function closeConfirm() { const c = S.confirm; S.confirm = null; stopSpeech(); if (c && c.onNo) c.onNo(); else render(); }

// ---------- Scan Review (sebelum dikonversi menjadi audio) ----------
function readNow() { const p = S.pending; if (!p) return; S.pending = null; addPage(p.text, p.shot); }
function retakeScan() { S.pending = null; S.phase = 'ready'; render(); }
function discardScan() {
  askConfirm('Hasil pindai dihapus. Pindai ulang?', 'Pindai ulang',
    () => { S.confirm = null; S.pending = null; S.retake = S.retake; S.phase = 'ready'; render(); },
    () => { S.pending = null; finishScan(); }, 'Selesai');
}
function finishScan() {
  S.retake = null;
  if (S.doc) backToReading(); else { S.phase = 'ready'; go('library'); }
}
function deletePage() {
  const n = S.doc.pages.length, p = S.page;
  askConfirm(n > 1 ? `Hapus halaman ${p + 1} dari ${n}?` : 'Ini halaman satu-satunya. Hapus seluruh dokumen?', 'Hapus', async () => {
    S.confirm = null;
    if (n <= 1) { S.view = 'home'; await removeDoc(S.doc.id); return; }
    S.doc.pages.splice(p, 1);
    S.doc.last_page = Math.min(p, S.doc.pages.length - 1);
    try { S.doc = await invoke('save_document', { doc: S.doc }); } catch (e) { toast(String(e)); }
    guide('Halaman dihapus.');
    await openPage(Math.min(p, S.doc.pages.length - 1), 'start', false);
  });
}
async function removeDoc(id) {
  try { if (id) await invoke('delete_document', { id }); } catch (e) { toast(String(e)); }
  if (S.doc && S.doc.id === id) { S.doc = null; S.sentences = []; S.phase = 'ready'; }
  await reloadDocs(); S.confirm = null; render(); guide('Dokumen dihapus.');
}
function deleteDocFromLibrary(id) {
  const d = S.docs.find(x => x.id === id); if (!d) return;
  askConfirm(`Hapus dokumen ${d.title}, ${d.pages.length} halaman?`, 'Hapus', () => removeDoc(id));
}

// ---------- navigasi ----------
function go(view) {
  stopSpeech(); S.playing = false; S.confirm = null;
  if (view !== 'home') S.retake = null;
  if (view !== 'home' || S.phase !== 'ready') stopCamera();
  S.view = view;
  if (view === 'home' && S.phase === 'processing') S.phase = 'ready';
  render();
}
async function openDoc(id) {
  const d = S.docs.find(x => x.id === id); if (!d) return;
  S.doc = d; S.page = Math.min(d.last_page || 0, d.pages.length - 1);
  S.sentences = sentencesOf(d.pages[S.page]); S.idx = 0; S.retake = null;
  S.shotCurrent = null; S.showPhoto = false;
  S.view = 'home'; S.phase = 'listening'; S.playing = true;
  stopCamera(); render(); readCurrent();
}
function nextScan() { stopSpeech(); S.playing = false; S.retake = null; S.phase = 'ready'; render(); }

// ---------- tampilan ----------
const header = () => `<header class="top"><img src="logo.png" alt="" aria-hidden="true" width="44" height="44" style="border-radius:10px;flex:none"><h1>${NAME}</h1><nav class="nav-right" aria-label="Pengaturan">
  <button class="sq" data-go="settings" aria-label="Pengaturan">${ico.sliders(26)}</button></nav></header>`;
const subHeader = (t, back = 'home', backLabel = 'Home') => `<header class="top sub"><button class="sq" data-go="${back}" aria-label="Kembali ke ${backLabel}">${ico.back(26)}</button><h1>${t}</h1></header>`;
const menu = cur => `<nav class="menu" aria-label="Menu utama">
  <button data-go="home" ${cur === 'home' ? 'aria-current="page"' : ''}>${ico.home(32)}Home</button>
  <button data-go="library" ${cur === 'library' ? 'aria-current="page"' : ''}>${ico.book(32)}Library</button></nav>`;

function viewReady() {
  // Android dengan pemindai Google: tanpa pratinjau kamera, supaya pengguna cukup membidik sekali (di layar pemindai).
  if (S.scanner) return `${header()}
  <section class="cam" aria-label="Petunjuk sebelum memindai" style="padding:20px 18px;overflow:auto;display:flex;flex-direction:column;gap:16px;font-size:22px;line-height:28px">
    <h2 style="font-size:26px;line-height:30px;margin:0">Sebelum memindai</h2>
    <p style="margin:0;display:flex;gap:12px;align-items:flex-start"><span aria-hidden="true">1.</span><span>Nyalakan data seluler atau Wi-Fi. Pemindai Google membutuhkan internet saat dipakai.</span></p>
    <p style="margin:0;display:flex;gap:12px;align-items:flex-start"><span aria-hidden="true">2.</span><span>Izinkan penggunaan kamera saat diminta.</span></p>
    <p style="margin:0;display:flex;gap:12px;align-items:flex-start"><span aria-hidden="true">3.</span><span>Tekan tombol Pindai di bawah, lalu bidik halaman buku.</span></p>
    ${S.doc ? `<button class="backread" id="backread" style="position:static;margin-top:auto">${ico.back(22)}${S.retake != null ? 'Batalkan foto ulang' : 'Kembali ke bacaan'}</button>` : ''}
  </section>
  <button class="big" id="scan" aria-label="Pindai halaman. Membuka pemindai kamera."><span class="t">${ico.camera(38)}PINDAI</span><span class="s">Ketuk untuk membuka pemindai</span></button>
  ${menu('home')}`;
  const tip = S.camError ? esc(S.camError) : 'Arahkan kamera ke halaman. Tekan Pindai.';
  return `${header()}
  <section class="cam" aria-label="Pratinjau kamera">
    <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>
    <div class="badge">${ico.check(24, '#FFD60A')}<span id="camstat">${stream ? 'Kamera siap' : 'Membuka kamera…'}</span></div>
    <button class="flash" aria-label="Lampu kilat, ${S.torch ? 'menyala' : 'mati'}" aria-pressed="${S.torch}" id="torch">${ico.bolt(24)}</button>
    ${S.doc ? `<button class="backread" id="backread">${ico.back(22)}${S.retake != null ? 'Batalkan foto ulang' : 'Kembali ke bacaan'}</button>` : ''}
    <div class="tip" aria-live="off">${ico.speaker(26)}<span id="tip">${S.retake != null ? `Foto ulang halaman ${S.retake + 1}. ` : ''}${tip}</span></div>
  </section>
  <button class="big" id="scan"><span class="t">${ico.camera(38)}PINDAI</span><span class="s">Ketuk untuk mengambil gambar halaman</span></button>
  ${menu('home')}`;
}
function viewProcessing() {
  const li = (i, t) => `<li style="${i === S.step ? 'font-weight:700' : i > S.step ? 'color:#E0E0E0' : ''}">${i < S.step || S.step > 2 ? ico.check(24) : i === S.step ? ico.dotOn : ico.dotOff}<span>${t}</span></li>`;
  return `${header()}
  <section class="cam" aria-label="Gambar yang diambil">
    <img class="shot" src="${S.shot}" alt=""><div class="dim"></div><div class="scanline"></div>
    <div class="badge">${ico.check(24, '#FFD60A')}Gambar diambil</div>
    <div class="proc" aria-live="polite"><h2>Sedang membaca halaman…</h2>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${S.progress}"><i id="procbar" style="width:${S.progress}%"></i></div>
      <ul>${li(0, 'Gambar diambil')}${li(1, 'Mengenali teks (OCR)')}${li(2, 'Menyiapkan suara (TTS)')}</ul></div>
  </section>
  <div class="big busy"><span class="t">${ico.spin(34)}<span id="proctxt">MEMPROSES ${S.progress}%</span></span><span class="s">Jangan gerakkan kamera dulu</span></div>
  <button class="cancel" id="cancel">${ico.x(30)}Batalkan</button>`;
}
function viewReview() {
  const p = S.pending;
  const body = p ? parsePage(p.text).map(b =>
    b.k === 'h' ? `<h2 class="blk-h">${esc(b.items[0])}</h2>`
      : b.k === 'li' ? `<ul class="blk-li">${b.items.map((t, j) => `<li class="${b.bullet[j] ? 'bul' : 'num'}">${esc(t)}</li>`).join('')}</ul>`
        : `<p class="blk-p">${esc(b.items.join(' '))}</p>`).join('') : '';
  return `${header()}
  <section class="reader" aria-label="Tinjau hasil pindai">
    <div class="meta"><div class="stat">${ico.spin(22)}Tinjau hasil pindai</div></div>
    ${p && p.reason ? `<p class="warn" role="status">${esc(p.reason)} Periksa sebelum dibacakan.</p>` : ''}
    <div class="body" tabindex="0">${body}</div>
  </section>
  <button class="big" id="readnow"><span class="t">${ico.play(34)}BACA SEKARANG</span><span class="s">Ubah hasil ini menjadi suara</span></button>
  <div class="nav2 acts" role="group" aria-label="Pilihan hasil pindai">
    <button id="rtk">${ico.camera(20)}Foto ulang</button>
    <button id="rdel" class="danger">${ico.x(20)}Hapus</button></div>
  ${confirmView()}`;
}
function viewListening() {
  const n = S.sentences.length;
  let i = 0;
  const sp = t => `<span class="s ${i === S.idx ? 'on' : i < S.idx ? 'done' : ''}" data-i="${i++}">${esc(t)}</span> `;
  const body = S.showPhoto && S.shotCurrent
    ? `<img src="${S.shotCurrent}" alt="Foto halaman yang dipindai">`
    : parsePage(S.doc.pages[S.page]).map(b =>
      b.k === 'h' ? `<h2 class="blk-h">${sp(b.items[0])}</h2>`
        : b.k === 'li' ? `<ul class="blk-li">${b.items.map((t, j) => `<li class="${b.bullet[j] ? 'bul' : 'num'}">${sp(t)}</li>`).join('')}</ul>`
          : `<p class="blk-p">${b.items.map(sp).join('')}</p>`).join('');
  return `${header()}
  <section class="reader" aria-label="Teks hasil pindai">
    <div class="meta"><div class="stat">${ico.check(22)}Hal. ${S.page + 1} dari ${S.doc.pages.length} · Tersimpan</div>
      <div class="seg" role="group" aria-label="Tampilan"><button aria-pressed="${!S.showPhoto}" data-show="text">Teks</button><button aria-pressed="${S.showPhoto}" data-show="photo">Foto</button></div></div>
    <div class="body" tabindex="0">${body}</div>
  </section>
  <div class="prog"><div class="bar thin" role="progressbar" aria-label="Posisi baca" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${S.idx}"><i id="pbar" style="width:${n ? Math.round(S.idx / n * 100) : 0}%"></i></div>
    <div class="row"><span id="pa">Kalimat ${Math.min(S.idx + 1, n)}</span><span>${n}</span></div></div>
  <div class="ctrl">
    <button class="sk" id="prev" aria-label="Kalimat sebelumnya">${ico.prev(30)}</button>
    <button class="play" id="play" aria-label="${S.playing ? 'Jeda bacaan' : 'Mulai baca'}">${S.playing ? ico.pause(38) + 'JEDA' : ico.play(38) + 'BACA'}</button>
    <button class="sk" id="next" aria-label="Kalimat berikutnya">${ico.next(30)}</button>
  </div>
  <div class="sub-row"><button class="spd" id="speed" aria-label="Kecepatan baca ${fmtSpeed(S.settings.speed)}">${fmtSpeed(S.settings.speed)}</button>
    <button class="next" id="nextscan">${ico.camera(28)}<span>Pindai halaman berikutnya</span></button></div>
  <div class="nav2 acts" role="group" aria-label="Kelola halaman">
    <button id="retake">${ico.camera(20)}Foto ulang</button></div>
  ${menu('home')}${confirmView()}`;
}
function confirmView() {
  const c = S.confirm; if (!c) return '';
  return `<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="cmsg"><div class="box">
    <h2 id="cmsg">${esc(c.msg)}</h2>
    <button class="no" id="cno" autofocus>${esc(c.noLabel || 'Batal')}</button><button class="yes" id="cyes">${esc(c.yesLabel)}</button></div></div>`;
}
function viewLibrary() {
  const q = S.q.trim().toLowerCase();
  const docs = q ? S.docs.filter(d => d.title.toLowerCase().includes(q) || d.pages.join(' ').toLowerCase().includes(q)) : S.docs;
  const top = !q && docs[0], rest = top ? docs.slice(1) : docs;
  const sub = d => `${d.pages.length} halaman · ${when(d.updated_ms)}`;
  return `${header()}
  <main class="lib"><h2>Riwayat bacaan</h2>
    <label class="search">${ico.search(26)}<input id="q" type="search" placeholder="Cari judul atau isi teks" aria-label="Cari di Library" value="${esc(S.q)}"></label>
    ${top ? `<div class="itemrow"><button class="resume" data-doc="${top.id}"><div class="c"><span class="k">Lanjutkan membaca</span><span class="n">${esc(top.title)}</span>
      <span class="d">Halaman ${Math.min((top.last_page || 0) + 1, top.pages.length)} dari ${top.pages.length} · ${when(top.updated_ms)}</span>
      <div class="bar thin" style="margin-top:4px"><i style="width:${Math.round(((top.last_page || 0) + 1) / top.pages.length * 100)}%"></i></div></div>
      <span class="go">${ico.play(30)}</span></button>
      <button class="sq del" data-del="${top.id}" aria-label="Hapus ${esc(top.title)}">${ico.x(24)}</button></div>` : ''}
    <section class="list" aria-label="Bacaan sebelumnya">${rest.length ? `<h3>${top ? 'Sebelumnya' : 'Hasil'}</h3>` : ''}
      ${rest.map(d => `<div class="itemrow"><button class="item" data-doc="${d.id}"><div class="c"><span class="n">${esc(d.title)}</span><span class="d">${sub(d)}</span></div>${ico.chev(28)}</button>
        <button class="sq del" data-del="${d.id}" aria-label="Hapus ${esc(d.title)}">${ico.x(24)}</button></div>`).join('')}
      ${!docs.length ? `<p class="empty">${q ? 'Tidak ada yang cocok.' : 'Belum ada bacaan. Pindai halaman pertama dari Home.'}</p>` : ''}</section>
  </main>${menu('library')}${confirmView()}`;
}
// ---------- paket suara natural (hanya Android) ----------
const vpActive = st => st === 'downloading' || st === 'verifying' || st === 'extracting';
const vpLabel = v => v.state === 'downloading' ? `Mengunduh suara natural… ${v.percent}%` : v.state === 'verifying' ? 'Memeriksa file unduhan…' : `Memasang suara natural… ${v.percent}%`;
function voicePackField(ch) {
  const v = S.vp, s = S.settings;
  const engine = `<div class="field"><span class="lbl">Mesin suara</span><div class="choices" role="group" aria-label="Mesin suara">${ch('voice_engine', 'natural', 'Suara natural')}${ch('voice_engine', 'system', 'Suara bawaan HP')}</div></div>`;
  let pack;
  if (vpActive(v.state)) {
    pack = `<div class="field"><div class="rowb"><span id="vpt">${vpLabel(v)}</span></div>
      <div class="bar" role="progressbar" aria-label="Kemajuan unduhan suara natural" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v.percent}"><i id="vpbar" style="width:${v.percent}%"></i></div>
      <div class="choices"><button class="choice" id="vpbtn" data-vp="cancel">Batal</button></div></div>`;
  } else if (v.installed) {
    pack = `<div class="field"><p class="lead" style="margin:0">Suara natural sudah terpasang. Berjalan tanpa internet.${s.voice_engine === 'system' ? ' Saat ini dimatikan: dipakai suara bawaan HP.' : ''}</p>
      <div class="choices"><button class="choice" id="vpbtn" data-vp="delete">Hapus suara natural</button></div></div>`;
  } else {
    pack = `<div class="field">${v.error ? `<p class="lead" role="alert" style="margin:0">Gagal: ${esc(v.error)}</p>` : `<p class="lead" style="margin:0">Suara bawaan HP dipakai sampai suara natural diunduh. Butuh internet hanya sekali.</p>`}
      <div class="choices"><button class="choice" id="vpbtn" data-vp="start">Unduh suara natural (±${v.mb} MB)</button></div></div>`;
  }
  return engine + pack;
}
let vpTimer = null;
function vpRefresh() {
  if (!window.NetbacaPiper) return;
  clearTimeout(vpTimer);
  let n; try { n = JSON.parse(window.NetbacaPiper.status()); } catch (_) { return; }
  const o = S.vp; S.vp = n;
  if (n.state !== o.state || n.installed !== o.installed || n.error !== o.error) {
    if (o.state !== 'idle' || n.state !== 'idle') {   // umumkan perubahan penting
      if (n.installed && !o.installed) { live('Suara natural siap dipakai.'); if (S.settings.voice_engine !== 'system') speakText('Suara natural siap dipakai.'); }
      else if (n.state === 'error') live('Unduhan gagal. ' + n.error);
      else if (n.state === 'idle' && o.state !== 'idle' && !n.installed) live('Unduhan dibatalkan.');
      else if (vpActive(n.state) && !vpActive(o.state)) live('Mengunduh suara natural.');
      else if (n.state === 'extracting' && o.state !== 'extracting') live('Memasang suara natural.');
    }
    if (S.view === 'settings') { render(); const b = document.getElementById('vpbtn'); if (b) b.focus(); }
  } else if (n.percent !== o.percent) {
    const bar = document.getElementById('vpbar'), t = document.getElementById('vpt'), pb = bar && bar.parentElement;
    if (bar) bar.style.width = n.percent + '%';
    if (pb) pb.setAttribute('aria-valuenow', n.percent);
    if (t) t.textContent = vpLabel(n);
    if (n.percent % 25 === 0 && n.percent > 0 && n.percent < 100) live(`${n.percent} persen`);
  }
  if (vpActive(n.state)) vpTimer = setTimeout(vpRefresh, 500);
}
function vpAction(a) {
  const P = window.NetbacaPiper;
  if (a === 'start') { S.vp.error = ''; P.startDownload(); }
  else if (a === 'cancel') P.cancelDownload();
  else if (a === 'delete') {
    askConfirm('Hapus suara natural? Anda bisa mengunduhnya lagi nanti.', 'Hapus', () => { S.confirm = null; stopSpeech(); P.deletePack(); S.settings.voice_engine = 'natural'; vpRefresh(); render(); }, null, 'Batal');
    return;
  }
  vpRefresh();
}
function viewSettings() {
  const s = S.settings;
  const ch = (key, val, label) => `<button class="choice" data-set="${key}" data-val="${val}" aria-pressed="${String(s[key]) === val}">${label}</button>`;
  const th = (val, label, bg, fg) => `<button class="choice" data-set="theme" data-val="${val}" aria-pressed="${s.theme === val}"><span class="swatch" aria-hidden="true" style="background:${bg};color:${fg}">Aa</span><span class="tx">${label}</span>${s.theme === val ? ico.check(26, 'var(--accent)') : ''}</button>`;
  const sw = (key, label) => `<button class="sw" role="switch" aria-checked="${s[key]}" data-tog="${key}"><span>${label}</span><span class="st">${s[key] ? 'Aktif' : 'Mati'}<span class="tr"><i></i></span></span></button>`;
  return `${subHeader('Pengaturan')}<div class="scroll">
  <section class="card" aria-labelledby="h1"><h2 id="h1">Suara</h2>
    <div class="field"><div class="rowb"><label for="spd">Kecepatan baca</label><span id="spdv">${fmtSpeed(s.speed)}</span></div>
      <input id="spd" type="range" min="0.5" max="2" step="0.1" value="${s.speed}" aria-valuetext="${fmtSpeed(s.speed)}"><div class="hint"><span>Lambat</span><span>Cepat</span></div></div>
    ${window.NetbacaPiper ? voicePackField(ch) : `<div class="field"><span class="lbl">Jenis suara</span><div class="choices" role="group" aria-label="Jenis suara">${ch('voice', 'female', 'Perempuan')}${ch('voice', 'male', 'Laki-laki')}</div></div>`}
  </section>
  <section class="card" aria-labelledby="h2"><h2 id="h2">Tampilan</h2>
    <div class="field"><span class="lbl">Ukuran teks</span><div class="choices" role="group" aria-label="Ukuran teks">${ch('text_size', 'normal', 'Normal')}${ch('text_size', 'large', 'Besar')}${ch('text_size', 'xlarge', 'Sangat besar')}</div></div>
    <div class="field"><span class="lbl">Warna</span><div class="choices col" role="group" aria-label="Warna tampilan">
      ${th('yellow', 'Kuning di hitam', '#000000', '#FFD60A')}${th('white', 'Putih di hitam', '#000000', '#FFFFFF')}${th('dark_on_light', 'Hitam di putih', '#FFFFFF', '#000000')}</div></div>
  </section>
  <section class="card" aria-labelledby="h3"><h2 id="h3">Bantuan saat memindai</h2>${sw('camera_guide', 'Panduan suara kamera')}${sw('vibrate', 'Getar saat berhasil')}</section>
  <section class="card" aria-labelledby="h4"><h2 id="h4">Tentang</h2><button class="sw" data-go="license"><span>Lisensi</span>${ico.chev(28)}</button></section></div>`;
}
function viewLicense() {
  const li = (a, b, c) => `<li class="lic"><span class="a">${a}</span><span class="b">${b}</span><span class="c">${c}</span></li>`;
  return `${subHeader('Lisensi', 'settings', 'Pengaturan')}<div class="scroll"><p class="lead">Aplikasi ini dibuat dengan bantuan perangkat lunak sumber terbuka berikut.</p>
  <section class="lic me" aria-label="Lisensi proyek"><span class="a">Proyek ini</span><span class="b">MIT</span><span class="c">Versi aplikasi ${esc(S.version)}</span></section>
  <ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px">
    ${window.NetbacaOcr
      ? li('Pengenalan teks (OCR)', 'Google ML Kit Text Recognition', 'Copyright © Google LLC. Google ML Kit Terms of Service')
      : li('Pengenalan teks (OCR)', 'Windows OCR (Windows.Media.Ocr)', 'Bagian dari Windows')}
    ${window.NetbacaTts
      ? li('Suara natural (TTS)', 'Piper (suara id_ID news_tts) + sherpa-onnx', 'Piper: MIT. sherpa-onnx: Apache 2.0')
        + li('Suara cadangan (TTS)', 'Android TextToSpeech', 'Mengikuti lisensi sistem operasi')
      : li('Suara (TTS)', 'Piper + suara id_ID news_tts', 'MIT')}
    ${li('Huruf antarmuka', 'Atkinson Hyperlegible', 'SIL Open Font License 1.1')}
    ${li('Huruf sekunder', 'Inter', 'SIL Open Font License 1.1')}
    ${li('Backend', 'Python', 'PSF License')}
    ${li('Kerangka aplikasi', window.NetbacaPy ? 'Chaquopy (Python di Android)' : 'pywebview', window.NetbacaPy ? 'MIT' : 'BSD 3-Clause')}</ul></div>`;
}

let wasReady = false;
function render() {
  const v = S.view === 'home' ? (S.phase === 'ready' ? viewReady : S.phase === 'processing' ? viewProcessing : S.phase === 'review' ? viewReview : viewListening)
    : S.view === 'library' ? viewLibrary : S.view === 'settings' ? viewSettings : viewLicense;
  $app.innerHTML = v();
  bind();
  const ready = S.view === 'home' && S.phase === 'ready';
  if (ready && !S.scanner) { mountVideo(); startCamera(); }
  // Pemindai Google: umumkan sekali saat masuk ke layar siap pindai.
  if (ready && S.scanner && !wasReady) live(S.retake != null ? `Foto ulang halaman ${S.retake + 1}. Tekan Pindai.` : 'Siap memindai. Tekan Pindai.');
  wasReady = ready;
  if (S.view === 'library' && document.activeElement === document.body) { /* biarkan */ }
}
function bind() {
  $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $app.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => openDoc(+b.dataset.doc));
  const on = (id, fn) => { const e = document.getElementById(id); if (e) e.onclick = fn; };
  on('scan', scan); on('torch', toggleTorch); on('cancel', cancelScan);
  on('play', togglePlay); on('prev', () => step(-1)); on('next', () => step(1)); on('speed', cycleSpeed); on('nextscan', nextScan);
  on('retake', retakePage); on('backread', backToReading);
  on('readnow', readNow); on('rtk', retakeScan); on('rdel', discardScan);
  on('cno', closeConfirm); on('cyes', () => { const c = S.confirm; if (c) c.onYes(); });
  $app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => deleteDocFromLibrary(+b.dataset.del));
  const cno = document.getElementById('cno'); if (cno) cno.focus();
  $app.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { S.showPhoto = b.dataset.show === 'photo'; render(); });
  $app.querySelectorAll('.s').forEach(el => el.onclick = () => { stopSpeech(); S.idx = +el.dataset.i; S.playing = true; readCurrent(); render(); });
  const q = document.getElementById('q');
  if (q) q.oninput = () => { S.q = q.value; const pos = q.selectionStart; render(); const n = document.getElementById('q'); n.focus(); n.setSelectionRange(pos, pos); };
  $app.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
    S.settings[b.dataset.set] = b.dataset.set === 'speed' ? +b.dataset.val : b.dataset.val; saveSettings(); render();
    if (b.dataset.set === 'voice_engine') speakText(b.dataset.val === 'natural' && !S.vp.installed ? 'Suara natural belum diunduh. Memakai suara bawaan HP.' : 'Contoh suara.');
  });
  $app.querySelectorAll('[data-vp]').forEach(b => b.onclick = () => vpAction(b.dataset.vp));
  if (window.NetbacaPiper && S.view === 'settings') vpRefresh();
  $app.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { S.settings[b.dataset.tog] = !S.settings[b.dataset.tog]; saveSettings(); render(); });
  const sp = document.getElementById('spd');
  if (sp && sp.type === 'range') {
    sp.oninput = () => { S.settings.speed = +(+sp.value).toFixed(1); document.getElementById('spdv').textContent = fmtSpeed(S.settings.speed); sp.setAttribute('aria-valuetext', fmtSpeed(S.settings.speed)); };
    sp.onchange = () => { saveSettings(); speakText('Contoh kecepatan baca.'); };
  }
}

// ---------- mulai ----------
(async function init() {
  try { S.settings = Object.assign(S.settings, await invoke('get_settings')); } catch (_) { }
  try { S.version = await invoke('app_version'); } catch (_) { }
  if (window.NetbacaPiper) {   // Android: status paket suara (unduhan mungkin masih berjalan setelah aplikasi dibuka ulang)
    try { S.vp = JSON.parse(window.NetbacaPiper.status()); } catch (_) { }
    if (vpActive(S.vp.state)) vpRefresh();
  }
  applyLook(); await reloadDocs();
  if (hasWebSpeech) speechSynthesis.onvoiceschanged = () => { };
  render();
  appReady = true;
  // Aplikasi mungkin baru dibuat ulang setelah pemindai Google ditutup → lanjutkan hasil yang tertunda.
  if (window.NetbacaScanner) {
    let st = 'none'; try { st = window.NetbacaScanner.pendingState(); } catch (_) { }
    dbg('mulai: status hasil pindai = ' + st);
    if (st === 'ready') processPendingScan();
    else if (st === 'writing') announce('Menerima hasil pindai.');  // __scanReady() akan menyusul
  }
})();
// segarkan Library setiap kali dibuka
const _go = go;
go = function (view) { if (view === 'library') reloadDocs().then(() => _go(view)); else _go(view); };
