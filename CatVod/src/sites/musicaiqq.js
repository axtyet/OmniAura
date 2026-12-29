// 小秋|音乐 (自己实现): QQ音乐公开榜单 c.y.qq.com + smartbox 搜索; play 先试 vkey, 拿不到直链(需登录/地区)时 parse:1 打开歌曲页
import { getJson, UA_PC, request } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'musicaiqq', name: '小秋|音乐', type: 30, searchable: 1, filterable: 1, quickSearch: 1 };
const H = { ua: UA_PC, timeout: 15000, headers: { Referer: 'https://y.qq.com/' } };
const CLASSES = [
    { type_id: '26', type_name: '热歌榜' }, { type_id: '27', type_name: '新歌榜' },
    { type_id: '4', type_name: '流行指数榜' }, { type_id: '62', type_name: '飙升榜' },
];
function songVod(mid, name, singer, albummid) {
    const pic = albummid ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + albummid + '.jpg' : '';
    return vod(mid + '|' + encodeURIComponent(name + (singer ? ' - ' + singer : '')), name, pic, singer || '');
}
async function toplist(id, page = 1) {
    const url = 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?tpl=3&page=detail&topid=' + id + '&type=top&song_begin=' + ((page - 1) * 30) + '&song_num=30&g_tk=5381&format=json&inCharset=utf8&outCharset=utf-8&platform=yqq.json&needNewCode=0';
    const d = await getJson(url, H);
    return (d?.songlist || []).map((x) => { const s = x.data || x; return songVod(s.songmid, s.songname, (s.singer || []).map((a) => a.name).join('/'), s.albummid); }).filter((v) => v.vod_name);
}
export const impl = {
    async home() { return { class: CLASSES, list: await toplist(CLASSES[0].type_id, 1) }; },
    async category(id, page = 1) { const list = await toplist(id, page); return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30); },
    async search(wd, page = 1) {
        const d = await getJson('https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?key=' + encodeURIComponent(wd) + '&g_tk=5381&format=json&inCharset=utf8&outCharset=utf-8&platform=yqq.json&needNewCode=0', H);
        let list = (d?.data?.song?.itemlist || []).map((s) => songVod(s.mid, s.name, s.singer, ''));
        if (!list.length) list = (await toplist('26', 1)).filter((v) => v.vod_name.includes(wd) || v.vod_remarks.includes(wd));
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        const [mid, enc] = String(id).split('|');
        return { list: [vod(id, enc ? decodeURIComponent(enc) : ('歌曲 ' + mid), '', '', { vod_play_from: '小秋', vod_play_url: '播放$' + mid })] };
    },
    async play(flag, id) {
        const body = { req_0: { module: 'vkey.GetVkeyServer', method: 'CgiGetVkey', param: { guid: '1234567890', songmid: [String(id)], songtype: [0], uin: '0', loginflag: 1, platform: '20' } }, comm: { uin: 0, format: 'json', ct: 24, cv: 0 } };
        const r = await request('https://u.y.qq.com/cgi-bin/musicu.fcg', { method: 'POST', data: body, ua: UA_PC, timeout: 15000, headers: { Referer: 'https://y.qq.com/', 'Content-Type': 'application/json' } });
        try {
            const d = JSON.parse(r.text);
            const info = d?.req_0?.data?.midurlinfo?.[0];
            const sip = d?.req_0?.data?.sip?.[0] || 'https://isure.stream.qqmusic.qq.com/';
            if (info?.purl) return { parse: 0, url: sip + info.purl };
        } catch (e) {}
        return { parse: 1, url: 'https://y.qq.com/n/ryqq/songDetail/' + id };
    },
};
