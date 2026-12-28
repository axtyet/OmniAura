// 🎬 聚合短剧: 多个采集 API 的短剧分类聚合 (自己实现)
import { getJson, cleanText } from '../lib/panhttp.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'aggduanju', name: '🎬 聚合短剧', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const APIS = [
    'https://cj.lziapi.com/api.php/provide/vod',
    'https://bfzyapi.com/api.php/provide/vod/',
    'https://api.wujinapi.cc/api.php/provide/vod',
    'https://collect.wolongzyw.com/api.php/provide/vod',
    'https://cj.ffzyapi.com/api.php/provide/vod',
    'https://api.apibdzy.com/api.php/provide/vod',
];

async function call(i, params) {
    const api = APIS[i];
    const sep = api.includes('?') ? '&' : '?';
    return getJson(`${api}${sep}${new URLSearchParams(params).toString()}`, { timeout: 12000 });
}
function toVod(v, i) {
    return vod(`${i}_${v.vod_id}`, v.vod_name, v.vod_pic, v.vod_remarks || '', {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || v.vod_blurb || ''),
        vod_play_from: v.vod_play_from || '',
        vod_play_url: v.vod_play_url || '',
    });
}
// 找各 API 的短剧分类 id (缓存)
let typeCache = null;
async function shortTypes() {
    if (typeCache) return typeCache;
    const out = [];
    await Promise.allSettled(
        APIS.map(async (api, i) => {
            const d = await call(i, { ac: 'list', pg: 1 });
            // ac=list 返回 list 而非 class 时, 用 wd=短剧 搜索兜底
            const classes = d?.class || [];
            const hit = classes.find((c) => /短剧|微短/.test(c.type_name || ''));
            if (hit) out.push({ i, t: String(hit.type_id) });
        })
    );
    typeCache = out;
    return out;
}

export const impl = {
    async home() {
        const types = await shortTypes();
        let list = [];
        if (types.length) {
            const { i, t } = types[0];
            const d = await call(i, { ac: 'detail', t, pg: 1 });
            list = (d?.list || []).slice(0, 40).map((v) => toVod(v, i));
        }
        if (!list.length) {
            const s = await this.search('短剧', 1);
            list = s.list.slice(0, 40);
        }
        return {
            class: types.map(({ i, t }) => ({ type_id: `${i}_${t}`, type_name: `短剧${i + 1}` })),
            list,
        };
    },
    async category(id, page = 1) {
        const [i, t] = String(id).split('_');
        const d = await call(Number(i) || 0, { ac: 'detail', t, pg: page });
        const list = (d?.list || []).map((v) => toVod(v, Number(i) || 0));
        return pageResult(list, page, d?.pagecount || 1, list.length);
    },
    async detail(id) {
        const m = String(id).match(/^(\d+)_(.+)$/);
        if (!m) return { list: [] };
        const d = await call(Number(m[1]), { ac: 'detail', ids: m[2] });
        return { list: (d?.list || []).map((v) => toVod(v, Number(m[1]))) };
    },
    async search(wd, page = 1) {
        const results = await Promise.allSettled(
            APIS.map(async (api, i) => {
                const d = await call(i, { ac: 'detail', wd, pg: page });
                return (d?.list || [])
                    .filter((v) => /短剧|微短/.test(v.type_name || '') || String(wd).includes('短剧'))
                    .map((v) => toVod(v, i));
            })
        );
        const seen = new Set();
        const list = [];
        for (const r of results) {
            if (r.status !== 'fulfilled') continue;
            for (const v of r.value) {
                if (!seen.has(v.vod_name)) {
                    seen.add(v.vod_name);
                    list.push(v);
                }
            }
        }
        return pageResult(list.slice(0, 80), page, 1, list.length);
    },
    async play(flag, id) {
        const url = String(id);
        const direct = /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url);
        return { parse: direct ? 0 : 1, url };
    },
};
