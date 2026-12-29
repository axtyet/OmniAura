import { makeCmsApi } from '../lib/cmsapi.js';
export const meta = { key: 'tiantang', name: '天堂|采集', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
// 电影天堂采集接口 (苹果CMS provide/vod); 父分类无数据时落到首个子分类, m3u8 线路排前
const base = makeCmsApi('http://caiji.dyttzyapi.com/api.php/provide/vod/');
const PARENT_CHILD = { 1: '6', 2: '13', 3: '25', 4: '29' };
export const impl = {
    ...base,
    async category(id, page = 1) {
        const r = await base.category(id, page);
        if (r.list.length || !PARENT_CHILD[id]) return r;
        return base.category(PARENT_CHILD[id], page);
    },
    async detail(id) {
        const r = await base.detail(id);
        for (const v of r.list || []) {
            const froms = (v.vod_play_from || '').split('$$$');
            const urls = (v.vod_play_url || '').split('$$$');
            const pairs = froms.map((f, i) => [f, urls[i] || '']);
            pairs.sort((a, b) => (/m3u8/i.test(b[0]) ? 1 : 0) - (/m3u8/i.test(a[0]) ? 1 : 0));
            v.vod_play_from = pairs.map((p) => p[0]).join('$$$');
            v.vod_play_url = pairs.map((p) => p[1]).join('$$$');
        }
        return r;
    },
};
