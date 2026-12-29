// 豆瓣影视推荐/榜单 (自己实现): movie.douban.com 公开 JSON 接口; detail 跨站聚合找资源
import { getJson, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
import { crossDetail, crossPlay, isCrossEp } from '../lib/crosssearch.js';

export const meta = { key: 'douban', name: '豆瓣|首页', type: 3, searchable: 1, filterable: 0, quickSearch: 1 };
const H = { headers: { Referer: 'https://movie.douban.com/' }, ua: UA_PC, timeout: 12000 };
// 分类: type|tag
const CLASSES = [
    ['movie|热门', '电影·热门'], ['movie|最新', '电影·最新'], ['movie|豆瓣高分', '电影·豆瓣高分'],
    ['movie|冷门佳片', '电影·冷门佳片'], ['tv|热门', '电视剧·热门'], ['tv|国产剧', '电视剧·国产剧'],
    ['tv|美剧', '电视剧·美剧'], ['tv|日剧', '电视剧·日剧'], ['tv|韩剧', '电视剧·韩剧'],
    ['tv|综艺', '综艺'], ['tv|日本动画', '动漫·日本动画'], ['movie|华语', '电影·华语'],
];
function encId(s) {
    return [s.id, encodeURIComponent(s.title || ''), encodeURIComponent(s.cover || s.img || ''), s.rate || '', s.year || ''].join('|');
}
function toVod(s) {
    return vod(encId(s), s.title, s.cover || s.img || '', [s.rate ? '评分 ' + s.rate : '', s.year || '', s.episodes_info || ''].filter(Boolean).join(' '));
}
async function subjects(type, tag, page) {
    const url = `https://movie.douban.com/j/search_subjects?type=${type}&tag=${encodeURIComponent(tag)}&sort=recommend&page_limit=30&page_start=${(page - 1) * 30}`;
    const d = await getJson(url, H);
    return (d?.subjects || []).map(toVod);
}
export const impl = {
    async home() {
        return { class: CLASSES.map(([id, name]) => ({ type_id: id, type_name: name })), list: await subjects('movie', '热门', 1) };
    },
    async category(id, page = 1) {
        const [type, tag] = String(id).split('|');
        const list = await subjects(type || 'movie', tag || '热门', page);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async search(wd, page = 1) {
        const d = await getJson(`https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(wd)}`, H);
        const list = (Array.isArray(d) ? d : []).map((s) => toVod({ ...s, cover: s.img, rate: s.episode ? s.episode + '集' : '' }));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const [sid, name, pic, rate, year] = String(id).split('|');
        const title = decodeURIComponent(name || '豆瓣条目');
        const url = `https://movie.douban.com/subject/${sid}/`;
        let cross = { from: '', url: '', found: 0, siteNames: [] };
        try { cross = await crossDetail(title, year); } catch { /* 聚合失败只显示豆瓣页 */ }
        const froms = [], urls = [];
        if (cross.from) { froms.push(cross.from); urls.push(cross.url); }
        froms.push('豆瓣条目页'); urls.push('打开豆瓣条目页$' + url);
        return { list: [vod(id, title, decodeURIComponent(pic || ''), rate ? '评分 ' + rate : '', {
            vod_year: year || '',
            vod_content: cross.found
                ? `已从 ${cross.found} 个站找到资源: ${cross.siteNames.join('、')}。选线路播放即可。`
                : '各站暂未搜到匹配资源, 可到对应站内搜索片名, 或打开豆瓣条目页查看可播放平台。',
            vod_play_from: froms.join('$$$'),
            vod_play_url: urls.join('$$$'),
        })] };
    },
    async play(flag, id) {
        if (isCrossEp(id)) return crossPlay(id);
        return { parse: 1, url: String(id) };
    },
};
