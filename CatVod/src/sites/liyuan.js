// 梨园|戏曲 (自己实现): 蜻蜓FM 评书/戏曲分类 SSR 专辑 + webapi.qtfm.cn 节目单/音频
// 分类为剧种关键词, 在评书分类专辑标题中过滤; 搜索同理
import { getText, getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'liyuan', name: '梨园|戏曲', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const CLASSES = ['评书戏曲', '京剧', '豫剧', '黄梅戏', '越剧', '秦腔'].map((n) => ({ type_id: n, type_name: n }));
function parseAlbums(html) {
    const out = [], seen = new Set();
    const re = /"urlScheme":"(?:qingtingfm:\/\/app\.qingting\.fm)?\/vchannels\/(\d+)(?:\/programs\/\d+)?"/g;
    let m;
    while ((m = re.exec(html))) {
        if (seen.has(m[1])) continue;
        const seg = html.slice(Math.max(0, m.index - 1200), m.index);
        const titles = [...seg.matchAll(/"title":"([^"]{1,80})"/g)];
        const title = titles.length ? titles[titles.length - 1][1] : '';
        if (!title) continue;
        seen.add(m[1]);
        const imgs = [...seg.matchAll(/"imgUrl":"([^"]+)"/g)];
        const img = imgs.length ? imgs[imgs.length - 1][1].replace(/\\\//g, '/') : '';
        const cnt = (seg.match(/"programCount":(\d+)/) || [])[1] || '';
        out.push(vod(m[1], title, img, cnt ? cnt + '集' : ''));
    }
    return out;
}
async function albums() {
    const [a, b] = await Promise.all([
        getText('https://m.qingting.fm/categories/3496', { timeout: 20000 }),
        getText('https://m.qingting.fm/', { timeout: 20000 }),
    ]);
    const seen = new Set();
    return [...parseAlbums(a), ...parseAlbums(b)].filter((v) => !seen.has(v.vod_id) && seen.add(v.vod_id));
}
export const impl = {
    async home() { return { class: CLASSES, list: (await albums()).slice(0, 40) }; },
    async category(id, page = 1) {
        if (page > 1) return pageResult([], page, page, 30);
        const all = await albums();
        const list = id === '评书戏曲' ? all : all.filter((v) => v.vod_name.includes(id));
        return pageResult(list.length ? list : all.slice(0, 20), page, 1, 30);
    },
    async search(wd, page = 1) {
        const list = (await albums()).filter((v) => v.vod_name.includes(wd));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const d = await getJson('https://webapi.qtfm.cn/api/mobile/channels/' + id, { timeout: 15000 });
        const ch = d?.channel || {};
        let eps = '';
        if (ch.v) {
            const p = await getJson('https://webapi.qtfm.cn/api/mobile/channels/' + id + '/programs?version=' + ch.v + '&page_index=1', { timeout: 15000 });
            eps = (p?.programs || []).map((x) => String(x.title).replace(/[$#]/g, ' ') + '$' + id + ':' + x.programId).join('#');
        }
        return { list: [vod(id, ch.title || ('戏曲专辑 ' + id), ch.cover || '', ch.program_count ? ch.program_count + '集' : '', {
            vod_content: cleanText(ch.description || ''), vod_play_from: '梨园',
            vod_play_url: eps || ('打开专辑页$https://m.qingting.fm/vchannels/' + id),
        })] };
    },
    async play(flag, id) {
        const s = String(id);
        const m = s.match(/^(\d+):(\d+)$/);
        if (m) {
            const d = await getJson('https://webapi.qtfm.cn/api/mobile/player/channels/' + m[1] + '/programs/' + m[2], { timeout: 15000 });
            let url = '';
            const walk = (o) => { if (url || !o || typeof o !== 'object') return; for (const v of Object.values(o)) { if (typeof v === 'string' && /\.(mp3|m4a|aac)(\?|$)/i.test(v)) { url = v; return; } walk(v); } };
            walk(d);
            if (url) return { parse: 0, url };
            return { parse: 1, url: 'https://m.qingting.fm/vchannels/' + m[1] + '/programs/' + m[2] };
        }
        return { parse: 1, url: s };
    },
};
