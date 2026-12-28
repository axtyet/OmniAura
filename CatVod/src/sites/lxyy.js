// 洛雪聚合: tv.lxyy.club 站内聚合 API
// GET /api/proxy.php?action=home|search&wd=|detail&source=&id=
// 播放集为腾讯/爱奇艺等官方页链接, 交 App 解析 (parse:1), 优先走站内 json-player 路由。
import { getJson, cleanText } from '../lib/panhttp.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'lxyy', name: '🎬 洛雪聚合', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const BASE = 'https://tv.lxyy.club';
let homeCache = null;

function toVod(v) {
    return vod(`${v.source || 'qilin'}:${v.id}`, v.name, v.pic || '', v.remarks || '', {
        vod_year: v.year || '',
        vod_area: v.area || '',
        vod_actor: v.actor || '',
        vod_director: v.director || '',
        vod_content: cleanText(v.content || ''),
    });
}

async function homeData() {
    if (!homeCache) homeCache = await getJson(`${BASE}/api/proxy.php?action=home`, { timeout: 30000 });
    return homeCache || {};
}

export const impl = {
    async home() {
        const d = await homeData();
        const cats = d.categories || {};
        const classes = Object.keys(cats).map((k) => ({ type_id: k, type_name: k }));
        const list = Object.values(cats).flat().slice(0, 60).map(toVod);
        return { class: classes, list };
    },
    async category(id, page = 1) {
        const d = await homeData();
        const list = ((d.categories || {})[id] || []).map(toVod);
        return pageResult(list, page, 1, list.length);
    },
    async search(wd, page = 1) {
        const d = await getJson(
            `${BASE}/api/proxy.php?action=search&wd=${encodeURIComponent(wd)}&page=${page}`,
            { timeout: 40000 }
        );
        const seen = new Set();
        const list = [];
        for (const v of d?.results || []) {
            const item = toVod(v);
            if (!seen.has(item.vod_id)) {
                seen.add(item.vod_id);
                list.push(item);
            }
        }
        return pageResult(list.slice(0, 80), page, 1, list.length);
    },
    async detail(id) {
        const m = String(id).match(/^([^:]+):(.+)$/);
        if (!m) return { list: [] };
        const d = await getJson(
            `${BASE}/api/proxy.php?action=detail&source=${encodeURIComponent(m[1])}&id=${encodeURIComponent(m[2])}`,
            { timeout: 40000 }
        );
        const v = (d?.details || [])[0];
        if (!v) return { list: [] };
        const from = [];
        const urls = [];
        for (const line of v.episodes || []) {
            const eps = line.episodes || [];
            if (!eps.length) continue;
            from.push(line.group || v.source_name || '洛雪');
            urls.push(eps.map((e) => `${e.name}$${e.url}`).join('#'));
        }
        if (!from.length && v.play_url) {
            from.push(v.source_name || '洛雪');
            urls.push(v.play_url);
        }
        return {
            list: [
                {
                    ...toVod(v),
                    vod_id: String(id),
                    vod_play_from: from.join('$$$'),
                    vod_play_url: urls.join('$$$'),
                },
            ],
        };
    },
    async play(flag, id) {
        const url = String(id || '');
        if (/\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url)) return { parse: 0, url };
        // 站内播放器路由 (官方平台链接)
        return { parse: 1, url: `${BASE}/json-player.php?route=official_musbpyqz&url=${encodeURIComponent(url)}` };
    },
};
