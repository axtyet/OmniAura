import { cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'hanxiaoquan', name: '韩剧|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://hanxiaoquan.hanju.workers.dev';
const CLASSES = [
    { type_id: '0', type_name: '韩剧' },
    { type_id: '1', type_name: '韩影' },
    { type_id: '2', type_name: '日韩综' },
    { type_id: '3', type_name: '日韩漫' },
];

async function api(path, body) {
    try {
        const r = await fetch(HOST + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Referer: HOST + '/', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0 Safari/537.36' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(20000),
        });
        return await r.json();
    } catch (e) { return null; }
}
function toVod(v) {
    const eps = Array.isArray(v.vod_play_url) ? v.vod_play_url : [];
    return vod(v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks || (eps.length ? `更新至${eps.length}集` : ''), {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || ''),
        vod_play_from: eps.length ? '韩小圈' : '',
        vod_play_url: eps.map((e) => `${e.t || e.name || '正片'}$${e.u || e.url}`).join('#'),
    });
}

export const impl = {
    async home() {
        const d = await api('/api/list', { c_id: '0', page: '1' });
        return { class: CLASSES, list: (d?.data || []).map(toVod) };
    },
    async category(id, page = 1) {
        const d = await api('/api/list', { c_id: String(id), page: String(page) });
        const list = (d?.data || []).map(toVod);
        return pageResult(list, page, page + (list.length ? 1 : 0), list.length);
    },
    async search(wd, page = 1) {
        const d = await api('/api/search', { keyword: wd, page: String(page) });
        const list = (d?.data || []).map(toVod);
        return pageResult(list, page, page + (list.length ? 1 : 0), list.length);
    },
    async detail(id) {
        const d = await api('/api/detail', { b_id: String(id) });
        if (!d?.data) return { list: [] };
        return { list: [toVod(d.data)] };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /\.m3u8(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
