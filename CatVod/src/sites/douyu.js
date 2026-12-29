// 斗鱼直播 (自己实现): 公开目录/搜索接口; 取流需签名, play 回退房间页 parse:1
import { getJson, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'douyu', name: '斗鱼|直播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const CLASSES = [
    ['0_0', '全部'], ['2_1', '英雄联盟'], ['2_19', '逃离塔科夫'], ['2_5', '魔兽世界'],
    ['2_6', 'CS2'], ['2_3', 'DOTA2'], ['2_2', '炉石传说'], ['2_4', '和平精英'],
];
const H = { ua: UA_PC, timeout: 20000, headers: { Referer: 'https://www.douyu.com/' } };
function fmtHot(n) {
    const v = Number(n) || 0;
    return v >= 10000 ? (v / 10000).toFixed(1) + '万' : String(v);
}
async function fetchList(cid, page) {
    const j = await getJson(`https://www.douyu.com/gapi/rkc/directory/${cid}/${page}`, H);
    const rl = j?.data?.rl || [];
    return rl.filter((d) => d.rid).map((d) =>
        vod(d.rid, d.rn || d.nn, d.rs1 || d.rs16 || '', `${d.nn || ''} · ${d.c2name || ''} · ${fmtHot(d.ol)}人气`));
}
export const impl = {
    async home() {
        return { class: CLASSES.map(([type_id, type_name]) => ({ type_id, type_name })), list: (await fetchList('0_0', 1)).slice(0, 60) };
    },
    async category(id, page = 1) {
        const list = await fetchList(id || '0_0', page);
        return pageResult(list, page, list.length >= 100 ? page + 1 : page, 120);
    },
    async search(wd, page = 1) {
        const j = await getJson('https://www.douyu.com/japi/search/api/searchShow?kw=' + encodeURIComponent(wd) +
            `&offset=${(page - 1) * 20}&limit=20`, H);
        const shows = j?.data?.relateShow || [];
        const list = shows.filter((d) => d.rid).map((d) =>
            vod(d.rid, d.roomName || d.nickName, d.roomSrc || d.avatar || '',
                `${d.nickName || ''} · ${d.cateName || ''} · ${d.hot || ''}${d.isLive ? ' · 直播中' : ''}`));
        return pageResult(list, page, list.length >= 20 ? page + 1 : page, 20);
    },
    async detail(id) {
        const rid = String(id).replace(/\D/g, '');
        return { list: [vod(rid, '斗鱼直播间 ' + rid, '', '直播', {
            vod_play_from: '斗鱼直播',
            vod_play_url: '直播$' + rid,
        })] };
    },
    async play(flag, id) {
        const rid = String(id).replace(/\D/g, '');
        // 斗鱼 H5 取流接口需动态签名脚本, 无公开直链; 回退房间页由播放器解析
        return { parse: 1, url: 'https://www.douyu.com/' + rid };
    },
};
