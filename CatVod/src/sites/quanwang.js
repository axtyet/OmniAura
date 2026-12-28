// 聚合采集: 多个苹果CMS采集 API (api.php/provide/vod) 合并搜索, 详情按来源前缀路由
// 采集列表来自配置 quanwang.urls (36 个, 去重后 35 个)。
// 注: 公共 cmsapi.makeCmsAggregate 走 http.js, 本机代理下不可用, 故用本批次 panhttp 实现同一协议。
import { getJson, cleanText } from '../lib/panhttp.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'quanwang', name: '🎬 聚合采集', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const APIS = [
    'http://caiji.dyttzyapi.com/api.php/provide/vod/from/dyttm3u8/at/json',
    'https://api.wsyzy.net/api.php/provide/vod',
    'https://cj.lziapi.com/api.php/provide/vod',
    'https://api.1080zyku.com/inc/api_mac10.php',
    'https://tyyszy.com/api.php/provide/vod/',
    'https://bfzyapi.com/api.php/provide/vod/',
    'https://xsd.sdzyapi.com/api.php/provide/vod/',
    'https://suoniapi.com/api.php/provide/vod/',
    'https://www.hongniuzy2.com/api.php/provide/vod/',
    'https://caiji.maotaizy.cc/api.php/provide/vod/',
    'https://www.huyaapi.com/api.php/provide/vod/',
    'https://caiji.dbzy.tv/api.php/provide/vod/',
    'https://dbzy.tv/api.php/provide/vod/',
    'https://hhzyapi.com/api.php/provide/vod/',
    'https://cj.rycjapi.com/api.php/provide/vod/',
    'https://api.ukuapi.com/api.php/provide/vod',
    'https://ikunzyapi.com/api.php/provide/vod',
    'https://api.wujinapi.cc/api.php/provide/vod',
    'https://api.guangsuapi.com/api.php/provide/vod',
    'https://collect.wolongzyw.com/api.php/provide/vod',
    'https://api.xinlangapi.com/xinlangapi.php/provide/vod',
    'https://api.wwzy.tv/api.php/provide/vod',
    'https://m3u8.apiyhzy.com/api.php/provide/vod',
    'https://api.niuniuzy.me/api.php/provide/vod',
    'https://api.apibdzy.com/api.php/provide/vod',
    'https://subocaiji.com/api.php/provide/vod',
    'https://jinyingzy.com/api.php/provide/vod',
    'https://sdzyapi.com/api.php/provide/vod',
    'https://cj.ffzyapi.com/api.php/provide/vod',
    'https://p2100.net/api.php/provide/vod',
    'https://mozhuazy.com/api.php/provide/vod',
    'https://www.mdzyapi.com/api.php/provide/vod',
    'https://caiji.xgzyapi.com/api.php/provide/vod/',
    'https://98zy.vip/api.php/provide/vod/',
    'https://cdn.dzzyapi.com/api.php/provide/vod/',
];

function toVod(v, prefix = '') {
    return vod(prefix + v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks || v.vod_state || '', {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || v.vod_blurb || ''),
        vod_play_from: v.vod_play_from || '',
        vod_play_url: v.vod_play_url || '',
    });
}

async function callApi(api, params) {
    const sep = api.includes('?') ? '&' : '?';
    return getJson(`${api}${sep}${new URLSearchParams(params).toString()}`, { timeout: 12000 });
}

export const impl = {
    async home() {
        for (let i = 0; i < Math.min(APIS.length, 8); i++) {
            const d = await callApi(APIS[i], { ac: 'detail', pg: 1 });
            if (d?.list?.length) {
                const dc = await callApi(APIS[i], { ac: 'list' });
                return {
                    class: (dc?.class || []).slice(0, 30).map((c) => ({
                        type_id: `${i}_${c.type_id}`,
                        type_name: c.type_name,
                    })),
                    list: d.list.slice(0, 40).map((v) => toVod(v, `${i}_`)),
                };
            }
        }
        return { class: [], list: [] };
    },
    async category(id, page = 1) {
        const [i, t] = String(id).split('_');
        // 个别采集站父分类无数据, 依次换后续采集站同分类兜底
        for (let k = 0; k < 5; k++) {
            const idx = (Number(i) || 0) + k;
            if (idx >= APIS.length) break;
            const d = await callApi(APIS[idx], { ac: 'detail', t, pg: page });
            const list = (d?.list || []).map((v) => toVod(v, `${idx}_`));
            if (list.length) return pageResult(list, page, d?.pagecount || 1, list.length);
        }
        return pageResult([], page, 1, 0);
    },
    async detail(id) {
        const m = String(id).match(/^(\d+)_(.+)$/);
        if (!m) return { list: [] };
        const d = await callApi(APIS[Number(m[1])], { ac: 'detail', ids: m[2] });
        return { list: (d?.list || []).map((v) => toVod(v, `${m[1]}_`)) };
    },
    async search(wd, page = 1) {
        const results = await Promise.allSettled(
            APIS.slice(0, 16).map(async (api, i) => {
                const d = await callApi(api, { ac: 'detail', wd, pg: page });
                return (d?.list || []).map((v) => toVod(v, `${i}_`));
            })
        );
        const seen = new Set();
        const list = [];
        for (const r of results) {
            if (r.status !== 'fulfilled') continue;
            for (const v of r.value) {
                const k = v.vod_name + '|' + (v.vod_year || '');
                if (!seen.has(k)) {
                    seen.add(k);
                    list.push(v);
                }
            }
        }
        return pageResult(list.slice(0, 80), page, 1, list.length);
    },
    async play(flag, id) {
        const url = String(id || '');
        return { parse: /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
