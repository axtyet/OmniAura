// 短剧|好看: 百度好看视频短剧 shelf 接口 (自己实现)
// 限制: 公开接口仅 shelf 推荐流 (banner+feed) 与 preview 直链; 分类/搜索/选集接口需 App 参数, 未攻下.
// 因此 category/search 以 shelf 列表过滤, detail 仅给第1集 preview, 不凑假集数.
import { request, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'baiduduanju', name: '短剧|好看', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const API = 'https://sv.baidu.com/haokan/ui-feed/playletShelfFeed?osbranch=a0';
const UA_APP = 'Mozilla/5.0 (Linux; Android 13) Talos/1.8.7';
let cache = null;

function toVod(v) {
    return vod(v.playlet_id, v.playlet_title, v.playlet_poster || '', v.episodes_num_text || '', {
        vod_content: cleanText(v.description || ''),
    });
}

async function shelf() {
    if (cache) return cache;
    const r = await request(API, {
        method: 'POST',
        ua: UA_APP,
        headers: { 'Content-Type': 'application/json' },
        data: JSON.stringify({ from: 'feed' }),
        timeout: 15000,
    });
    let d = null;
    try { d = JSON.parse(r.text); } catch (e) {}
    const data = d?.data || {};
    const items = [...(data.playlet_banner || []), ...(data.playlet_feed_tags?.list || [])];
    const seen = new Set();
    cache = {
        tags: data.playlet_tags || [],
        items: items.filter((v) => v.playlet_id && !seen.has(v.playlet_id) && seen.add(v.playlet_id)),
    };
    return cache;
}

export const impl = {
    async home() {
        const { tags, items } = await shelf();
        return {
            class: tags.length
                ? tags.map((t) => ({ type_id: String(t.tag_id), type_name: t.name }))
                : [{ type_id: '1', type_name: '热播剧' }],
            list: items.map(toVod),
        };
    },
    async category(id, page = 1) {
        // tagsFeed 需 App 参数, 公开 shelf 无分类过滤; 返回推荐流
        const { items } = await shelf();
        const list = page === 1 ? items.map(toVod) : [];
        return pageResult(list, page, 1, list.length);
    },
    async search(wd, page = 1) {
        const { items } = await shelf();
        const list = items.filter((v) => (v.playlet_title || '').includes(wd)).map(toVod);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const { items } = await shelf();
        const v = items.find((x) => String(x.playlet_id) === String(id));
        if (!v) return { list: [] };
        const item = toVod(v);
        item.vod_play_from = '好看';
        item.vod_play_url = v.preview_url ? `第1集$${v.preview_url}` : '';
        return { list: [item] };
    },
    async play(flag, id) {
        const url = String(id);
        const direct = /\.mp4(\?|$)/i.test(url) || /\.m3u8(\?|$)/i.test(url);
        return { parse: direct ? 0 : 1, url };
    },
};
