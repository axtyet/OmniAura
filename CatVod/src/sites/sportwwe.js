// WWE|体育 (自己实现): Watch Wrestling WordPress 公开接口, 回放嵌入页 parse:1
import { cleanText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'sportwwe', name: 'WWE|体育', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const BASE = 'https://watchwrestling.or.at';
const CLASSES = [['7', 'WWE'], ['8', 'WWE Raw'], ['9', 'WWE SmackDown'], ['11', 'WWE NXT'], ['12', 'WWE PPV'], ['16', 'AEW'], ['14', 'UFC']];
const H = { ua: UA_PC, timeout: 20000 };

// 该站响应为分块传输, 工程 axios 层会报 maxContentLength 错误, 改用 fetch
async function getJson(url, opts = {}) {
    for (let i = 0; i < 3; i++) {
        try {
            const r = await fetch(url, { headers: { 'User-Agent': UA_PC, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 20000) });
            if (r.ok) return await r.json();
        } catch (e) { /* retry */ }
    }
    return null;
}
function toVod(p) {
    const pic = p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '';
    return vod(p.id, cleanText(p.title?.rendered || ''), pic, String(p.date || '').slice(0, 10));
}
async function getJsonRetry(url) {
    let j = null;
    for (let i = 0; i < 3 && !j; i++) j = await getJson(url, H);
    return j;
}
async function fetchPosts(params) {
    const j = await getJsonRetry(`${BASE}/wp-json/wp/v2/posts?${params}&_embed=wp:featuredmedia`);
    return Array.isArray(j) ? j.map(toVod) : [];
}
export const impl = {
    async home() {
        return { class: CLASSES.map(([type_id, type_name]) => ({ type_id, type_name })), list: await fetchPosts('categories=7&per_page=30&page=1') };
    },
    async category(id, page = 1) {
        const list = await fetchPosts(`categories=${id || 7}&per_page=30&page=${page}`);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async search(wd, page = 1) {
        const list = await fetchPosts(`search=${encodeURIComponent(wd)}&per_page=30&page=${page}`);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async detail(id) {
        const p = await getJsonRetry(`${BASE}/wp-json/wp/v2/posts/${id}?_embed=wp:featuredmedia`);
        if (!p || !p.id) return { list: [] };
        const content = p.content?.rendered || '';
        const embeds = [...new Set([...content.matchAll(/<iframe[^>]+src="([^"]+)"/g)].map((m) => m[1]))];
        const eps = embeds.map((u, i) => `回放${i + 1}$${u}`).join('#');
        const v = toVod(p);
        return { list: [vod(v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks, {
            vod_play_from: 'WWE回放',
            vod_play_url: eps || ('打开页面$' + (p.link || BASE)),
        })] };
    },
    async play(flag, id) {
        return { parse: 1, url: String(id) };
    },
};
