// オフラインでも開けるように、アプリのファイルを取っておく。
// ページと部品（HTML・JS）は、つながっていれば毎回新しいものを取りに行き、つながらないときだけ取っておいたものを使う。
// 絵と文字と楽器の録音（-samples.js）は変わらないので、取っておいたものを先に使う（録音は大きく、電波が弱いと音が出るまで待たされるため）。版が変わったら古い取り置きを捨てる。
// 楽器の録音だけは別の箱（SOUND）に入れ、版が変わっても残す（更新のたびに取り直して、音が出るまで待たされていたため。録音を差し替えるときは SOUND の番号を上げる）
const VERSION = "b5527148ed84", FILES = ["./", "finger/art/board.jpg", "finger/art/book.png", "finger/art/cello-samples.js", "finger/art/corner.png", "finger/art/divider.png", "finger/art/lyre.png", "finger/art/medal.png", "finger/art/note.png", "finger/art/ring.png", "finger/art/speaker.png", "finger/art/stud.png", "finger/index.html", "form/index.html", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "index.html", "install/index.html", "manifest.webmanifest", "metro/art/metro-samples.js", "metro/art/orloj-dial.js", "metro/index.html", "road/art/castle-1920.jpg", "road/art/cello-samples.js", "road/art/cello-voice.js", "road/art/crest-1.png", "road/art/crest-2.png", "road/art/crest-3.png", "road/art/ui/bell.png", "road/art/ui/bow.png", "road/art/ui/cat-base.png", "road/art/ui/cat-book.png", "road/art/ui/cat-piece.png", "road/art/ui/cat-read.png", "road/art/ui/corner.png", "road/art/ui/divider.png", "road/art/ui/gate.png", "road/art/ui/hourglass.png", "road/art/ui/lantern.png", "road/art/ui/map-boss.png", "road/art/ui/map-clear.png", "road/art/ui/map-goal.png", "road/art/ui/map-here.png", "road/art/ui/map-todo.png", "road/art/ui/mk-boss.png", "road/art/ui/mk-clear.png", "road/art/ui/mk-now.png", "road/art/ui/mk-todo.png", "road/art/ui/pin-halo.png", "road/art/ui/pin-tri.png", "road/art/ui/pin.png", "road/art/ui/plaque.png", "road/art/ui/score.png", "road/art/ui/seal.png", "road/art/ui/stamp-bronze.png", "road/art/ui/stamp-gold.png", "road/art/ui/stamp-rest.png", "road/art/ui/stamp-silver.png", "road/index.html", "score/art/cello-samples.js", "score/art/cello-voice.js", "score/art/corner.png", "score/art/cover-1.jpg", "score/art/cover-10.jpg", "score/art/cover-11.jpg", "score/art/cover-12.jpg", "score/art/cover-13.jpg", "score/art/cover-14.jpg", "score/art/cover-15.jpg", "score/art/cover-16.jpg", "score/art/cover-17.jpg", "score/art/cover-18.jpg", "score/art/cover-19.jpg", "score/art/cover-2.jpg", "score/art/cover-20.jpg", "score/art/cover-3.jpg", "score/art/cover-4.jpg", "score/art/cover-5.jpg", "score/art/cover-6.jpg", "score/art/cover-7.jpg", "score/art/cover-8.jpg", "score/art/cover-9.jpg", "score/art/divider.png", "score/art/foil-1.png", "score/art/foil-10.png", "score/art/foil-11.png", "score/art/foil-12.png", "score/art/foil-13.png", "score/art/foil-14.png", "score/art/foil-15.png", "score/art/foil-16.png", "score/art/foil-17.png", "score/art/foil-18.png", "score/art/foil-19.png", "score/art/foil-2.png", "score/art/foil-20.png", "score/art/foil-21.png", "score/art/foil-22.png", "score/art/foil-23.png", "score/art/foil-24.png", "score/art/foil-25.png", "score/art/foil-26.png", "score/art/foil-27.png", "score/art/foil-28.png", "score/art/foil-3.png", "score/art/foil-4.png", "score/art/foil-5.png", "score/art/foil-6.png", "score/art/foil-7.png", "score/art/foil-8.png", "score/art/foil-9.png", "score/art/leather-1.jpg", "score/art/leather-2.jpg", "score/art/leather-3.jpg", "score/art/leather-4.jpg", "score/art/metro-samples.js", "score/art/metro-tick.js", "score/art/mine.dat", "score/art/piano-samples.js", "score/art/piano-voice.js", "score/art/plank.jpg", "score/art/shiori-1.png", "score/art/shiori-2.png", "score/art/shiori-3.png", "score/art/shiori-4.png", "score/art/string-voice.js", "score/art/viola-samples.js", "score/art/violin-samples.js", "score/art/vol-1.jpg", "score/art/vol-2.jpg", "score/art/vol-3.jpg", "score/art/vol-4.jpg", "score/art/vol-5.jpg", "score/art/vol-6.jpg", "score/art/vol-7.jpg", "score/art/vol-8.jpg", "score/index.html", "shim.js", "tuner/art/cello-samples.js", "tuner/art/cello-voice.js", "tuner/index.html"], NAME = "cello-" + VERSION, SOUND = "sound-1", isSound = u => /-samples\.js$/.test(u);
// 録音: 前の箱にあればそれを移し、無いものだけ取りに行く
async function keepSounds() {
  const box = await caches.open(SOUND);
  await Promise.all(FILES.filter(isSound).map(async f => { if (await box.match(f)) return; const old = await caches.match(f); if (old) return box.put(f, old); await box.add(f); }));
}
self.addEventListener("install", e => { e.waitUntil(keepSounds().then(() => caches.open(NAME)).then(c => c.addAll(FILES.filter(f => !isSound(f)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("cello-") && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
function put(req, res) { if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(isSound(new URL(req.url).pathname) ? SOUND : NAME).then(c => c.put(req, copy)); } return res; }
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const shared = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(url.hostname);
  if (url.origin !== location.origin && !shared) return;
  const fresh = url.origin === location.origin && !/-samples\.js$/.test(url.pathname) && (req.mode === "navigate" || /(\.html|\.js|\.webmanifest|\/)$/.test(url.pathname));
  if (fresh) {
    // ページを開く要求（navigate）には設定を足せないので、URL から作り直して最新を取りに行く
    e.respondWith(fetch(url.href, { cache: "no-store", credentials: "same-origin" }).then(res => put(req, res)).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match("./index.html"))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin }).then(hit => hit || fetch(req).then(res => put(req, res))));
});
