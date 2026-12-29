// 盘搜: PanSou 聚合搜索 API (GET /api/search?kw=)
// 返回 data.merged_by_type: {网盘类型: [{url,password,note,datetime,source}]}
import { getJson, panTypeOf, cookieHint, playPan } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'pansou', name: '盘搜|网盘', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

const API = 'https://so.111651.xyz';
// 搜索结果缓存: detail 按序号取回 (id = 缓存键)
const cache = new Map();
let seq = 0;

async function doSearch(wd) {
    const d = await getJson(`${API}/api/search?kw=${encodeURIComponent(wd)}`, { timeout: 30000 });
    const merged = d?.data?.merged_by_type || {};
    const items = [];
    for (const [type, arr] of Object.entries(merged)) {
        for (const it of arr || []) {
            if (!it.url) continue;
            const def = panTypeOf(it.url);
            items.push({
                type: def.type === 'other' ? type : def.type,
                label: def.label,
                url: it.url,
                password: it.password || '',
                note: (it.note || wd).trim(),
                datetime: (it.datetime || '').slice(0, 10),
                source: it.source || '',
            });
        }
    }
    return items;
}

export const impl = {
    async home() {
        return {
            class: [{ type_id: 'search', type_name: '网盘搜索' }],
            list: [vod('tip', '在上方搜索框输入片名搜索网盘资源', '', '盘搜聚合')],
        };
    },
    async category(id, page = 1) {
        return pageResult([], page, 1, 0);
    },
    async search(wd, page = 1) {
        const items = await doSearch(wd);
        const list = items.slice(0, 80).map((it) => {
            const key = `ps${++seq}`;
            cache.set(key, it);
            if (cache.size > 500) cache.delete(cache.keys().next().value);
            return vod(key, it.note.slice(0, 90), '', [it.label, it.datetime].filter(Boolean).join(' · '));
        });
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const it = cache.get(String(id));
        if (!it)
            return {
                list: [
                    vod(id, '结果已过期, 请重新搜索', '', '', {
                        vod_content: '盘搜结果为实时搜索, 请回到搜索页重新搜索后打开。',
                        vod_play_from: '',
                        vod_play_url: '',
                    }),
                ],
            };
        const links = [{ type: it.type, label: it.label, url: it.url }];
        const hint = await cookieHint(links);
        return {
            list: [
                vod(id, it.note.slice(0, 90), '', it.label, {
                    vod_content: [
                        it.password ? `提取码: ${it.password}` : '',
                        it.source ? `来源: ${it.source}` : '',
                        hint,
                    ]
                        .filter(Boolean)
                        .join('\n'),
                    ...await expandPanPlayFields(links),
                }),
            ],
        };
    },
    play: playPan,
};
