// 小易|音乐 (自己实现): 网易云公开接口 cloudsearch + 榜单歌单; play 为官方外链播放地址(免费/试听以平台为准)
import { getJson, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'musicaiwy', name: '小易|音乐', type: 30, searchable: 1, filterable: 1, quickSearch: 1 };
const H = { ua: UA_PC, timeout: 15000, headers: { Referer: 'https://music.163.com/' } };
const CLASSES = [
    { type_id: '3778678', type_name: '热歌榜' }, { type_id: '3779629', type_name: '新歌榜' },
    { type_id: '19723756', type_name: '飙升榜' }, { type_id: '2884035', type_name: '原创榜' },
];
function songVod(s) {
    const artist = (s.ar || s.artists || []).map((a) => a.name).join('/');
    const pic = s.al?.picUrl || s.album?.picUrl || s.album?.blurPicUrl || '';
    return vod(s.id + '|' + encodeURIComponent((s.name || '') + (artist ? ' - ' + artist : '')), s.name || '', pic, artist);
}
async function playlist(id, page = 1) {
    const d = await getJson('https://music.163.com/api/playlist/detail?id=' + id, H);
    const tracks = d?.result?.tracks || [];
    return tracks.slice((page - 1) * 30, page * 30).map(songVod);
}
export const impl = {
    async home() { const d = await getJson('https://music.163.com/api/cloudsearch/pc?s=' + encodeURIComponent('热歌') + '&type=1&offset=0&total=true&limit=30', H); return { class: CLASSES, list: (d?.result?.songs || []).map(songVod) }; },
    async category(id, page = 1) { const list = await playlist(id, page); return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30); },
    async search(wd, page = 1) {
        const d = await getJson('https://music.163.com/api/cloudsearch/pc?s=' + encodeURIComponent(wd) + '&type=1&offset=' + ((page - 1) * 30) + '&total=true&limit=30', H);
        const list = (d?.result?.songs || []).map(songVod);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async detail(id) {
        const [sid, enc] = String(id).split('|');
        return { list: [vod(id, enc ? decodeURIComponent(enc) : ('歌曲 ' + sid), '', '', { vod_play_from: '小易', vod_play_url: '播放$' + sid })] };
    },
    async play(flag, id) { return { parse: 0, url: 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3' }; },
};
