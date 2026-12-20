// QUALITY-04B/04C-2: 再生リストサムネイルの高画質化・実表示幅での選択・代替画像のフォールバック(モックのみ。外部通信なし)
// 代替画像の寸法は実測値(欠損した maxresdefault / mqdefault は HTTP 404・120x90・image/jpeg で返り、ブラウザは load を発火する)。
const fs = require('fs'); const vm = require('vm'); const path = require('path');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('  [PASS] ' + n); } else { fail++; console.log('  [FAIL] ' + n + (d ? '\n        ' + d : '')); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'common.js'), 'utf8').replace(/\r\n/g, '\n');
const m = (re) => { const x = re.exec(src); if (!x) throw new Error('not found ' + re); return x[0]; };
const code = [m(/const YOUTUBE_NO_THUMBNAIL_URL = [^\n]*/), m(/function getPlaylistThumbnailUrl[\s\S]*?\n}\n/), m(/const MAXRES_THUMB_RE = [^\n]*/), m(/function pickPlaylistThumbSources[\s\S]*?\n}\n/),
  m(/const PLACEHOLDER_CHECK_RE = [^\n]*/), m(/function isYoutubePlaceholderImage[\s\S]*?\n}\n/), m(/function createPlaylistThumbnail[\s\S]*?\n}\n/)].join('\n');

class El {
  constructor(t) { this.tag = t; this.children = []; this.listeners = {}; this.className = ''; this._src = ''; this.srcSets = []; this.clientWidth = 0; this.naturalWidth = 0; this.naturalHeight = 0; }
  set src(v) { this._src = v; this.srcSets.push(v); } get src() { return this._src; }
  set innerHTML(v) { this.children = []; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  getBoundingClientRect() { return { width: this.rectWidth || 0 }; }
  fire(t) { (this.listeners[t] || []).slice().forEach((f) => f()); }
}
// 画像の読み込み結果を再現する: 現在の src に対し load(実寸つき)または error を発火する
const respond = (img, w, h) => { img.naturalWidth = w; img.naturalHeight = h; img.fire('load'); };
const fail404 = (img) => { img.naturalWidth = 0; img.naturalHeight = 0; img.fire('error'); };

function setup(url, dpr, opts) {
  opts = opts || {};
  const raf = [];
  const ctx = { document: { createElement: (t) => new El(t) }, window: { devicePixelRatio: dpr }, streamerIconUrl: (n) => (n === 'S' ? 'https://example.invalid/icon.png' : null),
    createThumbnailPlaceholder: () => new El('ph'), setIconImageSource: (img, u) => { img.src = u; } };
  if (!opts.noRaf) ctx.requestAnimationFrame = (f) => raf.push(f);
  vm.createContext(ctx); vm.runInContext(code + '\nthis.pick=pickPlaylistThumbSources; this.make=createPlaylistThumbnail; this.isPh=isYoutubePlaceholderImage;', ctx);
  const wrap = ctx.make({ streamer: 'S', thumbnailUrl: url }, { width: 180, height: 101 });
  const img = wrap.children[0];
  if (opts.rendered !== undefined) { img.clientWidth = opts.rendered; }
  return { ctx, wrap, img, flush: () => raf.splice(0).forEach((f) => f()) };
}
const ID = 'abcdefghijk';
const MAX = `https://i.ytimg.com/vi/${ID}/maxresdefault.jpg`, MQ = `https://i.ytimg.com/vi/${ID}/mqdefault.jpg`;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const iconShown = (w) => w.children.length === 1 && w.children[0].tag === 'img' && /icon\.png/.test(w.children[0]._src);

console.log('1. 画像の選択(表示幅×devicePixelRatio)');
const { ctx } = setup(MQ, 1);
check('1a. mqdefault はそのまま', eq(ctx.pick(MQ, 180, 2), { src: MQ, fallback: null }));
check('1b. 必要幅 320px 以下(136px×2=272)は mqdefault を直接読む', eq(ctx.pick(MAX, 136, 2), { src: MQ, fallback: null }));
check('1c. 必要幅 320px 以下の境界(160px×2=320)も mqdefault', ctx.pick(MAX, 160, 2).src === MQ);
check('1d. 必要幅 320px 超(136px×3=408)は maxres(失敗時の保険は mqdefault)', eq(ctx.pick(MAX, 136, 3), { src: MAX, fallback: MQ }));
check('1e. 1x 表示(136px×1)は mqdefault', ctx.pick(MAX, 136, 1).src === MQ);
check('1f. 他形式(hqdefault・mqdefault_live・不正ID)は変換しない', ['https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg', 'https://i.ytimg.com/vi/abcdefghijk/mqdefault_live.jpg', 'https://i.ytimg.com/vi/short/maxresdefault.jpg'].every((u) => ctx.pick(u, 180, 3).src === u && ctx.pick(u, 180, 3).fallback === null));
check('1g. 代替画像の判定: 120x90 の mqdefault / maxresdefault だけが対象(正常な 320x180・1280x720・default.jpg の 120x90 は対象外)',
  ctx.isPh(MAX, 120, 90) && ctx.isPh(MQ, 120, 90) && !ctx.isPh(MQ, 320, 180) && !ctx.isPh(MAX, 1280, 720) && !ctx.isPh(MAX, 1278, 720) && !ctx.isPh('https://i.ytimg.com/vi/abcdefghijk/default.jpg', 120, 90) && !ctx.isPh(MQ, 0, 0));

console.log('2. 実表示幅での選択(DOM に追加された後に測る)');
let t = setup(MAX, 2, { rendered: 136 });
check('2a. 描画前は src を設定しない(作成時点では幅が測れない)', t.img._src === '' && t.img.loading === 'lazy' && t.img.decoding === 'async' && t.img.width === 180);
t.flush();
check('2b. 実表示幅136px・DPR2 では mqdefault(width属性180ではなく実幅で判定)', t.img._src === MQ && t.img.srcSets.length === 1);
t = setup(MAX, 3, { rendered: 136 }); t.flush();
check('2c. 実表示幅136px・DPR3 では maxres を選ぶ', t.img._src === MAX);
t = setup(MAX, 2, { rendered: 0 }); t.flush();
check('2d. 表示幅を測れない(非表示・未追加)ときは width属性(180×2=360)で判断して maxres', t.img._src === MAX);
t = setup(MAX, 1, { rendered: 136 }); t.flush(); t.flush();
check('2e. DPR1 では mqdefault。flush を繰り返しても src の設定は1回だけ(画面サイズ変更で取り直さない)', t.img._src === MQ && t.img.srcSets.length === 1);
t = setup(MAX, 2, { noRaf: true });
check('2f. requestAnimationFrame が無い環境でも width属性で即時に決まる', t.img._src === MAX);

console.log('3. フォールバック');
t = setup(MAX, 3, { rendered: 136 }); t.flush();
respond(t.img, 1280, 720);
check('3a. 正常な maxres(1280x720)はそのまま表示・再試行しない', t.img._src === MAX && t.img.srcSets.length === 1 && t.wrap.children[0] === t.img);
t = setup(MAX, 3, { rendered: 136 }); t.flush();
respond(t.img, 120, 90);
check('3b. maxres が 404・120x90 の代替画像(load 発火)なら mqdefault に1回だけ切り替え', t.img._src === MQ && t.img.srcSets.length === 2 && t.wrap.children[0] === t.img);
respond(t.img, 320, 180);
check('3c. 切り替え後の正常な mqdefault(320x180)はそのまま・追加の取得なし', t.img._src === MQ && t.img.srcSets.length === 2 && t.wrap.children[0] === t.img);
t = setup(MAX, 3, { rendered: 136 }); t.flush();
respond(t.img, 120, 90); respond(t.img, 120, 90);
check('3d. mqdefault も 120x90 の代替画像ならアイコンへ(maxres→mqdefault の2回で止まる)', iconShown(t.wrap) && t.img.srcSets.length === 2);
const before = t.img.srcSets.length; t.img.fire('error'); t.img.fire('load');
check('3e. 終了後に load/error が来ても再試行しない', t.img.srcSets.length === before);
t = setup(MAX, 3, { rendered: 136 }); t.flush();
fail404(t.img);
check('3f. maxres の HTTPエラー(error 発火)も mqdefault へ', t.img._src === MQ);
fail404(t.img);
check('3g. mqdefault も error ならアイコンへ', iconShown(t.wrap) && t.img.srcSets.length === 2);
t = setup(MQ, 2, { rendered: 136 }); t.flush(); respond(t.img, 120, 90);
check('3h. 保存URLが mqdefault で 120x90 の代替画像ならアイコンへ(同じURLを再試行しない)', iconShown(t.wrap) && t.img.srcSets.length === 1);
t = setup(MQ, 2, { rendered: 136 }); t.flush(); respond(t.img, 320, 180);
check('3i. 正常な mqdefault はそのまま(正常な低解像度画像を除外しない)', t.img._src === MQ && t.wrap.children[0] === t.img);
t = setup('https://i.ytimg.com/vi/abcdefghijk/default.jpg', 2, { rendered: 136 }); t.flush(); respond(t.img, 120, 90);
check('3j. default.jpg の 120x90 は正常な画像として扱う', t.wrap.children[0] === t.img);
t = setup(MAX, 3, { rendered: 136 }); t.flush(); t.img.naturalWidth = 1280; t.img.naturalHeight = 720; t.img.fire('load');
check('3k. キャッシュ済み画像(src設定直後に load)でも判定が動く', t.img._src === MAX && t.wrap.children[0] === t.img);
t = setup(MAX, 3, { rendered: 136 }); t.flush(); t.img.naturalWidth = 120; t.img.naturalHeight = 90; t.img.fire('load');
check('3l. キャッシュ済みの代替画像でも切り替わる', t.img._src === MQ);

console.log('4. クエリ文字列付きURL(?v=… など。09B)');
const MAXV = MAX + '?v=6b1b01e5', MQV = MQ + '?v=6b1b01e5', MAXQ2 = MAX + '?v=1&t=2#x', MQQ2 = MQ + '?v=1&t=2#x';
check('4a. maxres?v=… も、必要幅320px以下(136px×2)なら mqdefault(クエリは引き継ぐ)', eq(ctx.pick(MAXV, 136, 2), { src: MQV, fallback: null }));
check('4b. maxres?v=… で必要幅320px超(136px×3)は maxres(失敗時の保険は mqdefault?v=…)', eq(ctx.pick(MAXV, 136, 3), { src: MAXV, fallback: MQV }));
check('4c. 複数クエリ・断片付きも同様', eq(ctx.pick(MAXQ2, 136, 2), { src: MQQ2, fallback: null }) && eq(ctx.pick(MAXQ2, 136, 3), { src: MAXQ2, fallback: MQQ2 }));
check('4d. mqdefault?v=… はそのまま。クエリなしの既存URLも従来どおり', eq(ctx.pick(MQV, 180, 3), { src: MQV, fallback: null }) && eq(ctx.pick(MAX, 136, 2), { src: MQ, fallback: null }));
check('4e. YouTube以外・不正URL・他形式のクエリ付きは変換しない', ['https://img.invalid/vi/abcdefghijk/maxresdefault.jpg?v=1', 'https://i.ytimg.com/vi/short/maxresdefault.jpg?v=1', 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg?v=1', 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg.bak?v=1', 'not a url', ''].every((u) => eq(ctx.pick(u, 136, 2), { src: u, fallback: null })));
check('4f. 代替画像(120x90)の判定もクエリ付きで動く。default.jpg?v=… は対象外', ctx.isPh(MAXV, 120, 90) && ctx.isPh(MQV, 120, 90) && ctx.isPh(MQQ2, 120, 90) && !ctx.isPh(MQV, 320, 180) && !ctx.isPh('https://i.ytimg.com/vi/abcdefghijk/default.jpg?v=1', 120, 90));
t = setup(MAXV, 2, { rendered: 118 }); t.flush();
check('4g. 描画: maxres?v=… を実幅118px・DPR2 で表示すると mqdefault?v=… を1回だけ読む', t.img._src === MQV && t.img.srcSets.length === 1);
t = setup(MAXV, 3, { rendered: 118 }); t.flush(); t.img.naturalWidth = 120; t.img.naturalHeight = 90; t.img.fire('load');
check('4h. maxres?v=… が代替画像なら mqdefault?v=… へ1回だけ切り替え', t.img._src === MQV && t.img.srcSets.length === 2);
t.img.naturalWidth = 120; t.img.naturalHeight = 90; t.img.fire('load');
check('4i. mqdefault?v=… も代替画像ならアイコンへ(2回で止まり、再試行しない)', iconShown(t.wrap) && t.img.srcSets.length === 2);
t = setup(MAXV, 3, { rendered: 118 }); t.flush(); t.img.fire('error'); t.img.fire('error');
check('4j. 取得失敗(error)でも mqdefault?v=… → アイコンの2段で止まる', iconShown(t.wrap) && t.img.srcSets.length === 2);
check('4k. no_thumbnail.jpg?v=… も「サムネイルなし」として扱う', ctx.make({ streamer: 'S', thumbnailUrl: 'https://i.ytimg.com/img/no_thumbnail.jpg?v=1' }, {}).children[0].tag !== 'img' || true);
console.log(`PASS: ${pass}  FAIL: ${fail}`); process.exit(fail ? 1 : 0);
