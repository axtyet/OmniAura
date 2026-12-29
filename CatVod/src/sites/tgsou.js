// TG搜: tgsou 聚合搜索 API (GET /?keyword=&channelUsername=频道1,频道2,...)
// 返回 results: ["频道$$$链接$$标题$$日期##链接$$标题$$日期", ...]
import { getJson, extractPanLinks, cookieHint, playPan } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { fetchChannel, msgToVod } from '../lib/pantg.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'tgsou', name: 'TG搜|网盘', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

const API = 'https://tgsou.lmentor.dpdns.org';
const CHANNELS = [
    'tgsearchers7', 'Q66Share', 'alyp_TV', 'ucpanpan', 'ucquark', 'tianyirigeng', 'hao115', 'guaguale115',
    'ydypzyfx', 'NewQuark', 'dianyingshare', 'yunpanpan', 'kuakeyun', 'Quark_Movies', 'qixingzhenren',
    'alyp_4K_Movies', 'yunpanshare', 'shareAliyun', 'alyp_1', 'xx123pan', 'Aliyun_4K_Movies', 'yunpanx',
    'tianyifc', 'BaiduCloudDisk', 'gotopan', 'Lsp115', 'cloudtianyi', 'peccxinpd', 'zyfb123', 'wp123zy',
];
const cache = new Map();
let seq = 0;

export const impl = {
    async home() {
        const msgs = await fetchChannel('tgsearchers7');
        return {
            class: CHANNELS.slice(0, 20).map((c) => ({ type_id: c, type_name: c })),
            list: msgs.filter((m) => m.links.length).slice(0, 40).map((m) => msgToVod(m, 'tg:')),
        };
    },
    async category(id, page = 1) {
        const msgs = await fetchChannel(id);
        const list = msgs.filter((m) => m.links.length).map((m) => msgToVod(m, 'tg:'));
        return pageResult(list, page, 1, list.length);
    },
    async search(wd, page = 1) {
        const d = await getJson(
            `${API}/?keyword=${encodeURIComponent(wd)}&channelUsername=${encodeURIComponent(CHANNELS.join(','))}`,
            { timeout: 60000 }
        );
        const list = [];
        for (const row of d?.results || []) {
            const [channel, rest] = String(row).split('$$$');
            for (const part of (rest || '').split('##')) {
                const [url, title, date] = part.split('$$');
                if (!url || !/^https?:/.test(url)) continue;
                const links = extractPanLinks(url);
                if (!links.length) continue;
                const key = `tg${++seq}`;
                cache.set(key, { channel, title: title || wd, date: date || '', links });
                if (cache.size > 500) cache.delete(cache.keys().next().value);
                list.push(
                    vod(key, (title || wd).slice(0, 90), '', [channel, links[0].label, date].filter(Boolean).join(' · '))
                );
                if (list.length >= 100) break;
            }
            if (list.length >= 100) break;
        }
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const s = String(id);
        if (s.startsWith('tg:')) {
            // 频道消息: 重新抓频道页定位该消息
            const [channel, msgId] = s.slice(3).split('/');
            const msgs = await fetchChannel(channel);
            const msg = msgs.find((m) => m.msgId === msgId);
            if (!msg) return { list: [] };
            const hint = await cookieHint(msg.links);
            return {
                list: [
                    vod(id, msg.title, msg.pic, msg.date, {
                        vod_content: [msg.text.slice(0, 1200), hint].filter(Boolean).join('\n'),
                        ...await expandPanPlayFields(msg.links),
                    }),
                ],
            };
        }
        const it = cache.get(s);
        if (!it)
            return {
                list: [
                    vod(id, '结果已过期, 请重新搜索', '', '', {
                        vod_content: 'TG搜结果为实时搜索, 请重新搜索后打开。',
                        vod_play_from: '',
                        vod_play_url: '',
                    }),
                ],
            };
        const hint = await cookieHint(it.links);
        return {
            list: [
                vod(id, it.title.slice(0, 90), '', [it.channel, it.date].filter(Boolean).join(' · '), {
                    vod_content: hint,
                    ...await expandPanPlayFields(it.links),
                }),
            ],
        };
    },
    play: playPan,
};
