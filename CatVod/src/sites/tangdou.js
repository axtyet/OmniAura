// 糖豆|舞蹈 (自己实现): 糖豆 api-h5.tangdou.com 首页 feed + 视频播放接口(mp4 直链)
// 搜索接口未公开, 在 feed 前几页标题中过滤
import { getJson } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'tangdou', name: '糖豆|舞蹈', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const H = { timeout: 15000, headers: { Referer: 'https://www.tangdou.com/videos/' } };
async function feed(page = 1) {
    const d = await getJson('https://api-h5.tangdou.com/mtangdou/home/feed?page=' + page, H);
    return (d?.data || []).map((x) => vod(x.vid, x.title || '', x.cover || '', [x.name || '', x.hits_total ? '播放 ' + x.hits_total : ''].filter(Boolean).join(' '))).filter((v) => v.vod_name);
}
export const impl = {
    async home() { return { class: [{ type_id: 'feed', type_name: '推荐舞蹈' }], list: await feed(1) }; },
    async category(id, page = 1) { const list = await feed(page); return pageResult(list, page, list.length ? page + 1 : page, 30); },
    async search(wd, page = 1) {
        const pages = await Promise.all([feed(1), feed(2), feed(3)]);
        const seen = new Set();
        const list = pages.flat().filter((v) => v.vod_name.includes(wd) && !seen.has(v.vod_id) && seen.add(v.vod_id));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const d = await getJson('https://api-h5.tangdou.com/mtangdou/video/play?vid=' + id, H);
        const x = d?.data || {};
        return { list: [vod(id, x.title || ('糖豆视频 ' + id), x.cover || '', x.name || '', {
            vod_play_from: '糖豆', vod_play_url: '播放$' + (x.play_url || id),
        })] };
    },
    async play(flag, id) {
        const s = String(id);
        if (s.startsWith('http')) return { parse: 0, url: s };
        const d = await getJson('https://api-h5.tangdou.com/mtangdou/video/play?vid=' + s, H);
        const url = d?.data?.play_url || '';
        return url ? { parse: 0, url } : { parse: 1, url: 'https://www.tangdou.com/videos/' };
    },
};
