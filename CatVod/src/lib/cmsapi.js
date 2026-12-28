// 苹果CMS 采集 API 引擎 (api.php/provide/vod) 自己实现
import { getJson, cleanText } from './http.js';
import { vod, pageResult } from '../util/native.js';

function toVod(v, prefix = '') {
    return vod(prefix + v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks || v.vod_state || '', {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || v.vod_blurb || ''),
        vod_play_from: v.vod_play_from || '',
        vod_play_url: v.vod_play_url || '',
    });
}

// 单个采集站
export function makeCmsApi(apiUrl, opts = {}) {
    const base = apiUrl.replace(/\?$/, '');
    const sep = base.includes('?') ? '&' : '?';
    async function call(params) {
        const qs = new URLSearchParams(params).toString();
        return getJson(`${base}${sep}${qs}`, { timeout: 15000 });
    }
    return {
        async home() {
            const d = await call({ ac: 'list' });
            const classes = (d?.class || []).map((c) => ({ type_id: String(c.type_id), type_name: c.type_name }));
            const d2 = await call({ ac: 'detail', pg: 1 });
            const list = (d2?.list || []).slice(0, 40).map((v) => toVod(v));
            return { class: classes.slice(0, 40), list };
        },
        async category(id, page = 1) {
            const d = await call({ ac: 'detail', t: id, pg: page });
            const list = (d?.list || []).map((v) => toVod(v));
            return pageResult(list, page, d?.pagecount || 1, list.length);
        },
        async detail(id) {
            const d = await call({ ac: 'detail', ids: String(id).replace(/^cms_/, '') });
            return { list: (d?.list || []).map((v) => toVod(v)) };
        },
        async search(wd, page = 1) {
            const d = await call({ ac: 'detail', wd, pg: page });
            const list = (d?.list || []).map((v) => toVod(v));
            return pageResult(list, page, d?.pagecount || 1, list.length);
        },
        async play(flag, id) {
            const url = String(id);
            const direct = /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url);
            return { parse: direct ? 0 : 1, url };
        },
    };
}

// 聚合采集: 多个采集站合并搜索, 详情按来源前缀路由
export function makeCmsAggregate(apiUrls) {
    const apis = apiUrls.map((u) => u.replace(/\/$/, ''));
    async function callApi(api, params) {
        const sep = api.includes('?') ? '&' : '?';
        return getJson(`${api}${sep}${new URLSearchParams(params).toString()}`, { timeout: 12000 });
    }
    return {
        async home() {
            // 用第一个可用站的分类 + 列表
            for (let i = 0; i < Math.min(apis.length, 6); i++) {
                const d = await callApi(apis[i], { ac: 'detail', pg: 1 });
                if (d?.list?.length) {
                    const dc = await callApi(apis[i], { ac: 'list' });
                    return {
                        class: (dc?.class || []).slice(0, 30).map((c) => ({
                            type_id: `${i}_${c.type_id}`,
                            type_name: c.type_name,
                        })),
                        list: d.list.slice(0, 40).map((v) => toVod(v, `${i}_`)),
                    };
                }
            }
            return { class: [], list: [] };
        },
        async category(id, page = 1) {
            const [i, t] = String(id).split('_');
            const d = await callApi(apis[Number(i) || 0], { ac: 'detail', t, pg: page });
            const list = (d?.list || []).map((v) => toVod(v, `${i}_`));
            return pageResult(list, page, d?.pagecount || 1, list.length);
        },
        async detail(id) {
            const m = String(id).match(/^(\d+)_(.+)$/);
            if (!m) return { list: [] };
            const d = await callApi(apis[Number(m[1])], { ac: 'detail', ids: m[2] });
            return { list: (d?.list || []).map((v) => toVod(v, `${m[1]}_`)) };
        },
        async search(wd, page = 1) {
            const results = await Promise.allSettled(
                apis.slice(0, 12).map(async (api, i) => {
                    const d = await callApi(api, { ac: 'detail', wd, pg: page });
                    return (d?.list || []).map((v) => toVod(v, `${i}_`));
                })
            );
            const seen = new Set();
            const list = [];
            for (const r of results) {
                if (r.status !== 'fulfilled') continue;
                for (const v of r.value) {
                    const k = v.vod_name + '|' + (v.vod_year || '');
                    if (!seen.has(k)) {
                        seen.add(k);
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
}
