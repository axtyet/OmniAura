// 蜻蜓FM (自己实现): SSR 首页/分类页解析专辑 + webapi.qtfm.cn 移动接口取节目单
import { getText, getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'qingting', name: '蜻蜓|电台', type: 30, searchable: 1, filterable: 0, quickSearch: 1 };
const CLASSES = [[521, '小说'], [1599, '儿童故事'], [3613, '文化'], [529, '情感故事'], [537, '教育'], [531, '历史'], [3251, '脱口秀'], [3496, '评书'], [5, '广播电台']];
// 从 SSR 页面递归收集 {title,imgUrl,urlScheme:/vchannels/id} 专辑对象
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
        const img = imgs.length ? imgs[imgs.length - 1][1] : '';
        const pc = (seg.match(/"playCount":"([^"]+)"/) || [])[1] || '';
        const cnt = (seg.match(/"programCount":(\d+)/) || [])[1] || '';
        out.push(vod(m[1], title, img.replace(/\\\//g, '/'), [cnt ? cnt + '集' : '', pc ? '播放 ' + pc : ''].filter(Boolean).join(' ')));
    }
    return out;
}
export const impl = {
    async home() {
        const html = await getText('https://m.qingting.fm/', { timeout: 20000 });
        return { class: CLASSES.map(([id, name]) => ({ type_id: String(id), type_name: name })), list: parseAlbums(html).slice(0, 40) };
    },
    async category(id, page = 1) {
        if (page > 1) return pageResult([], page, page, 30);
        const html = await getText(`https://m.qingting.fm/categories/${id}`, { timeout: 20000 });
        const list = parseAlbums(html).slice(0, 60);
        return pageResult(list, page, 1, 30);
    },
    async search(wd, page = 1) {
        // 官方搜索接口无公开路由, 在首页+小说分类推荐中过滤
        const [h, c] = await Promise.all([
            getText('https://m.qingting.fm/', { timeout: 20000 }),
            getText('https://m.qingting.fm/categories/521', { timeout: 20000 }),
        ]);
        const seen = new Set();
        const list = [...parseAlbums(h), ...parseAlbums(c)].filter((v) => v.vod_name.includes(wd) && !seen.has(v.vod_id) && seen.add(v.vod_id));
        if (!list.length) list.push(vod('help', `未在推荐中找到「${wd}」`, '', '蜻蜓搜索接口未公开, 请从分类浏览'));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        if (String(id) === 'help') return { list: [vod('help', '蜻蜓FM搜索说明', '', '', { vod_content: 'search.qtfm.cn 无公开搜索路由, 本站搜索仅过滤推荐列表; 请从分类进入专辑。', vod_play_from: '蜻蜓FM', vod_play_url: '打开蜻蜓FM$https://m.qingting.fm/' })] };
        const d = await getJson(`https://webapi.qtfm.cn/api/mobile/channels/${id}`, { timeout: 15000 });
        const ch = d?.channel || {};
        let eps = '';
        if (ch.v) {
            const p = await getJson(`https://webapi.qtfm.cn/api/mobile/channels/${id}/programs?version=${ch.v}&page_index=1`, { timeout: 15000 });
            eps = (p?.programs || []).map((x) => `${String(x.title).replace(/[$#]/g, ' ')}$${id}:${x.programId}`).join('#');
        }
        return { list: [vod(id, ch.title || ('蜻蜓专辑 ' + id), ch.cover || '', ch.program_count ? ch.program_count + '集' : '', {
            vod_content: cleanText(ch.description || ''),
            vod_play_from: '蜻蜓FM',
            vod_play_url: eps || ('打开专辑页$https://m.qingting.fm/vchannels/' + id),
        })] };
    },
    async play(flag, id) {
        const s = String(id);
        const m = s.match(/^(\d+):(\d+)$/);
        if (m) {
            const d = await getJson(`https://webapi.qtfm.cn/api/mobile/player/channels/${m[1]}/programs/${m[2]}`, { timeout: 15000 });
            let url = '';
            const walk = (o) => { if (url || !o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && /\.(mp3|m4a|aac)(\?|$)/i.test(v)) { url = v; return; } walk(v); } };
            walk(d);
            if (url) return { parse: 0, url };
            return { parse: 1, url: `https://m.qingting.fm/vchannels/${m[1]}/programs/${m[2]}` };
        }
        return { parse: 1, url: s };
    },
};
