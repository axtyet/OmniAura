// 小云|听书 (自己实现): 央广云听 ytmsout.radio.cn 官方网关(签名为公开网页 api.js 的 MD5 规则)
// 电台直播 m3u8 直链; 搜索在国家台/热门台列表内过滤
import crypto from 'crypto';
import { getJson } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'yunting', name: '小云|听书', type: 30, searchable: 1, filterable: 1, quickSearch: 1 };
const KEY = 'f0fc4c668392f9f9a447e48584c214ee';
async function yt(path, params = {}) {
    const ts = String(Date.now());
    const parts = Object.keys(params).sort().map((k) => k + '=' + params[k]).concat(['timestamp=' + ts, 'key=' + KEY]);
    const sign = crypto.createHash('md5').update(parts.join('&')).digest('hex').toUpperCase();
    const qs = Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
    const d = await getJson('https://ytmsout.radio.cn' + path + qs, {
        timeout: 15000,
        headers: { timestamp: ts, sign, 'Content-Type': 'application/json', equipmentId: '0000', platformCode: 'WEB', Referer: 'https://www.radio.cn/' },
    });
    return d?.data || [];
}
function stationVod(s) {
    const url = s.mp3PlayUrlHigh || s.playUrlHigh || s.mp3PlayUrlLow || s.playUrlLow || '';
    return vod(s.contentId + '|' + encodeURIComponent(s.title || '') + '|' + encodeURIComponent(url), s.title || '', s.image || '', s.subtitle || '');
}
async function stations(categoryId) {
    const list = await yt('/web/appBroadcast/list', { categoryId, provinceCode: 0 });
    return (Array.isArray(list) ? list : []).map(stationVod).filter((v) => v.vod_name);
}
export const impl = {
    async home() {
        const cats = await yt('/web/appCategory/list/all');
        const cls = (Array.isArray(cats) ? cats : []).map((c) => ({ type_id: String(c.id), type_name: c.categoryName }));
        return { class: cls.length ? cls : [{ type_id: '7', type_name: '热门' }], list: await stations(7) };
    },
    async category(id, page = 1) {
        const list = page > 1 ? [] : await stations(id);
        return pageResult(list, page, 1, 30);
    },
    async search(wd, page = 1) {
        const [a, b] = await Promise.all([stations(0), stations(7)]);
        const seen = new Set();
        const list = [...a, ...b].filter((v) => (v.vod_name.includes(wd) || v.vod_remarks.includes(wd)) && !seen.has(v.vod_id) && seen.add(v.vod_id));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const [cid, encTitle, encUrl] = String(id).split('|');
        const title = encTitle ? decodeURIComponent(encTitle) : ('电台 ' + cid);
        const url = encUrl ? decodeURIComponent(encUrl) : '';
        return { list: [vod(id, title, '', '直播', { vod_play_from: '小云', vod_play_url: '直播$' + (url || 'https://www.radio.cn/') })] };
    },
    async play(flag, id) { return { parse: String(id).includes('.m3u8') ? 0 : 1, url: String(id) }; },
};
