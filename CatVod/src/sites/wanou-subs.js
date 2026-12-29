// 玩偶原聚合子站拆分: 每子站独立注册, classes=该子站分类平铺
import { makePanMac, makeLeijing } from '../lib/panmac.js';
import { pageResult } from '../util/native.js';

export const wanouSubs = [
    { key: 'ouge', name: '欧歌', engine: makePanMac({ hosts: ['https://woog.430520.xyz', 'https://woog.nxog.fun'] }) },
    { key: 'duoduo', name: '多多', engine: makePanMac({ hosts: ['https://tv.214521.xyz', 'https://tv.yydsys.top'] }) },
    { key: 'leijing', name: '雷鲸', engine: makeLeijing(['https://www.leijing.xyz', 'https://www.leijing1.com']) },
    { key: 'muou', name: '木偶', engine: makePanMac({ hosts: ['https://333.333291.xyz', 'https://666.666291.xyz', 'https://www.muoua.top'] }) },
    // 玩偶哥哥两字化为「哥哥|4K」, 避免与原聚合站「玩偶|4K」混淆
    { key: 'wogg', name: '哥哥', engine: makePanMac({ hosts: ['https://www.wogg.one', 'https://wogg.333232.xyz'] }) },
    { key: 'zhizhen', name: '至臻', engine: makePanMac({ hosts: ['https://mihdr.top', 'https://www.zhizhenpan.fun', 'https://www.miqk.cc'] }) },
    { key: 'labi', name: '蜡笔', engine: makePanMac({ hosts: ['https://feimao666.fun', 'http://feimo.fun'] }) },
];

const withTimeout = (p, ms, fallback) =>
    Promise.race([Promise.resolve(p).catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);

function makeSubSite(sub) {
    let homeCache = null;
    async function getHome() {
        if (homeCache && Date.now() - homeCache.ts < (homeCache.list.length ? 10 * 60 * 1000 : 2 * 60 * 1000))
            return homeCache;
        const h = await withTimeout(sub.engine.home(), 8000, null);
        homeCache = { ts: Date.now(), class: (h && h.class) || [], list: (h && h.list) || [] };
        return homeCache;
    }
    return {
        meta: { key: sub.key, name: `${sub.name}|4K`, type: 3, searchable: 1, filterable: 0, quickSearch: 1 },
        impl: {
            async home() {
                const h = await getHome();
                const seen = new Set(['all']);
                const classes = [{ type_id: 'all', type_name: '全部' }];
                for (const c of h.class) {
                    if (!c.type_id || !c.type_name || seen.has(String(c.type_id))) continue;
                    seen.add(String(c.type_id));
                    classes.push({ type_id: String(c.type_id), type_name: c.type_name });
                }
                return { class: classes, list: h.list.slice(0, 60) };
            },
            async category(id, page = 1) {
                if (id === 'all' || !id) {
                    const h = await getHome();
                    if (page <= 1) return pageResult(h.list.slice(0, 60), page, h.list.length >= 20 ? 2 : 1, h.list.length);
                    const first = h.class[0];
                    if (!first) return pageResult([], page, 1, 0);
                    id = first.type_id;
                }
                const c = await withTimeout(sub.engine.category(id, page), 9000, null);
                return c && c.list ? c : pageResult([], page, 1, 0);
            },
            async search(wd, page = 1) {
                const r = await withTimeout(sub.engine.search(wd, page), 9000, null);
                return r && r.list ? r : pageResult([], page, 1, 0);
            },
            detail: (id) => sub.engine.detail(id),
            play: (flag, id) => sub.engine.play(flag, id),
        },
    };
}

export const [ouge, duoduo, leijing, muou, wogg, zhizhen, labi] = wanouSubs.map(makeSubSite);
export const wanouSubSites = [ouge, duoduo, leijing, muou, wogg, zhizhen, labi];
