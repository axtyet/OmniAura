// 9580看球 (自己实现): 解析赛程页锚点, 详情页提取 m3u8 直播源
import { getText, cleanText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'kanqiu9580', name: '9580看球', type: 3, searchable: 1, filterable: 0, quickSearch: 1 };
const BASE = 'https://www.9580.cc';
const CLASSES = [['/', '全部比赛'], ['/zuqiu/', '足球'], ['/lanqiu/', '篮球'], ['/remen/', '热门'], ['/huifang/', '回放']];
function parseList(html) {
    const out = [], seen = new Set();
    const re = /<a[^>]+href="(\/(?:zuqiu|lanqiu)\/\d+\.html)"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(html))) {
        if (seen.has(m[1])) continue; seen.add(m[1]);
        const text = cleanText(m[2]);
        if (!text) continue;
        const img = (m[2].match(/<img[^>]+(?:src|data-src)="([^"]+)"/) || [])[1] || '';
        out.push(vod(m[1], text.slice(0, 60), img.startsWith('http') ? img : '', ''));
    }
    return out;
}
async function fetchList(path) { return parseList(await getText(BASE + path, { ua: UA_PC, timeout: 20000 })); }
export const impl = {
    async home() { return { class: CLASSES.map(([id, name]) => ({ type_id: id, type_name: name })), list: (await fetchList('/')).slice(0, 60) }; },
    async category(id, page = 1) {
        if (page > 1) return pageResult([], page, page, 30);
        return pageResult((await fetchList(id || '/')).slice(0, 80), page, 1, 30);
    },
    async search(wd, page = 1) {
        const list = (await fetchList('/')).filter((v) => v.vod_name.includes(wd));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const path = String(id).startsWith('/') ? String(id) : '/' + id;
        const html = await getText(BASE + path, { ua: UA_PC, timeout: 20000 });
        const title = cleanText((html.match(/<title>([^<]+)<\/title>/) || [])[1] || '9580比赛').replace(/\s*-\s*9580看球网.*$/, '');
        const urls = [...new Set((html.match(/https?:\/\/[^\s"'<>\\]+\.m3u8(?:\?[^\s"'<>\\]*)?/g) || []).map((u) => u.replace(/\\u0026/g, '&')))];
        const eps = urls.slice(0, 6).map((u, i) => `直播源${i + 1}$${u}`).join('#');
        return { list: [vod(path, title, '', urls.length ? urls.length + '条直播源' : '暂无直播源', {
            vod_content: urls.length ? '' : '该比赛暂未开播或无公开直播源, 点击打开比赛页。',
            vod_play_from: '9580直播',
            vod_play_url: eps || ('打开比赛页$' + BASE + path),
        })] };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /\.m3u8(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
