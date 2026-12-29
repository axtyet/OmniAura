// 小狗|音乐 (自己实现): 酷狗 mobilecdn 公开搜索/榜单; play 先试 www.kugou.com getdata, 拿不到直链(版权/需登录)时 parse:1 打开歌曲页
import { getJson, getText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'musicaikg', name: '小狗|音乐', type: 30, searchable: 1, filterable: 1, quickSearch: 1 };
const H = { ua: UA_PC, timeout: 15000, headers: { Referer: 'https://www.kugou.com/' } };
const CLASSES = [
    { type_id: '8888', type_name: 'TOP500' }, { type_id: '6666', type_name: '飙升榜' },
    { type_id: '23784', type_name: '网络红歌榜' },
];
function stripKg(text) { return String(text).replace(/<!--KG_TAG_RES_START-->/, '').replace(/<!--KG_TAG_RES_END-->/, ''); }
async function kgJson(url) { try { return JSON.parse(stripKg(await getText(url, H))); } catch (e) { return null; } }
function songVod(x) {
    const hash = x.hash || x.FileHash || '';
    const name = x.songname || x.SongName || x.filename || '';
    const singer = x.singername || x.SingerName || (x.authors || []).map((a) => a.author_name).join('/') || '';
    const pic = String(x.imgurl || x.album_img || '').replace('{size}', '240');
    const albumId = x.album_id || x.AlbumID || '';
    return vod(hash + ':' + albumId + '|' + encodeURIComponent(name + (singer ? ' - ' + singer : '')), name, pic, singer);
}
async function rank(id, page = 1) {
    const d = await kgJson('http://mobilecdn.kugou.com/api/v3/rank/song?version=9108&ranktype=1&plat=0&pagesize=30&area_code=1&page=' + page + '&rankid=' + id + '&with_res_tag=1');
    return (d?.data?.info || []).map(songVod).filter((v) => v.vod_name && !v.vod_id.startsWith(':'));
}
export const impl = {
    async home() { return { class: CLASSES, list: await rank(CLASSES[0].type_id, 1) }; },
    async category(id, page = 1) { const list = await rank(id, page); return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30); },
    async search(wd, page = 1) {
        const d = await getJson('http://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=' + encodeURIComponent(wd) + '&page=' + page + '&pagesize=30&showtype=1', H);
        const list = (d?.data?.info || []).map(songVod).filter((v) => v.vod_name);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async detail(id) {
        const enc = String(id).split('|')[1];
        return { list: [vod(id, enc ? decodeURIComponent(enc) : '酷狗歌曲', '', '', { vod_play_from: '小狗', vod_play_url: '播放$' + String(id).split('|')[0] })] };
    },
    async play(flag, id) {
        const [hash, albumId] = String(id).split(':');
        const d = await getJson('https://www.kugou.com/yy/index.php?r=play/getdata&hash=' + hash + '&album_id=' + (albumId || ''), H);
        const url = d?.data?.play_url || d?.data?.play_backup_url || '';
        if (url) return { parse: 0, url };
        return { parse: 1, url: 'https://www.kugou.com/song/#hash=' + hash + '&album_id=' + (albumId || '') };
    },
};
