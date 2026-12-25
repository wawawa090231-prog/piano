{
const $ = id => document.getElementById(id);
const LET = 'cdefgab', SEMI = [0, 2, 4, 5, 7, 9, 11], SOL = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const COL = ['#e5484d', '#f08c2e', '#f2c230', '#4caf6a', '#35a7d6', '#5465c9', '#9a56b8'];
const PC = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];            // 半音 → 唱名序號
const BLACK = [1, 3, 6, 8, 10];
const solOf = m => SOL[PC[m % 12]] + (BLACK.includes(m % 12) ? '♯' : '');
const ink = i => (who === 'kid' ? COL[i] : '#e58a8f');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- 進度與設定 ---------- */
let who = 'kid', lesson = null;
const GOAL = { kid: 300, adult: 600 };
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式存不了，仍可練習 */ } };
const prog = load('piano18', { kid: { stars: {}, days: {} }, adult: { stars: {}, days: {} } });
const opt = load('piano18opt', { sens: 6, oct: true, names: true, hint: true, tick: true, tune: 0 });
let db = null, dirty = new Set();
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const mergeMax = (a, b = {}) => { for (const k in b) a[k] = Math.max(+a[k] || 0, +b[k] || 0); };

const ready = {};      // 雲端讀到最新紀錄後才准寫回，避免蓋掉另一台平板的進度
async function sync(p) {
  if (!db) return;
  try {
    const ref = db.doc('progress/' + p), s = await ref.get();
    if (s.metadata?.fromCache) return;
    if (s.exists) { const d = s.data(); mergeMax(prog[p].stars, d.stars); mergeMax(prog[p].days, d.days); }
    ready[p] = true; keep('piano18', prog);
    if (dirty.has(p)) { dirty.delete(p); await ref.set({ stars: { ...prog[p].stars }, days: { ...prog[p].days } }); }
  } catch { dirty.add(p); }
}
let saving = Promise.resolve();
function save(p) { keep('piano18', prog); dirty.add(p); saving = saving.then(() => sync(p)); }
(async () => {
  try { db = window.claude?.use ? await window.claude.use('db') : null; } catch { db = null; }
  if (!db) return;
  for (const p of ['kid', 'adult']) { if (Object.keys(prog[p].days).length) dirty.add(p); await sync(p); }
  if (!$('home').hidden) drawHome(); else if (!$('course').hidden) drawCourse();
})();

function streak(p) {
  const d = prog[p].days; let n = 0, i = (d[day()] || 0) >= 60 ? 0 : 1;
  while ((d[day(i)] || 0) >= 60) { n++; i++; }
  return n;
}

/* ---------- 小工具：注音、星星 ---------- */
const zh = s => s.replace(/([一-鿿])([ㄅ-ㄩ]+)([ˊˇˋ˙]?)/g, (_, c, z, t) => `<span class="z">${c}<i>${[...z].map(x => `<u style="text-decoration:none">${x}</u>`).join('')}<s>${t}</s></i></span>`);
const bare = s => s.replace(/[ㄅ-ㄩˊˇˋ˙]/g, '');
const star = n => `<span class="stars" role="img" aria-label="${n} 顆星">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'y' : ''}"><path d="M12 2.5l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8z"/></svg>`).join('')}</span>`;

/* ---------- 畫面切換 ---------- */
function show(id) {
  if (id !== 'play') stop();
  for (const s of ['home', 'course', 'play']) $(s).hidden = s !== id;
  document.body.className = id === 'home' ? '' : who;
  if (id === 'home') drawHome();
  if (id === 'course') drawCourse();
}
function drawHome() {
  $('kidName').innerHTML = zh('小ㄒㄧㄠˇ朋ㄆㄥˊ友ㄧㄡˇ');
  for (const p of ['kid', 'adult']) {
    const m = Math.floor((prog[p].days[day()] || 0) / 60), n = streak(p);
    $(p + 'Day').textContent = `今天 ${m}／${GOAL[p] / 60} 分鐘` + (n ? `　連續 ${n} 天` : '');
  }
}
{ let h = ''; for (let i = 0; i <= 8; i++) h += `<path d="M${i * 75} 484V734" stroke="#8d8984" stroke-width="2"/>`; for (const i of [1, 2, 4, 5, 6]) h += `<rect x="${i * 75 - 22}" y="484" width="44" height="155" rx="4" fill="#1d1b1a"/>`; $('homeKeys').innerHTML = h; }

const real = p => LESSONS[p].filter(l => l.id);
function drawCourse() {
  const st = prog[who].stars, next = real(who).find(l => !st[l.id]);
  $('courseName').innerHTML = who === 'kid' ? zh('選ㄒㄩㄢˇ一ㄧ首ㄕㄡˇ歌ㄍㄜ') : `已得 ${Object.values(st).reduce((a, b) => a + b, 0)} 顆星，共 ${real('adult').length * 3} 顆`;
  $('week').innerHTML = [6, 5, 4, 3, 2, 1, 0].map(b => {
    const p = Math.min(100, (prog[who].days[day(b)] || 0) / GOAL[who] * 100), d = new Date(); d.setDate(d.getDate() - b);
    return `<span><i style="--p:${p}%"></i>${b ? '日一二三四五六'[d.getDay()] : '今天'}</span>`;
  }).join('');
  let n = 0;
  $('list').innerHTML = LESSONS[who].map(l => l.unit ? `<h3>${l.unit}</h3>` : `<button data-id="${l.id}" class="${l === next ? 'next' : ''}" style="--c:${COL[n++ % 7]}"><span>${zh(l.name)}</span>${star(st[l.id] || 0)}</button>`).join('');
}

/* ---------- 聲音 ---------- */
const ctx = new (window.AudioContext || window.webkitAudioContext)();
const out = ctx.createGain(); out.connect(ctx.destination);
const buf = {}, voice = {};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const decode = s => new Promise((ok, no) => ctx.decodeAudioData(bytes(s), ok, no));
const nameToMidi = s => { const m = /^([A-G])(s?)(\d)$/.exec(s); return SEMI[LET.indexOf(m[1].toLowerCase())] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1); };
const loaded = Promise.all([
  ...Object.entries(window.PIANO || {}).map(async ([k, v]) => { buf[nameToMidi(k)] = await decode(v); }),
  ...Object.entries(window.VOICE || {}).map(async ([k, v]) => { voice[k] = await decode(v); }),
]).catch(e => console.error('聲音載入失敗', e));
for (const e of ['pointerdown', 'touchend', 'click']) addEventListener(e, () => { if (ctx.state !== 'running') ctx.resume(); }, true);

let deaf = 0;            // 平板自己出聲時，先不要聽麥克風
const hush = s => { deaf = Math.max(deaf, performance.now() + s * 1000); };
function tone(m, sec = 1, vol = .9) {
  const near = Object.keys(buf).map(Number).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0];
  if (near === undefined) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = buf[near]; s.playbackRate.value = 2 ** ((m - near) / 12);
  g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + sec); g.gain.exponentialRampToValueAtTime(.001, t + sec + .35);
  s.connect(g).connect(out); s.start(); s.stop(t + sec + .4);
  live.add(s); s.onended = () => live.delete(s);
  hush(sec + .5);
}
const live = new Set();
let talk = null;
function say(k) {
  if (who !== 'kid' || !voice[k]) return 0;
  try { talk?.stop(); } catch { /* 已經播完 */ }
  talk = ctx.createBufferSource(); talk.buffer = voice[k]; talk.connect(out); talk.start();
  hush(voice[k].duration + .15);
  return voice[k].duration;
}
let noise = null;
function tick(strong) {
  if (!opt.tick) return;
  if (!noise) { noise = ctx.createBuffer(1, 900, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < 900; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90); }
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = strong ? 3200 : 2100; g.gain.value = strong ? .9 : .5;
  s.connect(f).connect(g).connect(out); s.start();
}

/* ---------- 讀譜 ---------- */
function parseNote(s, oct) {
  const m = /^([a-g])(#?)(\d?)$/.exec(s), o = m[3] ? +m[3] : oct, l = LET.indexOf(m[1]);
  return { m: SEMI[l] + (m[2] ? 1 : 0) + 12 * (o + 1), d: o * 7 + l, sharp: !!m[2] };
}
function parseLine(text, hand, pos) {
  let t = 0; const list = [], oct = hand === 'R' ? 4 : 3, base = pos ? parseNote(pos, oct).d : null;
  for (const w of text.split(/\s+/)) {
    if (w === '|' || !w) continue;
    const [, names, dur, fin] = /^([^:^]+)(?::([\d.]+))?(?:\^(\d))?$/.exec(w), len = +(dur || 1);
    if (names === 'r') list.push({ t, len, hand, rest: true });
    else for (const n of names.split('+')) {
      const p = parseNote(n, oct), k = base === null ? -1 : p.d - base;
      list.push({ ...p, t, len, hand, f: fin ? +fin : k >= 0 && k < 5 ? (hand === 'R' ? k + 1 : 5 - k) : 0 });
    }
    t += len;
  }
  return { list, total: t };
}
function build(l) {
  const beats = l.beats || 4, hand = l.left ? 'L' : 'R';
  if (l.rand) {
    const pick = []; while (pick.length < l.n) { const x = l.rand[Math.floor(Math.random() * l.rand.length)]; if (x !== pick.at(-1)) pick.push(x); }
    l = { ...l, R: null, L: null, [hand]: pick.join(' ') };
  }
  const r = l.R ? parseLine(l.R, 'R', l.pos) : { list: [], total: 0 }, b = l.L ? parseLine(l.L, 'L', l.posL) : { list: [], total: 0 };
  return { notes: [...r.list, ...b.list].sort((x, y) => x.t - y.t || x.m - y.m), total: Math.max(r.total, b.total), beats, pick: l.pick || 0, R: !!l.R, L: !!l.L };
}

/* ---------- 琴鍵 ---------- */
let range = { lo: 60, hi: 83, whites: 14 }, keyEl = {}, held = new Map();
const isW = m => !BLACK.includes(m % 12);
function layKeys() {
  const ms = song.notes.filter(n => !n.rest).map(n => n.m);
  let lo = Math.floor(Math.min(...ms) / 12) * 12, hi = Math.floor(Math.max(...ms) / 12) * 12 + 11;
  if (Math.max(...ms) % 12 === 0 && hi - lo > 12) hi -= 11;
  if (hi - lo < 23) { if (song.L && !song.R) lo -= 12; else hi = lo + 23; }
  let w = 0; for (let m = lo; m <= hi; m++) if (isW(m)) w++;
  range = { lo, hi, whites: w };
  let i = 0, h = '';
  for (let m = lo; m <= hi; m++) {
    const c = ink(PC[m % 12]), W = 100 / w;
    if (isW(m)) { h += `<div class="k w" data-m="${m}" style="left:${i * W}%;width:${W}%;--c:${c}"></div>`; i++; }
    else h += `<div class="k b" data-m="${m}" style="left:${(i - .31) * W}%;width:${.62 * W}%;--c:${c}"></div>`;
  }
  $('keys').innerHTML = h;
  keyEl = {}; for (const e of $('keys').children) keyEl[e.dataset.m] = e;
  lit = ''; hints([]);
}
const keyX = m => { let i = 0; for (let k = range.lo; k < m; k++) if (isW(k)) i++; return (isW(m) ? i + .5 : i) / range.whites; };
let lit = '';
function hints(ns) {
  const sig = ns.map(n => n.m + ':' + n.f).join() + opt.names;
  if (sig === lit) return; lit = sig;
  for (const m in keyEl) {
    const n = ns.find(x => x.m == m), e = keyEl[m];
    e.classList.toggle('hint', !!n);
    e.innerHTML = (n?.f ? `<b>${n.f}</b>` : '') + (isW(+m) ? (opt.names ? solOf(+m) : '') + (m == 60 && who === 'adult' ? '<small>中央</small>' : '') : '');
  }
}
function flash(m, bad) {
  const e = keyEl[m]; if (!e) return;
  e.classList.add(bad ? 'bad' : 'on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('bad', 'on'), 260);
}
$('keys').addEventListener('pointerdown', e => {
  const m = +e.target.closest('.k')?.dataset.m; if (!m) return;
  e.preventDefault(); tone(m, .7); input(m, 'touch');
});

/* ---------- 練習 ---------- */
let song = null, groups = [], mode = null, pos = 0, gi = 0, span = [0, 0], wrong = 0, hitN = 0, badBar = {}, stepAt = 0, began = 0, lastAct = 0, fish = [], poly = false;
const now = () => performance.now();
const rate = () => +$('rate').value;
const bps = () => lesson.bpm / 60 * rate();

function openLesson(l) {
  lesson = l; song = build(l);
  $('title').textContent = bare(l.name);
  $('hand').hidden = !(song.R && song.L); $('hand').value = 'B';
  const bars = Math.ceil((song.total - song.pick) / song.beats), parts = Math.ceil(bars / 4);
  $('part').hidden = parts < 2 || !!l.rand;
  $('part').innerHTML = '<option value="all">整首</option>' + Array.from({ length: parts }, (_, i) => `<option value="${i}">第 ${i + 1} 句</option>`).join('');
  $('rate').hidden = !!l.rand; $('rate').value = who === 'kid' ? '.75' : '.6';
  show('play'); layKeys(); select(); intro();
  if (who === 'kid') say(l.say || 'play');
}
function select() {
  const h = $('hand').hidden ? 'B' : $('hand').value, p = $('part').value;
  span = p === 'all' ? [0, song.total] : [+p ? song.pick + p * 4 * song.beats : 0, Math.min(song.total, song.pick + (+p + 1) * 4 * song.beats)];
  const map = new Map();
  for (const n of song.notes) if (!n.rest && (h === 'B' || n.hand === h) && n.t >= span[0] && n.t < span[1]) {
    n.st = 0; if (!map.has(n.t)) map.set(n.t, { t: n.t, notes: [] }); map.get(n.t).notes.push(n);
  }
  groups = [...map.values()].sort((a, b) => a.t - b.t);
  poly = (h === 'B' && song.R && song.L) || groups.some(g => g.notes.length > 1);
  pos = groups[0]?.t ?? 0; gi = 0;
}
const btns = [['listen', '聽示範', '聽ㄊㄧㄥ', 'plain'], ['wait', '慢慢彈', '彈ㄊㄢˊ', 'big'], ['beat', '跟拍子', '跟ㄍㄣ拍ㄆㄞ子ㄗ˙', 'plain']];
const modeRow = () => `<div class="row">${btns.filter(b => !lesson.rand || b[0] === 'wait').map(b => `<button class="${b[3]}" data-mode="${b[0]}">${who === 'kid' ? zh(b[2]) : lesson.rand ? '開始' : b[1]}</button>`).join('')}</div>`;
function intro() {
  $('card').hidden = false; $('stop').hidden = true;
  $('card').innerHTML = `<h2>${zh(lesson.name)}</h2>${star(prog[who].stars[lesson.id] || 0)}${lesson.tip ? `<ul>${lesson.tip.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${modeRow()}`;
}
async function start(m) {
  $('card').hidden = true; $('stop').hidden = false;
  if (lesson.rand) { song = build(lesson); }
  select();
  mode = 'load'; await loaded; if (mode !== 'load') return;
  wrong = hitN = 0; badBar = {}; fish = []; lastHit = null; began = lastAct = now();
  const v = say({ listen: 'listen', wait: 'play', beat: 'beat' }[m]);
  mode = m; stepAt = now(); baseLv = {};
  if (m !== 'wait') pos = groups[0].t - (m === 'beat' ? song.beats : 1) - v * bps();
  beatNo = Math.floor(pos); lastNow = now();
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* 不支援就算了 */ }
}
let wake = null, beatNo = 0, lastHit = null, lastNow = 0;
function stop() {
  mode = null; for (const s of live) try { s.stop(); } catch { /* 已停 */ }
  try { talk?.stop(); } catch { /* 已停 */ }
  try { wake?.release(); } catch { /* 沒有鎖 */ }
  wake = null; if (lesson) save(who);
}
const barOf = t => t < song.pick ? 0 : Math.floor((t - song.pick) / song.beats) + 1;   // 弱起算第 0 小節

function hit(n) {
  n.st = 1; lastHit = n.m; lastAct = now(); flash(n.m);
  fish.push({ x: keyX(n.m), t: now(), c: COL[PC[n.m % 12]] });
}
// 收到一個音（螢幕琴鍵或麥克風單音）
function input(m, from) {
  lastAct = now();
  const same = n => from === 'touch' || !opt.oct ? n.m === m : (n.m - m) % 12 === 0;
  if (mode === 'wait') {
    const g = groups[gi]; if (!g) return;
    const n = g.notes.find(x => !x.st && same(x));
    if (n) { hit(n); if (g.notes.every(x => x.st)) nextGroup(); return true; }
    miss(m, g);
  } else if (mode === 'beat') {
    const p = pos - (from === 'mic' ? .12 * bps() : 0), w = .3 * bps();
    let best = null;
    for (const g of groups) if (Math.abs(g.t - p) < w) for (const n of g.notes) if (!n.st && same(n) && (!best || Math.abs(n.t - p) < Math.abs(best.t - p))) best = n;
    if (best) { hit(best); hitN++; return true; }
    flash(m, true);
  } else flash(m);
}
let wrongAt = 0;
function miss(m, g) {
  flash(m, true); wrong++; const b = barOf(g.t); badBar[b] = (badBar[b] || 0) + 1;
  if (who === 'kid' && now() - wrongAt > 6000) { wrongAt = now(); say('wrong'); }
}
function nextGroup() { gi++; stepAt = now(); baseLv = {}; hitN++; if (gi >= groups.length) { const id = began; setTimeout(() => mode === 'wait' && id === began && finish(), 700); } }

function finish() {
  const m = mode, n = groups.length, full = $('part').value === 'all' && ($('hand').hidden || $('hand').value === 'B'), all = groups.reduce((a, g) => a + g.notes.length, 0);
  stop();
  if (m === 'listen') return intro();
  let s, text;
  if (m === 'wait') {
    const sec = (now() - began) / 1000;
    s = wrong <= n * .1 ? 2 : 1;
    if (lesson.rand && s === 2 && sec / n < 3) s = 3;
    text = lesson.rand ? `平均每個音 ${(sec / n).toFixed(1)} 秒，彈錯 ${wrong} 次` : `彈完 ${n} 個音，彈錯 ${wrong} 次`;
  } else {
    const p = Math.round(hitN / all * 100);
    s = p >= 80 && (who === 'kid' || rate() >= .75) ? 3 : p >= 50 ? 2 : 0;
    text = `跟上 ${p}% 的音` + (p >= 80 && s < 3 ? '，速度調到 75% 以上就有三顆星' : '');
    for (const g of groups) for (const x of g.notes) if (!x.st) { const b = barOf(g.t); badBar[b] = (badBar[b] || 0) + 1; }
  }
  const old = prog[who].stars[lesson.id] || 0;
  if (full) { prog[who].stars[lesson.id] = Math.max(old, s); save(who); } else text += '（練整首、兩手都彈才算星星）';
  const worst = Object.entries(badBar).sort((a, b) => b[1] - a[1])[0];
  const list = real(who), nx = list[list.indexOf(lesson) + 1];
  const fix = who === 'adult' && worst && !lesson.rand && !$('part').hidden && worst[1] > 1;
  const partNo = fix ? Math.min($('part').options.length - 2, Math.max(0, Math.floor((worst[0] - 1) / 4))) : 0;
  $('card').hidden = false; $('stop').hidden = true;
  $('card').innerHTML = `${star(s)}${who === 'kid' ? '' : `<h2>${s >= 2 ? '彈得很穩' : '完成一次'}</h2><p>${text}</p>`}${fix ? `<p>第 ${worst[0]} 小節最常出錯。</p>` : ''}${modeRow()}<div class="row">${fix ? `<button class="plain" data-fix="${partNo}">只練第 ${partNo + 1} 句</button>` : ''}${nx && s ? `<button class="plain" data-id="${nx.id}">${who === 'kid' ? zh('下ㄒㄧㄚˋ一ㄧ首ㄕㄡˇ') : '下一課：' + nx.name}</button>` : ''}</div>`;
  say(s === 3 ? 'great' : s ? 'done' : 'again');
}

/* ---------- 麥克風 ---------- */
let stream = null, an = null, tb = null, baseLv = {}, hist = [], onsetAt = 0, armed = false, cur = null, curN = 0, emitted = null, tuning = null, passT = 0;
async function micOn() {
  if (stream) return micOff();
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    await ctx.resume();
    an = ctx.createAnalyser(); an.fftSize = 8192; tb = new Float32Array(8192);
    ctx.createMediaStreamSource(stream).connect(an);
    $('micMsg').textContent = '正在聽。彈一個音，看看下面的音量有沒有動。';
  } catch (e) {
    stream = null;
    $('micMsg').textContent = e.name === 'NotFoundError' ? '找不到麥克風。可以先按螢幕上的琴鍵練習。' : '麥克風沒有開啟。請用 Safari 開這個頁面，並選「允許」。也可以先按螢幕上的琴鍵練習。';
    if (!$('setup').open) $('setup').showModal();
  }
  micUi();
}
function micOff() { stream?.getTracks().forEach(t => t.stop()); stream = an = null; if (navigator.audioSession) navigator.audioSession.type = 'auto'; $('micMsg').textContent = '麥克風已關閉。'; micUi(); }
function micUi() { $('mic').classList.toggle('live', !!stream); $('heard').textContent = stream ? '聽' : '開麥克風'; $('mic2').textContent = stream ? '關麥克風' : '開麥克風'; }

const gate = () => .05 * .62 ** opt.sens;      // 靈敏度 1～10 → 音量門檻
function listenFrame(t) {
  an.getFloatTimeDomainData(tb);
  const v = Ear.rms(tb, 1024);
  if ($('setup').open) $('meter').firstElementChild.style.width = Math.min(100, Math.max(0, 100 + 30 * Math.log10(v + 1e-5))) + '%';
  hearFrame(tb, ctx.sampleRate, t, v);
}
function hearFrame(b, sr, t, v) {
  if (t < deaf) { hist = []; armed = false; baseLv = {}; cur = null; return; }
  hist.push([t, v]); while (hist.length && hist[0][0] < t - 150) hist.shift();
  const low = Math.min(...hist.map(h => h[1]));
  if (v > gate() && v > low * 1.5 && t - onsetAt > 160) { onsetAt = t; armed = true; }
  if (v < gate()) { cur = null; curN = 0; if (v < gate() * .5) emitted = null; return; }

  if (poly && (mode === 'wait' || mode === 'beat')) {
    const want = mode === 'wait' ? [groups[gi]] : groups.filter(g => Math.abs(g.t - pos + .15 * bps()) < .32 * bps());
    for (const g of want) if (g) for (const n of g.notes) if (!n.st) {
      const r = Ear.has(b, sr, n.m, opt.tune), k = n.m + '@' + n.t;
      // 上一個音剛敲下去的 0.2 秒內泛音還在變大，先更新底線，不判斷
      if (baseLv[k] === undefined || (mode === 'wait' && t - passT < 200)) { baseLv[k] = r.level; continue; }
      if (r.on && r.level > gate() * .5 && r.level > baseLv[k] * 1.5) {
        hit(n); if (mode === 'beat') hitN++; else if (g.notes.every(x => x.st)) { nextGroup(); passT = t; return; }
      } else baseLv[k] = Math.min(baseLv[k], r.level);
    }
    return;
  }
  const p = Ear.single(b, sr); if (!p) return;
  const x = p.midi - opt.tune, m = Math.round(x);
  if (Math.abs(x - m) > .42) return;
  if (m === cur) curN++; else { cur = m; curN = 1; }
  if (curN === 2) $('heard').textContent = solOf(m);
  if (tuning && curN >= 6) {      // 校音：請使用者彈中央 Do，記下這台琴的偏差
    let d = p.midi - 60; d -= 12 * Math.round(d / 12);
    if (Math.abs(d) < 1.5) { opt.tune = d; keep('piano18opt', opt); $('micMsg').textContent = `校音完成，這台琴偏差 ${Math.round(d * 100)} 音分。`; }
    else $('micMsg').textContent = '聽到的不是 Do，請再按一次校音。';
    tuning = null; return;
  }
  const fresh = armed && t - onsetAt > 90;   // 敲下去後等聲音穩定再判斷
  if (curN < 2 || !(fresh || (m !== emitted && t - onsetAt > 90))) return;
  if (mode === 'wait') {
    const g = groups[gi]; if (!g) return;
    const ok = g.notes.some(n => !n.st && (opt.oct ? (n.m - m) % 12 === 0 : n.m === m));
    const ringing = lastHit !== null && (lastHit - m) % 12 === 0;
    if (!ok && (ringing || curN < 5 || t - onsetAt > 500)) return;   // 殘響或雜音，不算錯
  }
  armed = false; emitted = m;
  if (input(m, 'mic') && Math.abs(x - m) < .4) { opt.tune = Math.max(-1, Math.min(1, opt.tune + .08 * (x - m))); }
}

/* ---------- 畫布 ---------- */
const cv = $('cv'), g2 = cv.getContext('2d');
let W = 0, H = 0;
const ro = new ResizeObserver(() => { const r = $('stage').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1) || 1; W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g2.setTransform(d, 0, 0, d, 0, 0); });
ro.observe($('stage'));
const FONT = 'Huninn,"PingFang TC","Microsoft JhengHei",sans-serif';

function drawFish(x, y, s, c, a) {
  const g = g2; g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = c;
  g.globalAlpha = .55; g.beginPath(); g.moveTo(-4, -6); g.quadraticCurveTo(-14, -34, -30, -38); g.quadraticCurveTo(-28, -16, -14, -4); g.moveTo(-4, 6); g.quadraticCurveTo(-14, 34, -30, 38); g.quadraticCurveTo(-28, 16, -14, 4); g.fill();
  g.globalAlpha = 1; g.beginPath(); g.moveTo(34, 0); g.quadraticCurveTo(16, -17, -12, -11); g.lineTo(-32, -2); g.lineTo(-48, -13); g.quadraticCurveTo(-42, 0, -48, 13); g.lineTo(-32, 2); g.lineTo(-12, 11); g.quadraticCurveTo(16, 17, 34, 0); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(20, -5, 3.6, 0, 7); g.arc(20, 5, 3.6, 0, 7); g.fill(); g.restore();
}
function wave(y, c, t, amp) { g2.fillStyle = c; g2.beginPath(); g2.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g2.lineTo(x, y + Math.sin(x / 60 + t) * amp); g2.lineTo(W, H); g2.fill(); }

function drawSea(t) {
  const g = g2, sea = H - 46, px = Math.max(70, H / 4.6), tt = calm ? 0 : t / 900;
  g.fillStyle = '#d6eef7'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffd45e'; g.beginPath(); g.arc(W * .87, H * .22, 34, 0, 7); g.fill();
  g.fillStyle = '#b5dcc4'; g.beginPath(); g.moveTo(0, sea + 20); g.quadraticCurveTo(W * .14, sea - H * .34, W * .3, sea - H * .16); g.quadraticCurveTo(W * .4, sea - H * .3, W * .56, sea + 20); g.fill();
  wave(sea, '#7cc8e6', tt, 5);
  const wide = W / range.whites;
  for (const gr of groups) for (const n of gr.notes) {
    if (n.st) continue;
    const y = sea - (n.t - pos) * px, x = keyX(n.m) * W, len = Math.max(0, n.len * px - 46);
    if (y < -60 || y > H + 40) continue;
    const i = PC[n.m % 12], r = Math.min(30, wide * .42);
    g.globalAlpha = .4; g.fillStyle = COL[i]; g.beginPath(); g.roundRect(x - r * .4, y - 26 - len, r * .8, len + 10, r * .4); g.fill(); g.globalAlpha = 1;
    drawFish(x, y - 22, r / 26, COL[i], Math.PI / 2);
    g.fillStyle = '#12344a'; g.font = `${Math.round(r * .8)}px ${FONT}`; g.textAlign = 'left'; g.fillText(solOf(n.m), x + r * 1.05, y - 16);
  }
  wave(sea + 16, '#35a7d6', tt * 1.3 + 2, 5);
  // 彈對了，飛魚跳出海面
  fish = fish.filter(f => t - f.t < 1100);
  for (const f of fish) {
    const p = (t - f.t) / 1100, x = f.x * W + p * W * .16, y = sea + 10 - Math.sin(p * Math.PI) * H * .62;
    drawFish(x, y, 1.35, f.c, -1.1 + p * 2.3);
    if (p < .4) { g.fillStyle = '#fff'; for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(f.x * W + k * 20 * (1 + p * 2), sea - Math.sin(p * 2.5 * Math.PI) * (46 - Math.abs(k) * 12), 5, 0, 7); g.fill(); } }
  }
  wave(sea + 30, '#1f86b5', tt * 1.7, 4);
  if (mode === 'wait' || mode === 'beat') { g.fillStyle = '#12344a'; g.font = `24px ${FONT}`; g.textAlign = 'left'; g.fillText(`${hitN} / ${mode === 'wait' ? groups.length : groups.reduce((a, x) => a + x.notes.length, 0)}`, 18, 34); }
}

function drawStaff(t) {
  const g = g2, both = song.R && song.L, gap = Math.min(22, H / (both ? 25 : 14)), x0 = Math.max(150, W * .2), px = Math.max(74, gap * 5.4);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const topR = both ? gap * 4.4 + Math.max(0, (H - 25 * gap) / 2) : (H - 4 * gap) / 2, topL = both ? topR + gap * 11 : (H - 4 * gap) / 2;   // 各譜表第五線位置
  const Y = n => n.hand === 'R' ? topR + 4 * gap - (n.d - 30) * gap / 2 : topL + 4 * gap - (n.d - 18) * gap / 2;
  g.strokeStyle = '#1d1b1a'; g.lineWidth = 1.2; g.beginPath();
  for (const [on, y] of [[song.R, topR], [song.L, topL]]) if (on) for (let i = 0; i < 5; i++) { g.moveTo(16, y + i * gap); g.lineTo(W, y + i * gap); }
  const y1 = song.R ? topR : topL, y2 = (song.L ? topL : topR) + 4 * gap;
  g.moveTo(16, y1); g.lineTo(16, y2); g.stroke();
  // 目前位置
  g.fillStyle = '#b3202c14'; g.fillRect(x0 - gap * 1.4, 0, gap * 2.8, H);
  g.save(); g.beginPath(); g.rect(gap * 6.4, 0, W, H); g.clip();
  g.beginPath(); g.lineWidth = 1.4;
  for (let b = song.pick; b <= song.total + .01; b += song.beats) { const x = x0 + (b - pos) * px - gap * 1.7; if (b > 0 && x > 0 && x < W) { g.moveTo(x, y1); g.lineTo(x, y2); if (b >= song.total) { g.moveTo(x + 5, y1); g.lineTo(x + 5, y2); } } }
  g.stroke();
  const chosen = $('hand').hidden ? 'B' : $('hand').value, stack = {};
  for (const n of song.notes) {
    const x = x0 + (n.t - pos) * px; if (x < -60 || x > W + 60) continue;
    const off = n.t < span[0] || n.t >= span[1] || (chosen !== 'B' && n.hand !== chosen), top = n.hand === 'R' ? topR : topL;
    g.globalAlpha = off ? .22 : 1;
    if (n.rest) { g.fillStyle = '#1d1b1a'; if (n.len >= 3) g.fillRect(x - gap * .6, top + gap, gap * 1.2, gap / 2); else if (n.len === 2) g.fillRect(x - gap * .6, top + gap * 1.5, gap * 1.2, gap / 2); else { g.font = `${gap * 3.6}px "Noto Music"`; g.textAlign = 'center'; g.fillText(n.len >= 1 ? '\u{1D13D}' : '\u{1D13E}', x, top + gap * 2.6); } continue; }
    const y = Y(n), active = !off && mode && Math.abs(n.t - (mode === 'wait' ? groups[gi]?.t ?? -9 : pos)) < (mode === 'wait' ? .01 : .2);
    const c = n.st ? '#8d8984' : active ? '#b3202c' : '#1d1b1a';
    g.fillStyle = g.strokeStyle = c; g.lineWidth = 1.4;
    g.beginPath();                                                  // 加線
    for (let l = top + 5 * gap; l <= y + 1; l += gap) { g.moveTo(x - gap, l); g.lineTo(x + gap, l); }
    for (let l = top - gap; l >= y - 1; l -= gap) { g.moveTo(x - gap, l); g.lineTo(x + gap, l); }
    g.stroke();
    g.save(); g.translate(x, y); g.rotate(-.35); g.beginPath(); g.ellipse(0, 0, gap * .66, gap * .46, 0, 0, 7);
    if (n.len >= 2) { g.lineWidth = gap * .17; g.stroke(); } else g.fill(); g.restore();
    if (n.len < 4) {                                                // 符桿與符尾
      const up = y > top + 2 * gap, sx = x + (up ? 1 : -1) * gap * .6, ey = y + (up ? -1 : 1) * gap * 3.3; g.lineWidth = 1.7;
      g.beginPath(); g.moveTo(sx, y); g.lineTo(sx, ey); g.stroke();
      if (n.len < 1) { const s = up ? 1 : -1; g.lineWidth = 2.6; g.beginPath(); g.moveTo(sx, ey); g.quadraticCurveTo(sx + gap * .2, ey + s * gap, sx + gap * .95, ey + s * gap * 1.7); g.stroke(); }
    }
    if (n.len === 1.5 || n.len === 3) { g.beginPath(); g.arc(x + gap * 1.1, y - gap * .25, gap * .16, 0, 7); g.fill(); }
    if (n.sharp) { g.font = `${gap * 2}px ${FONT}`; g.textAlign = 'center'; g.fillText('♯', x - gap * 1.35, y + gap * .65); }
    g.textAlign = 'center';
    const k = n.hand + n.t, i = stack[k] = (stack[k] || 0) + 1, fs = Math.max(13, gap * .95), low = Math.max(top + 6.7 * gap, top + 4 * gap + 26);
    if (n.f && !lesson.quiz) { g.font = `${fs}px ${FONT}`; g.fillText(n.f, x, top - gap * (n.d > (n.hand === 'R' ? 39 : 27) ? 3.4 : 1.4)); }
    if (opt.names && !lesson.quiz) { g.font = `${fs}px ${FONT}`; g.fillText(solOf(n.m), x, low + (i - 1) * fs * 1.05); }
  }
  g.globalAlpha = 1; g.restore();
  g.fillStyle = '#1d1b1a'; g.textAlign = 'left';
  g.font = `${gap * 4}px "Noto Music"`;
  if (song.R) g.fillText('\u{1D11E}', 22, topR + gap * 3);
  if (song.L) g.fillText('\u{1D122}', 22, topL + gap);
  g.font = `${gap * 2.1}px Georgia,serif`; g.textAlign = 'center';
  for (const [on, y] of [[song.R, topR], [song.L, topL]]) if (on) { g.fillText(song.beats, gap * 5.4 + 8, y + gap * 1.75); g.fillText(4, gap * 5.4 + 8, y + gap * 3.75); }
}

/* ---------- 主迴圈 ---------- */
let secAcc = 0, micSkip = 0;
function step(t) {
  const dt = Math.min(.1, Math.max(0, (t - lastNow) / 1000)); lastNow = t;
  if (stream && an && (micSkip ^= 1)) listenFrame(t);
  if ($('play').hidden || !song) return;
  if (mode === 'wait') {
    const g = groups[gi];
    if (g) pos = Math.min(g.t, pos + dt * Math.max(bps() * 1.6, (g.t - pos) * 5));
    hints(g && ((opt.hint && !lesson.quiz) || t - stepAt > 5000) ? g.notes.filter(n => !n.st) : []);
  } else if (mode === 'listen' || mode === 'beat') {
    pos += dt * bps();
    if (Math.floor(pos) > beatNo) { beatNo = Math.floor(pos); if (mode === 'beat') { const k = beatNo - song.pick; tick(((k % song.beats) + song.beats) % song.beats === 0); } }
    if (mode === 'listen') while (groups[gi] && groups[gi].t <= pos) { for (const n of groups[gi].notes) { tone(n.m, n.len / bps() * .95); hit(n); } gi++; lastAct = 0; }
    else hints(opt.hint ? groups.filter(g => g.t - pos < .45 * bps() && g.t - pos > -.2 * bps()).flatMap(g => g.notes.filter(n => !n.st)) : []);
    if (mode === 'listen') hints([]);
    if (pos > span[1] + .6 * bps()) finish();
  } else hints([]);
  if ((mode === 'wait' || mode === 'beat') && t - lastAct < 20000) {   // 有在彈才算練習時間
    secAcc += dt; if (secAcc >= 1) { const d = prog[who].days, k = day(); d[k] = (d[k] || 0) + 1; secAcc -= 1; if (d[k] % 20 === 0) save(who); else keep('piano18', prog); }
  }
  if (W) who === 'kid' ? drawSea(t) : drawStaff(t);
}
const loop = t => { step(t); requestAnimationFrame(loop); };
requestAnimationFrame(loop);

/* ---------- 按鈕 ---------- */
$('toKid').onclick = () => { who = 'kid'; show('course'); say('home'); };
$('toAdult').onclick = () => { who = 'adult'; show('course'); };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.go) show(d.go);
  else if (d.id) openLesson(real(who).find(l => l.id === d.id));
  else if (d.mode) start(d.mode);
  else if (d.fix) { $('part').value = d.fix; start('wait'); }
  else if (d.open) $('setup').showModal();
});
for (const id of ['hand', 'part']) $(id).onchange = () => { stop(); select(); intro(); };
$('stop').onclick = () => { stop(); select(); intro(); };
$('mic').onclick = $('mic2').onclick = micOn;
$('tune').onclick = async () => { if (!stream) await micOn(); if (stream) { tuning = 1; curN = 0; $('micMsg').textContent = '請彈一下中央 Do，讓聲音延長。'; } };
$('closeSetup').onclick = () => $('setup').close();
for (const id of ['oct', 'names', 'hint', 'tick']) { $(id).checked = opt[id]; $(id).onchange = e => { opt[id] = e.target.checked; keep('piano18opt', opt); lit = ''; }; }
$('sens').value = opt.sens; $('sens').oninput = e => { opt.sens = +e.target.value; keep('piano18opt', opt); };
document.addEventListener('visibilitychange', () => { if (document.hidden && lesson && mode) { stop(); select(); intro(); } });
show('home');
if (location.hostname.endsWith('.github.io')) navigator.serviceWorker?.register('sw.js').catch(() => {});   // 離線使用

// 測試用（不影響使用）
window.pianoTest = { hearFrame, step, start, buf, loaded, get s() { return { mode, gi, pos, wrong, hitN, n: groups.length, poly, tune: opt.tune }; }, group: () => groups[gi], groups: () => groups, unmute() { deaf = 0; }, set(o) { Object.assign(opt, o); } };
}
