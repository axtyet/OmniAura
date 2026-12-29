// 豆瓣影视推荐/榜单 (自己实现): movie.douban.com 公开 JSON 接口, 无直链, play 跳豆瓣条目页
import { getJson, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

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
        const url = `https://movie.douban.com/subject/${sid}/`;
        return { list: [vod(id, decodeURIComponent(name || '豆瓣条目'), decodeURIComponent(pic || ''), rate ? '评分 ' + rate : '', {
            vod_year: year || '',
            vod_content: '豆瓣仅提供影视信息与榜单, 无播放直链。点击播放将打开豆瓣条目页查看详情/可播放平台。',
            vod_play_from: '豆瓣条目页',
            vod_play_url: '打开豆瓣条目页$' + url,
        })] };
    },
    async play(flag, id) { return { parse: 1, url: String(id) }; },
};
