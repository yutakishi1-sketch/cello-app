/* ピアノの声：チェロ＋ピアノの曲のピアノを、本物のピアノの録音で鳴らす共通の部品（楽譜帳）。ピアノの練習アプリの部品を写したもの。
   録音は FluidR3 GM（Frank Wen 作、CC BY 3.0）を1音ずつ抜き出したもの（同じ場所の piano-samples.js、C2〜C7）。範囲の外は近い録音を速く・遅く再生する。
   鍵を押した瞬間がいちばん大きく、あとは減っていくだけ。録音を繰り返して伸ばさない。短い音は、鍵を離したときのように少しだけ余韻を残して消す。 */
(() => {
  const BASE = document.currentScript ? new URL(".", document.currentScript.src).href : "art/";
  const LO = 36, HI = 96;              // 録音がある範囲（C2〜C7）
  const cache = {};                    // MIDI 番号 → AudioBuffer
  let loading = null;

  function loadScript() {
    if (window.PIANO_SAMPLES) return Promise.resolve(true);
    if (!loading) loading = new Promise(ok => {
      const s = document.createElement("script");
      s.src = BASE + "piano-samples.js";
      s.onload = () => ok(!!window.PIANO_SAMPLES);
      s.onerror = () => { loading = null; console.warn("ピアノの録音を読み込めませんでした"); ok(false); };
      document.head.append(s);
    });
    return loading;
  }
  // 範囲外の音は、いちばん近い録音を速く・遅く再生して出す
  const near = m => Math.max(LO, Math.min(HI, Math.round(m)));

  async function decode(ctx, m) {
    if (cache[m]) return cache[m];
    const url = window.PIANO_SAMPLES && window.PIANO_SAMPLES[m];
    if (!url) return null;
    const bin = atob(url.slice(url.indexOf(",") + 1)), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    cache[m] = await new Promise((ok, ng) => ctx.decodeAudioData(bytes.buffer, ok, ng));
    return cache[m];
  }

  async function prepare(ctx, midis) {
    if (!(await loadScript())) return false;
    try { await Promise.all([...new Set(midis.map(near))].map(m => decode(ctx, m))); return true; }
    catch (e) { console.warn("ピアノの録音を開けませんでした", e); return false; }
  }

  // 1音を鳴らす。dur は楽譜の音の長さ（秒）。鍵を離すのは dur のあと、余韻 REL 秒で消す
  const REL = 0.25;
  function note(ctx, midi, t, dur, { gain = 1.2, rate = 1, dest = null, pan = 0 } = {}) {
    const m = near(midi), buf = cache[m]; if (!buf) return null;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate * Math.pow(2, (midi - m) / 12);
    const off = t + Math.min(dur, buf.duration / src.playbackRate.value);
    g.gain.setValueAtTime(gain, t);
    g.gain.setValueAtTime(gain, Math.max(t + 0.01, off));
    g.gain.exponentialRampToValueAtTime(0.0001, off + REL);
    let out = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    src.connect(g); out.connect(dest || ctx.destination);
    src.start(t); src.stop(off + REL + 0.02);
    return src;
  }

  window.PianoVoice = { prepare, note };
})();
