/* チェロの声：本物のチェロの録音で音を鳴らす共通の部品（調弦・楽譜帳・道で使う）。
   録音は FluidR3 GM（Frank Wen 作、CC BY 3.0）を1音ずつ抜き出したもの（同じ場所の cello-samples.js、約1.3MB）。
   録音は約3秒なので、それより長い音は録音のまん中（1〜3秒）を、つなぎ目をなめらかにして繰り返して伸ばす。
   録音は A=440 で録られている。A=442 などにするときは rate（再生の速さ）で高さを合わせる。 */
(() => {
  const BASE = document.currentScript ? new URL(".", document.currentScript.src).href : "art/";
  const LO = 36, HI = 74;              // 録音がある範囲（C2〜D5）
  const LOOP_A = 1.0, LOOP_B = 3.0, XF = 0.3;
  const cache = {};                    // MIDI 番号 → { buf, a, b }
  let loading = null;

  function loadScript() {
    if (window.CELLO_SAMPLES) return Promise.resolve(true);
    if (!loading) loading = new Promise(ok => {
      const s = document.createElement("script");
      s.src = BASE + "cello-samples.js";
      s.onload = () => ok(!!window.CELLO_SAMPLES);
      s.onerror = () => { loading = null; console.warn("チェロの録音を読み込めませんでした"); ok(false); };
      document.head.append(s);
    });
    return loading;
  }
  // 範囲外の音は、いちばん近い録音を速く・遅く再生して出す
  const near = m => Math.max(LO, Math.min(HI, Math.round(m)));

  // つなぎ目の手前で、ループの始まりの直前の音へ少しずつ入れ替えておくと、繰り返しても「ぷつっ」と鳴らない
  function makeLoop(ctx, src) {
    const sr = src.sampleRate, b = Math.min(Math.floor(LOOP_B * sr), src.length - 1), a = Math.floor(LOOP_A * sr), x = Math.floor(XF * sr);
    if (b - a < 2 * x || a < x) return { buf: src, a: 0, b: src.duration };
    const out = ctx.createBuffer(src.numberOfChannels, src.length, sr);
    for (let c = 0; c < src.numberOfChannels; c++) {
      const d = src.getChannelData(c), o = out.getChannelData(c);
      o.set(d);
      for (let i = 0; i < x; i++) { const w = (i / x) * Math.PI / 2; o[b - x + i] = d[b - x + i] * Math.cos(w) + d[a - x + i] * Math.sin(w); }
    }
    return { buf: out, a: a / sr, b: b / sr };
  }

  async function decode(ctx, m) {
    if (cache[m]) return cache[m];
    const url = window.CELLO_SAMPLES && window.CELLO_SAMPLES[m];
    if (!url) return null;
    const bin = atob(url.slice(url.indexOf(",") + 1)), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const buf = await new Promise((ok, ng) => ctx.decodeAudioData(bytes.buffer, ok, ng));
    cache[m] = makeLoop(ctx, buf);
    return cache[m];
  }

  // 使う音を先に読み込んでおく（読み込めたら true）
  async function prepare(ctx, midis) {
    if (!(await loadScript())) return false;
    try { await Promise.all([...new Set(midis.map(near))].map(m => decode(ctx, m))).then(r => { if (r.some(x => !x)) throw new Error("録音の無い音がありました"); }); return true; }
    catch (e) { console.warn("チェロの録音を開けませんでした", e); return false; }
  }

  // 1音を鳴らす。prepare のあとに使う。読み込めていない音は null を返す（呼んだ側で作った音にする）
  function note(ctx, midi, t, dur, { gain = 1.4, rate = 1, dest = null } = {}) {
    const m = near(midi), s = cache[m]; if (!s) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = s.buf; src.playbackRate.value = rate * Math.pow(2, (midi - m) / 12);
    // 録音の出だしはゆっくり大きくなるので、短い音ほど少し先から鳴らして、すぐ聞こえるようにする
    const offset = dur < 0.6 ? 0.25 : 0.12;
    if (offset + dur * src.playbackRate.value > s.b - 0.05) { src.loop = true; src.loopStart = s.a; src.loopEnd = s.b; }
    const rel = Math.min(0.08, dur * 0.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, Math.max(t + 0.02, t + dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(g).connect(dest || ctx.destination);
    src.start(t, offset); src.stop(t + dur + 0.02);
    return src;
  }

  // 録音の高さの揺れ（ビブラート ±5〜8セント）を取る: 0.02秒ごとに高さを測り、いつも同じ高さになるように読み進める速さを変えて録り直す
  const steady = {};
  // 測る幅のぶん揺れを小さく見積もるので、同じことを3回くり返す（1回で±5セント→3回で±1〜2セント）
  const flatten = (ctx, s, midi) => { let q = s; for (let i = 0; i < 3; i++) q = flattenOnce(ctx, q, midi); return q; };
  function flattenOnce(ctx, s, midi) {
    const b = s.buf, sr = b.sampleRate, d = b.getChannelData(0), f0 = 440 * Math.pow(2, (midi - 69) / 12), hop = Math.floor(0.02 * sr), T = sr / f0;
    // 高さは「数周期あとの波形といちばん重なるずれ」で測る（周期の数をまとめると、わずかな揺れまで分かる）
    const n = Math.max(4, Math.round(0.03 * f0)), win = Math.floor(0.05 * sr), r = [];
    for (let i = 0; i + win + n * T * 1.03 < d.length; i += hop) {
      const score = lag => { let c = 0, e = 0; for (let k = 0; k < win; k += 2) { c += d[i + k] * d[i + k + lag]; e += d[i + k + lag] * d[i + k + lag]; } return c / Math.sqrt(e || 1); };
      let best = 0, bv = -Infinity; const lo = Math.floor(n * T * 0.985), hi = Math.ceil(n * T * 1.015), v = [];
      for (let lag = lo; lag <= hi; lag++) { const x = score(lag); v.push(x); if (x > bv) { bv = x; best = lag - lo; } }
      const y0 = v[best - 1], y2 = v[best + 1], p = y0 != null && y2 != null ? (y0 - y2) / (2 * (y0 - 2 * bv + y2) || 1) : 0;
      r.push(n * T / (lo + best + p));                       // 1 より大きい＝高い
    }
    const sm = r.map((_, i) => { const w = r.slice(Math.max(0, i - 1), i + 2).sort((a, b) => a - b); return w[w.length >> 1]; });
    const at = pos => { const x = Math.max(0, Math.min(sm.length - 1.001, (pos - win / 2 - n * T / 2) / hop)), i = Math.floor(x); return sm[i] + ((sm[i + 1] ?? sm[i]) - sm[i]) * (x - i); };
    const out = ctx.createBuffer(b.numberOfChannels, b.length, sr), ch = [...Array(b.numberOfChannels).keys()].map(c => [b.getChannelData(c), out.getChannelData(c)]);
    let pos = 0, len = 0;
    for (; len < b.length && pos < b.length - 2; len++) { const i = Math.floor(pos), f = pos - i; ch.forEach(([x, o]) => { o[len] = x[i] + (x[i + 1] - x[i]) * f; }); pos += 1 / at(pos); }
    // 繰り返しのつなぎ目は、周期のちょうど整数倍だけ離して、波の山をそろえる
    const x = Math.floor(XF * sr), end = Math.min(len - 10, Math.floor(2.7 * sr)), start = Math.round(end - Math.floor((end - 0.9 * sr) / T) * T);
    ch.forEach(([, o]) => { const c = o.slice(); for (let i = 0; i < x; i++) { const w = i / x; o[end - x + i] = c[end - x + i] * (1 - w) + c[start - x + i] * w; } });
    return { buf: out, a: start / sr, b: end / sr };
  }
  // 止めるまで鳴らし続ける（調弦の基準の音）。本物の録音を、揺れを取った正確な高さで繰り返す。戻り値の stop() で、ふわっと止まる
  function hold(ctx, midi, { gain = 1.1, rate = 1 } = {}) {
    const m = near(midi), s = cache[m]; if (!s) return null;
    const q = steady[m] = steady[m] || flatten(ctx, s, m), src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    src.buffer = q.buf; src.loop = true; src.loopStart = q.a; src.loopEnd = q.b; src.playbackRate.value = Math.pow(2, (midi - m) / 12) * rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.12);
    src.connect(g).connect(ctx.destination); src.start(t, 0.12);
    return { stop(fade = 0.25) { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + fade); try { src.stop(n + fade + 0.02); } catch (e) { /* もう止まっている */ } } };
  }

  window.CelloVoice = { load: loadScript, prepare, note, hold, ready: () => !!window.CELLO_SAMPLES };
})();
