// TG频道: t.me/s/<channel> 网页版抓消息里的网盘链接
import { cookieHint, playPan } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { fetchChannel, msgToVod } from '../lib/pantg.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'tgchannel', name: 'TG|频道', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

const CHANNELS = [
    'Q66Share', 'alyp_TV', 'ucpanpan', 'ucquark', 'tianyirigeng', 'hao115', 'guaguale115', 'ydypzyfx',
    'tgsearchers6', 'NewQuark', 'dianyingshare', 'XiangxiuNB', 'yunpanpan', 'kuakeyun', 'Quark_Movies',
    'qixingzhenren', 'longzbija', 'alyp_4K_Movies', 'yunpanshare', 'shareAliyun', 'alyp_1', 'xx123pan',
];
// 详情缓存: channel/msgId -> msg (频道页翻走后仍可打开)
const cache = new Map();
function remember(msgs) {
    for (const m of msgs) cache.set(`${m.channel}/${m.msgId}`, m);
    if (cache.size > 800) for (const k of [...cache.keys()].slice(0, 200)) cache.delete(k);
}

export const impl = {
    async home() {
        const msgs = await fetchChannel(CHANNELS[0]);
        remember(msgs);
        return {
            class: CHANNELS.map((c) => ({ type_id: c, type_name: c })),
            list: msgs.filter((m) => m.links.length).slice(0, 40).map((m) => msgToVod(m)),
        };
    },
    async category(id, page = 1) {
        const msgs = await fetchChannel(id);
        remember(msgs);
        const list = msgs.filter((m) => m.links.length).map((m) => msgToVod(m));
        return pageResult(list, page, 1, list.length);
    },
    async search(wd, page = 1) {
        // TG 网页版频道内搜索 ?q=, 并行查前 8 个频道
        const results = await Promise.allSettled(
            CHANNELS.slice(0, 8).map(async (c) => {
                const msgs = await fetchChannel(c, wd);
                remember(msgs);
                return msgs.filter((m) => m.links.length).map((m) => msgToVod(m));
            })
        );
        const seen = new Set();
        const list = [];
        for (const r of results) {
            if (r.status !== 'fulfilled') continue;
            for (const v of r.value)
                if (!seen.has(v.vod_id)) {
                    seen.add(v.vod_id);
                    list.push(v);
                }
        }
        return pageResult(list.slice(0, 100), page, 1, list.length);
    },
    async detail(id) {
        let msg = cache.get(String(id));
        if (!msg) {
            const [channel, msgId] = String(id).split('/');
            const msgs = await fetchChannel(channel);
            remember(msgs);
            msg = msgs.find((m) => m.msgId === msgId);
        }
        if (!msg) return { list: [] };
        const hint = await cookieHint(msg.links);
        return {
            list: [
                vod(id, msg.title, msg.pic, [msg.channel, msg.date].filter(Boolean).join(' · '), {
                    vod_content: [msg.text.slice(0, 1200), hint].filter(Boolean).join('\n'),
                    ...await expandPanPlayFields(msg.links),
                }),
            ],
        };
    },
    play: playPan,
};
