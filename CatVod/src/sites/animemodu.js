// 魔都|动漫: 魔都资源采集 API (苹果CMS provide/vod), 只取动漫分类 (自己实现)
import { getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'animemodu', name: '魔都|动漫', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const API = 'https://caiji.moduapi.cc/api.php/provide/vod';
// 1国产 2日韩 3欧美 4港台 5动漫电影 (6里番不收)
const CLASSES = [
    { type_id: '1', type_name: '国产动漫' },
    { type_id: '2', type_name: '日韩动漫' },
    { type_id: '3', type_name: '欧美动漫' },
    { type_id: '4', type_name: '港台动漫' },
    { type_id: '5', type_name: '动漫电影' },
];
const ANIME_TYPES = new Set(CLASSES.map((c) => c.type_id));

async function call(params) {
    const url = `${API}?${new URLSearchParams(params).toString()}`;
    const d = await getJson(url, { timeout: 15000 });
    if (d?.list) return d;
    // 部分环境 axios 对该 host abort, 回退 global fetch
    try {
        const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
        return await r.json();
    } catch (e) {
        return d;
    }
}
function toVod(v) {
    return vod(v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks || '', {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || v.vod_blurb || ''),
        vod_play_from: v.vod_play_from || '',
        vod_play_url: v.vod_play_url || '',
    });
}

export const impl = {
    async home() {
        const d = await call({ ac: 'detail', t: 2, pg: 1 });
        return { class: CLASSES, list: (d?.list || []).slice(0, 40).map(toVod) };
    },
    async category(id, page = 1) {
        const d = await call({ ac: 'detail', t: id, pg: page });
        const list = (d?.list || []).map(toVod);
        return pageResult(list, page, d?.pagecount || 1, list.length);
    },
    async detail(id) {
        const d = await call({ ac: 'detail', ids: id });
        return { list: (d?.list || []).map(toVod) };
    },
    async search(wd, page = 1) {
        const d = await call({ ac: 'detail', wd, pg: page });
        const list = (d?.list || []).filter((v) => ANIME_TYPES.has(String(v.type_id))).map(toVod);
        return pageResult(list, page, d?.pagecount || 1, list.length);
    },
    async play(flag, id) {
        const url = String(id);
        const direct = /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url);
        return { parse: direct ? 0 : 1, url };
    },
};
