// VTuber のアイコン画像の URL を YouTube API(channels.list。50件まとめて1 unit)で取り直し、取得に成功した日とともに data-icons.js に記録する(QUALITY-23D-4A)。
//   node refresh-channel-icons.js [--core data-core.js] [--channels streamer-channel-ids.json] [--icons data-icons.js]
//        [--period-days 14] [--max-units 14] [--api-base https://www.googleapis.com/youtube/v3] [--now ISO] [--dry-run]
//   node refresh-channel-icons.js --purge-only         … API を使わず、期限の過ぎたアイコンの削除だけを行う
//   node refresh-channel-icons.js --strip-core [--apply] … data-core.js に残る取得日不明の icon をすべて取り除く(移行時に1回だけ。既定は確認のみ)
// - API キーは環境変数 YOUTUBE_API_KEY から読み、表示しない。ログは件数だけ(VTuber名・チャンネルID・URL は出さない)。画像そのものは保存しない。
// - 対象: 記録の無い VTuber → 取得の古い順。取得から14日たったもの。失敗したもの・応答に無かったものは、取得日を進めず次の日にまた対象になる。
// - 取得から28日たったもの・取得日が読めないものは、取得の成否に関係なく data-icons.js から削除する(現在日時で補わない)。
// - data-core.js の icon は取得日が分からないため使わない(画面も data-icons.js だけを見る。common.js の streamerIconUrl)。
// - 使用量の「API N unit」は DISCOVER が実行ログから合計するため、1回の実行で1行だけに出す。
'use strict';
const fs = require('fs');
const vm = require('vm');
const FA = require('./fetch-age.js');

const HIDE_DAYS = FA.POLICY.hideDays;   // 28日。表示停止と削除の両方に使う
const ICON_URL = /^https:\/\/yt3\.(?:ggpht|googleusercontent)\.com\/[^\s"'<>\\?#]+$/;
const CHANNEL_ID = /^UC[\w-]{22}$/;
const ymd = (iso) => iso.slice(0, 10);

function evalJs(js, name) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(js + '\nthis.__V = ' + name + ';', ctx, { timeout: 5000 });
  return JSON.parse(JSON.stringify(ctx.__V));
}
/** VTuber名(登録順)。重複・空・0件は、データの破損とみなして止める。 */
function readNames(coreJs) {
  const list = evalJs(coreJs, 'STREAMERS');
  const names = Array.isArray(list) ? list.map((s) => s && s.name) : [];
  if (!names.length || names.some((n) => typeof n !== 'string' || !n) || new Set(names).size !== names.length) throw new Error('data-core.js の STREAMERS を読み込めません');
  return names;
}
/** VTuber名 → チャンネルID(形式の正しいものだけ)。 */
function readChannels(json) {
  const list = JSON.parse(json.replace(/^\uFEFF/, ''));
  if (!Array.isArray(list)) throw new Error('streamer-channel-ids.json の形式が不正です');
  return new Map(list.filter((x) => x && CHANNEL_ID.test(x.channelId)).map((x) => [x.streamer, x.channelId]));
}
function readIcons(js) {
  if (!js) return { version: 1, updatedAt: '', items: {} };
  const f = evalJs(js, 'CHANNEL_ICONS');
  if (!f || f.version !== 1 || !f.items || typeof f.items !== 'object' || Array.isArray(f.items)) throw new Error('data-icons.js の形式が不正です');
  return f;
}
function renderIcons(r, names) {
  const lines = names.filter((n) => Object.prototype.hasOwnProperty.call(r.items, n))
    .map((n) => '    ' + JSON.stringify(n) + ': { url: ' + JSON.stringify(r.items[n].url) + ', fetchedAt: ' + JSON.stringify(r.items[n].fetchedAt) + ' },');
  return [
    '/**',
    ' * VTuber のアイコン画像の URL(YouTube API 由来)と、取得に成功した日(UTC)。自動生成(refresh-channel-icons.js。手編集しないこと)。',
    ' * 約14日ごとに取り直し、取得から28日たったものは削除する。ここに無い VTuber は、名前の頭文字を表示する(common.js の streamerIconUrl)。',
    ' */',
    'const CHANNEL_ICONS = {',
    '  version: 1,',
    '  updatedAt: ' + JSON.stringify(r.updatedAt) + ',',
    '  items: {',
    ...lines,
    '  },',
    '};',
    '',
  ].join('\n');
}

/** 使ってよい記録か(URL の形が正しく、取得から28日未満)。 */
function isUsable(e, nowMs) {
  if (!e || typeof e.url !== 'string' || !ICON_URL.test(e.url)) return false;
  const a = FA.ageDays(e.fetchedAt, nowMs);
  return a !== null && a < HIDE_DAYS;
}
/** 期限切れ・取得日不明・登録から外れた VTuber の記録を除く。 */
function purge(items, names, nowMs) {
  const out = {}; let expired = 0, removed = 0;
  const known = new Set(names);
  for (const n of Object.keys(items)) {
    if (!known.has(n)) removed++;
    else if (!isUsable(items[n], nowMs)) expired++;
    else out[n] = { url: items[n].url, fetchedAt: items[n].fetchedAt };
  }
  return { items: out, expired, removed };
}
/** 取得する VTuber 名の順番: 記録なし → 取得の古い順。periodDays に達していないものは対象外。 */
function planNames(names, channels, items, nowMs, periodDays) {
  return names.filter((n) => channels.has(n))
    .map((n, i) => ({ n, i, t: items[n] ? FA.parseUtc(items[n].fetchedAt) : -Infinity }))
    .filter((x) => nowMs - x.t >= periodDays * FA.DAY)
    .sort((a, b) => (a.t === b.t ? a.i - b.i : a.t < b.t ? -1 : 1)).map((x) => x.n);
}
/** 応答の1件から画像の URL を選ぶ(大きい順)。使える形でなければ null。 */
function pickIconUrl(item) {
  const t = (item && item.snippet && item.snippet.thumbnails) || {};
  for (const k of ['high', 'medium', 'default']) if (t[k] && typeof t[k].url === 'string' && ICON_URL.test(t[k].url)) return t[k].url;
  return null;
}

/** 1束(50件まで)。通信の失敗と 5xx だけ再試行する。units は送った回数(予算 left を超えて送らない)。 */
async function fetchBatch(opts, key, ids, left) {
  const url = `${opts.apiBase}/channels?part=snippet&fields=items(id,snippet/thumbnails)&maxResults=50&id=${ids.join(',')}&key=${encodeURIComponent(key)}`;
  let units = 0;
  for (let attempt = 0; attempt <= opts.retries && units < left; attempt++) {
    if (attempt && opts.backoffMs) await new Promise((r) => setTimeout(r, opts.backoffMs * attempt));
    units++;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (res.status >= 500) continue;
      if (!res.ok) return { ok: false, units, stop: res.status === 401 || res.status === 403 || res.status === 429 };   // キー・利用枠の問題は、続けても失敗する
      const j = await res.json();
      return j && Array.isArray(j.items) ? { ok: true, units, items: j.items } : { ok: false, units };
    } catch (e) { /* 通信の失敗・読めない応答 */ }
  }
  return { ok: false, units };
}

async function run(opts) {
  const nowMs = FA.parseUtc(opts.now);
  if (nowMs === null) throw new Error('--now が不正です');
  if (!(opts.periodDays > 0 && opts.periodDays < HIDE_DAYS) || !(opts.maxUnits >= 0)) throw new Error('--period-days・--max-units が不正です');
  const names = readNames(fs.readFileSync(opts.core, 'utf8'));
  const channels = readChannels(fs.readFileSync(opts.channels, 'utf8'));
  const beforeText = fs.existsSync(opts.icons) ? fs.readFileSync(opts.icons, 'utf8') : null;
  const record = readIcons(beforeText);
  const p = purge(record.items, names, nowMs);
  const items = p.items;
  const plan = opts.purgeOnly ? [] : planNames(names, channels, items, nowMs, opts.periodDays);
  const s = { names: names.length, noChannel: names.filter((n) => !channels.has(n)).length, expired: p.expired, removed: p.removed, due: plan.length, units: 0, ok: 0, changed: 0, missing: 0, failed: 0, stopped: false, usable: 0 };
  const key = process.env.YOUTUBE_API_KEY || '';
  const noKey = plan.length > 0 && !opts.dryRun && !key;
  if (plan.length && !opts.dryRun && key) {
    for (let i = 0; i < plan.length; i += 50) {
      const batch = plan.slice(i, i + 50);
      if (s.stopped || s.units >= opts.maxUnits) { s.failed += batch.length; continue; }
      const r = await fetchBatch(opts, key, batch.map((n) => channels.get(n)), opts.maxUnits - s.units);
      s.units += r.units;
      if (!r.ok) { s.failed += batch.length; s.stopped = !!r.stop; continue; }
      const byId = new Map(r.items.map((it) => [it && it.id, it]));
      for (const n of batch) {
        const url = pickIconUrl(byId.get(channels.get(n)));
        if (!url) { s.missing++; continue; }        // 応答に無い・使えない URL。取得日は進めない(28日で消える)
        if (!items[n] || items[n].url !== url) s.changed++;
        items[n] = { url, fetchedAt: ymd(opts.now) };
        s.ok++;
      }
    }
  }
  s.usable = Object.keys(items).length;
  let wrote = false;
  if (!opts.dryRun && (s.ok || p.expired || p.removed)) {
    const text = renderIcons({ updatedAt: ymd(opts.now), items }, names);
    const back = readIcons(text);
    if (Object.keys(back.items).length !== s.usable || Object.keys(back.items).some((n) => !isUsable(back.items[n], nowMs))) throw new Error('書き出す内容を確認できません');
    const tmp = opts.icons + '.tmp'; fs.writeFileSync(tmp, text); fs.renameSync(tmp, opts.icons);
    wrote = true;
  }
  return { summary: s, wrote, noKey };
}

/** data-core.js の STREAMERS から icon だけを取り除く。ほかの登録項目・行数が変わるなら例外。 */
function stripCoreIcons(text) {
  const a = text.indexOf('const STREAMERS = ['), b = a < 0 ? -1 : text.indexOf('\n];', a);
  if (b < 0) throw new Error('data-core.js の STREAMERS を読み込めません');
  let count = 0;
  const body = text.slice(a, b).replace(/ icon: "(?:[^"\\]|\\.)*",/g, () => { count++; return ''; });
  const out = text.slice(0, a) + body + text.slice(b);
  const load = (t) => evalJs(t, 'STREAMERS');
  const before = load(text), after = load(out);
  const had = before.filter((s) => 'icon' in s).length;
  if (had !== count || after.some((s) => 'icon' in s) || JSON.stringify(before.map(({ icon, ...r }) => r)) !== JSON.stringify(after)) throw new Error('icon 以外が変わる、または取り除けない icon があるため書き換えません');
  return { text: out, count, streamers: after.length };
}

function parseArgs(argv) {
  const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  return {
    core: arg('--core', 'data-core.js'), channels: arg('--channels', 'streamer-channel-ids.json'), icons: arg('--icons', 'data-icons.js'),
    apiBase: String(arg('--api-base', 'https://www.googleapis.com/youtube/v3')).replace(/\/+$/, ''),
    periodDays: Number(arg('--period-days', '14')), maxUnits: Number(arg('--max-units', '14')),
    now: arg('--now', new Date().toISOString().replace(/\.\d+Z$/, 'Z')),
    dryRun: argv.includes('--dry-run'), purgeOnly: argv.includes('--purge-only'), stripCore: argv.includes('--strip-core'), apply: argv.includes('--apply'),
    retries: Number(arg('--retries', '2')), backoffMs: Number(arg('--backoff-ms', '1500')),
  };
}

module.exports = { HIDE_DAYS, readNames, readChannels, readIcons, renderIcons, isUsable, purge, planNames, pickIconUrl, stripCoreIcons, run, parseArgs };

if (require.main === module) {
  (async () => {
    const opts = parseArgs(process.argv.slice(2));
    const T = 'title=channel icons::';
    try {
      if (opts.stripCore) {
        const r = stripCoreIcons(fs.readFileSync(opts.core, 'utf8'));
        if (opts.apply && r.count) { const tmp = opts.core + '.tmp'; fs.writeFileSync(tmp, r.text); fs.renameSync(tmp, opts.core); }
        console.log(`data-core.js の取得日不明のアイコン: ${r.count}件 / VTuber ${r.streamers}名 | ${opts.apply ? '取り除きました' : '確認のみ(書き換えません)'}`);
        return;
      }
      const r = await run(opts), s = r.summary;
      console.log(`VTuberアイコン: ${s.names}名 | 対象(記録なし・${opts.periodDays}日以上) ${s.due} | API ${s.units} unit | 取得 ${s.ok}(変更 ${s.changed}) 応答なし ${s.missing} 失敗・未実施 ${s.failed} | 期限切れの削除 ${s.expired} 登録外の削除 ${s.removed} | 使えるアイコン ${s.usable} 頭文字で表示 ${s.names - s.usable} | ${r.wrote ? '記録を更新' : opts.dryRun ? '確認のみ' : '変更なし'}`);
      if (s.missing) console.log(`::warning ${T}応答に無い、または使えないアイコンが ${s.missing} 件あります(取得日は進めていません)。`);
      if (s.noChannel) console.log(`::warning ${T}チャンネルIDの登録がない VTuber が ${s.noChannel} 名います。`);
      if (r.noKey) { console.log(`::error ${T}YOUTUBE_API_KEY が設定されていないため取得していません。`); process.exitCode = 2; }
      else if (s.failed) { console.log(`::${s.stopped ? 'error' : 'warning'} ${T}取得できなかったアイコンが ${s.failed} 件あります(取得日は進めていません。次回に再試行します)。`); process.exitCode = 2; }
    } catch (e) {
      const key = process.env.YOUTUBE_API_KEY;
      let msg = String((e && e.message) || e);
      if (key) msg = msg.split(key).join('***');
      console.error(`::error ${T}${msg}(データは変更していません)`);
      process.exitCode = 1;
    }
  })();
}
