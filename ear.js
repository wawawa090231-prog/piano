// 耳朵：從麥克風聲音判斷彈了哪個音。純計算，不碰畫面，方便單獨測試。
const Ear = (() => {
  // 單音：YIN 演算法。回傳 {midi（可有小數）, d（越小越確定）} 或 null
  const half = new Float32Array(2048), diff = new Float32Array(1100);
  function single(buf, sr) {
    const off = buf.length - 4096, s = sr / 2, W = 1024;
    for (let i = 0; i < 2048; i++) half[i] = (buf[off + 2 * i] + buf[off + 2 * i + 1]) / 2;
    const max = Math.min(1000, Math.floor(s / 58));
    let sum = 0, best = -1, low = 1;
    diff[0] = 1;
    for (let t = 1; t <= max; t++) {
      let d = 0;
      for (let i = 0; i < W; i++) { const x = half[i] - half[i + t]; d += x * x; }
      sum += d;
      diff[t] = sum ? d * t / sum : 1;
    }
    for (let t = 8; t < max; t++) {
      if (diff[t] < 0.15) { while (t + 1 < max && diff[t + 1] < diff[t]) t++; best = t; break; }
      if (diff[t] < low) { low = diff[t]; best = t; }
    }
    if (best < 8 || diff[best] > 0.3) return null;
    const a = diff[best - 1], b = diff[best], c = diff[best + 1], q = a + c - 2 * b;
    const tau = best + (q ? (a - c) / (2 * q) : 0);
    return { midi: 69 + 12 * Math.log2(s / tau / 440), d: diff[best] };
  }

  // 某一個頻率的強度（Goertzel，加 Hann 窗）
  let win = null;
  function amp(buf, sr, f) {
    const n = buf.length;
    if (!win || win.length !== n) win = Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
    const k = 2 * Math.cos(2 * Math.PI * f / sr);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const x = buf[i] * win[i] + k * a - b; b = a; a = x; }
    return Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) * 4 / n;
  }

  // 和弦或雙手：檢查指定的音在不在聲音裡。回傳 {on, level}
  function has(buf, sr, midi, tune = 0) {
    const f = 440 * 2 ** ((midi + tune - 69) / 12), st = 2 ** (1 / 12);
    let peaks = 0, level = 0;
    for (let h = 1; h <= 4; h++) {
      const x = amp(buf, sr, f * h), side = Math.max(amp(buf, sr, f * h * st), amp(buf, sr, f * h / st));
      if (x > side * 1.5) { peaks++; level += x; }
    }
    return { on: peaks >= 2 && level > rms(buf, buf.length) * 0.12, level };
  }

  function rms(buf, n) {
    let s = 0;
    for (let i = buf.length - n; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / n);
  }
  return { single, has, rms };
})();
