// 点播|直播 (自己实现): 解析 M3U 直播源转为点播列表
// 源地址优先读本地存储 livetovodUrl, 未配置时用 iptv-org 公开中国频道表
import { getText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
import { storeGet } from '../lib/store.js';
export const meta = { key: 'livetovod', name: '点播|直播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const DEFAULT_URL = 'https://iptv-org.github.io/iptv/countries/cn.m3u';
let cache = { at: 0, channels: [] };
function parseM3u(text) {
    const out = [];
    let info = null;
    for (const raw of String(text || '').split(/\r?\n/)) {
        const line = raw.trim();
        if (line.startsWith('#EXTINF')) {
            const name = line.slice(line.lastIndexOf(',') + 1).trim();
            const group = (line.match(/group-title="([^"]*)"/) || [])[1] || '直播';
            const logo = (line.match(/tvg-logo="([^"]*)"/) || [])[1] || '';
            info = { name, group, logo };
        } else if (line && !line.startsWith('#') && info) {
            out.push({ ...info, url: line });
            info = null;
        }
    }
    return out;
}
async function channels() {
    if (Date.now() - cache.at < 10 * 60 * 1000 && cache.channels.length) return cache.channels;
    const url = (await storeGet('livetovodUrl', '')) || DEFAULT_URL;
    const text = await getText(url, { ua: UA_PC, timeout: 30000 });
    cache = { at: Date.now(), channels: parseM3u(text) };
    return cache.channels;
}
const toVod = (c, i) => vod(String(i), c.name, c.logo, c.group);
export const impl = {
    async home() {
        const chs = await channels();
        const groups = [...new Set(chs.map((c) => c.group))];
        return {
            class: groups.map((g) => ({ type_id: g, type_name: g })),
            list: chs.slice(0, 60).map((c) => toVod(c, chs.indexOf(c))),
        };
    },
    async category(id, page = 1) {
        const chs = await channels();
        const idx = chs.map((c, i) => [c, i]).filter(([c]) => !id || c.group === id);
        const size = 60;
        const slice = idx.slice((page - 1) * size, page * size);
        return pageResult(slice.map(([c, i]) => toVod(c, i)), page, Math.ceil(idx.length / size) || 1, size);
    },
    async search(wd, page = 1) {
        const chs = await channels();
        const list = chs.map((c, i) => [c, i]).filter(([c]) => c.name.includes(wd)).map(([c, i]) => toVod(c, i));
        return pageResult(list, page, 1, 60);
    },
    async detail(id) {
        const chs = await channels();
        const c = chs[Number(id)];
        if (!c) return { list: [] };
        return { list: [vod(String(id), c.name, c.logo, c.group, {
            vod_play_from: '直播源',
            vod_play_url: '直播$' + c.url,
        })] };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /\.(m3u8|flv|mp4)(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
