// 豆瓣跨站找资源: 并行搜索多站, 聚合 detail 线路, play 路由回原站 impl (含网盘解析)
import { ouge, duoduo, leijing } from '../sites/wanou-subs.js';
import * as filejin from '../sites/filejin.js';
import * as zhinan4k from '../sites/zhinan4k.js';
import * as yidong4k from '../sites/yidong4k.js';
import * as pan123ziyuan from '../sites/pan123ziyuan.js';
import * as pianku from '../sites/pianku.js';
import * as pansou from '../sites/pansou.js';
import * as tgsou from '../sites/tgsou.js';
import * as hdmoli from '../sites/hdmoli.js';
import * as cuptgr from '../sites/cuptgr.js';
import * as keke from '../sites/keke.js';
import * as dbku from '../sites/dbku.js';
import * as hanxiaoquan from '../sites/hanxiaoquan.js';
import * as quanwang from '../sites/quanwang.js';
import * as ikanbot from '../sites/ikanbot.js';
import * as tiantang from '../sites/tiantang.js';

// 优先级: 网盘4K -> 盘搜/TG搜 -> 秒播 -> 采集
const SITES = [ouge, duoduo, leijing, filejin, zhinan4k, yidong4k, pan123ziyuan, pianku, pansou, tgsou,
hdmoli, cuptgr, keke, dbku, hanxiaoquan, quanwang, ikanbot, tiantang];
const BY_KEY = new Map(SITES.map((s) => [s.meta.key, s]));
const SEARCH_TIMEOUT = 9000;
const DETAIL_TIMEOUT = 9000;
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map();

function withTimeout(p, ms) {
return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}
async function pool(items, limit, fn) {
const out = new Array(items.length);
let i = 0;
await Promise.all(Array.from({ length: Math.min(limit, items.length)}, async () => {
while (i < items.length) {
const idx = i++;
try { out[idx] = await fn(items[idx]);} catch { out[idx] = null;}
}
}));
return out;
}
export function normTitle(t) {
return String(t || '')
.replace(/[\s\-_:：·・.,，。!！?？'"“”‘’()（）\[\]\/\\|]/g, '')
.replace(/第[一二三四五六七八九十\d]+[季部]/g, '')
.replace(/(19|20)\d{2}年?/g, '')
.toLowerCase();
}
function score(want, got, year, remarks) {
const a = normTitle(want), b = normTitle(got);
if (!a ||!b) return 0;
let s = 0;
if (a === b) s = 100;
else if (b.startsWith(a) || a.startsWith(b)) s = 85;
else if (b.includes(a) || a.includes(b)) s = 70;
else {
// 字符重合率兜底
const setA = new Set(a), setB = new Set(b);
let hit = 0;
for (const c of setA) if (setB.has(c)) hit++;
s = Math.round((hit / Math.max(setA.size, setB.size)) * 60);
}
if (year && String(remarks || '').includes(String(year))) s += 5;
return s;
}

async function searchSite(site, title, year) {
const r = await withTimeout(Promise.resolve(site.impl.search(title, 1)), SEARCH_TIMEOUT);
const list = (r && r.list) || [];
return list
.map((v) => ({ site, vod: v, score: score(title, v.vod_name, year, v.vod_remarks)}))
.filter((x) => x.score >= 65)
.sort((x, y) => y.score - x.score)
.slice(0, 2);
}

function encEp(key, flag, epId) {
return ['xs', key, encodeURIComponent(flag), encodeURIComponent(epId)].join('@@');
}
export function isCrossEp(id) { return String(id).startsWith('xs@@');}
export async function crossPlay(id) {
const [, key, flag, epId] = String(id).split('@@');
const site = BY_KEY.get(key);
if (!site) return { parse: 0, url: '', msg: '来源站不存在'};
return site.impl.play(decodeURIComponent(flag || ''), decodeURIComponent(epId || ''));
}

// 返回 {from: '线1$$$线2', url: '集$xs@@..#集$xs@@..$$$...', found: 站数}
export async function crossDetail(title, year) {
const ck = title + '|' + (year || '');
const hit = cache.get(ck);
if (hit && Date.now() - hit.at < CACHE_TTL) return hit.data;

const searched = await pool(SITES, 16, (s) => searchSite(s, title, year));
const matches = searched.filter(Boolean).flat();
// 按站点优先级顺序 (SITES 顺序), 同站内按分数
matches.sort((a, b) => SITES.indexOf(a.site) - SITES.indexOf(b.site) || b.score - a.score);

const detailed = await pool(matches, 12, async (m) => {
const r = await withTimeout(Promise.resolve(m.site.impl.detail(m.vod.vod_id)), DETAIL_TIMEOUT);
const v = r && r.list && r.list[0];
if (!v ||!v.vod_play_url) return null;
const froms = String(v.vod_play_from || '播放').split('$$$');
const urls = String(v.vod_play_url).split('$$$');
const lines = [];
urls.forEach((u, i) => {
const flag = froms[i] || froms[0] || '播放';
const eps = u.split('#').filter(Boolean).map((e) => {
const p = e.indexOf('$');
const name = p >= 0? e.slice(0, p): '播放';
const epId = p >= 0? e.slice(p + 1): e;
return name + '$' + encEp(m.site.meta.key, flag, epId);
});
if (eps.length) lines.push({ name: `${m.site.meta.name}·${flag}`, eps: eps.join('#')});
});
return lines.length? { site: m.site, lines}: null;
});

const ok = detailed.filter(Boolean);
const allLines = ok.flatMap((x) => x.lines);
const data = {
from: allLines.map((l) => l.name).join('$$$'),
url: allLines.map((l) => l.eps).join('$$$'),
found: new Set(ok.map((x) => x.site.meta.key)).size,
siteNames: [...new Set(ok.map((x) => x.site.meta.name))],
};
cache.set(ck, { at: Date.now(), data});
return data;
}
