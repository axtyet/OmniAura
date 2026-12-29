// 虎牙直播 (自己实现): 公开房间列表接口 + 移动房间页取 m3u8
import { getJson, getText, UA_PC, UA } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'huya', name: '虎牙|直播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const CLASSES = [
    ['0', '全部'], ['1', '英雄联盟'], ['1663', '星秀'], ['1964', '主机游戏'],
    ['2', '地下城与勇士'], ['4', '穿越火线'], ['7', 'DOTA2'], ['8', '魔兽世界'], ['862', 'CS2'],
];
function fmtHot(n) {
    const v = Number(n) || 0;
    return v >= 10000 ? (v / 10000).toFixed(1) + '万' : String(v);
}
function toVod(d) {
    const room = d.privateHost || d.profileRoom || d.uid;
    return vod(room, d.introduction || d.roomName || d.nick, d.screenshot || d.avatar180 || '',
        `${d.nick || ''} · ${d.gameFullName || ''} · ${fmtHot(d.totalCount)}人气`);
}
async function fetchList(gid, page) {
    const j = await getJson(`https://www.huya.com/cache.php?m=LiveList&do=getLiveListByPage&gameId=${gid}&tagAll=0&page=${page}`,
        { ua: UA_PC, timeout: 20000, headers: { Referer: 'https://www.huya.com/' } });
    const datas = j?.data?.datas || [];
    return { list: datas.map(toVod), pagecount: j?.data?.totalPage || 1 };
}
export const impl = {
    async home() {
        const { list } = await fetchList('0', 1);
        return { class: CLASSES.map(([type_id, type_name]) => ({ type_id, type_name })), list: list.slice(0, 60) };
    },
    async category(id, page = 1) {
        const r = await fetchList(id || '0', page);
        return pageResult(r.list, page, r.pagecount, 120);
    },
    async search(wd, page = 1) {
        const url = 'https://search.cdn.huya.com/?m=Search&do=getSearchContent&q=' + encodeURIComponent(wd) +
            `&uid=0&v=4&typ=-5&livestate=0&rows=40&start=${(page - 1) * 40}`;
        const j = await getJson(url, { ua: UA_PC, timeout: 20000, headers: { Referer: 'https://www.huya.com/' } });
        const docs = j?.response?.['1']?.docs || [];
        const list = docs.filter((d) => d.game_liveLink).map((d) => {
            const room = String(d.game_liveLink).replace(/.*huya\.com\//, '');
            return vod(room, d.live_intro || d.game_nick || d.game_name, d.game_screenshot || d.game_avatarUrl180 || '',
                `${d.game_nick || ''} · ${d.game_name || ''}`);
        });
        return pageResult(list, page, list.length >= 40 ? page + 1 : page, 40);
    },
    async detail(id) {
        const room = String(id).replace(/.*huya\.com\//, '');
        return { list: [vod(room, '虎牙直播间 ' + room, '', '直播中', {
            vod_play_from: '虎牙直播',
            vod_play_url: '直播$' + room,
        })] };
    },
    async play(flag, id) {
        const room = String(id).replace(/.*huya\.com\//, '');
        const html = await getText('https://m.huya.com/' + room, { ua: UA, timeout: 20000 });
        const m = html.match(/"liveLineUrl":"([^"]+)"/);
        if (m) {
            try {
                let u = Buffer.from(m[1], 'base64').toString('utf-8');
                if (u.startsWith('//')) u = 'https:' + u;
                if (/\.m3u8(\?|$)/.test(u)) return { parse: 0, url: u, header: { Referer: 'https://m.huya.com/' } };
            } catch (e) { /* fallthrough */ }
        }
        return { parse: 1, url: 'https://www.huya.com/' + room };
    },
};
