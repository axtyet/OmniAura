// 轮回|舞曲 (自己实现): 轮回舞曲网 dj92.cc 本机不可达, 以酷我公开搜索舞曲聚合(音频, type=3)
// 数据: 酷我公开搜索 search.kuwo.cn + anti.s 音频直链(免费/试听以接口返回为准)
import { getText, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'lunhuiwuqu', name: '轮回|舞曲', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const BRAND = '';
const CLASSES = [{type_id:'DJ舞曲',type_name:'DJ舞曲'}, {type_id:'广场舞曲',type_name:'广场舞曲'}, {type_id:'车载舞曲',type_name:'车载舞曲'}, {type_id:'DJ串烧舞曲',type_name:'串烧舞曲'}];
function parseKuwo(text) {
    try { return JSON.parse(String(text).replace(/'/g, '"')); } catch (e) { return null; }
}
async function kwSearch(kw, page = 1, rn = 30) {
    const url = 'http://search.kuwo.cn/r.s?all=' + encodeURIComponent(kw) + '&ft=music&itemset=web_2013&client=kt&pn=' + (page - 1) + '&rn=' + rn + '&rformat=json&encoding=utf8';
    const d = parseKuwo(await getText(url, { timeout: 15000 }));
    return (d?.abslist || []).map((a) => {
        const rid = String(a.MUSICRID || '').replace('MUSIC_', '') || a.DC_TARGETID;
        const title = cleanText(a.SONGNAME || a.NAME || '').replace(/\\+u0026/g, '&');
        const artist = cleanText(a.ARTIST || '').replace(/\\+u0026/g, '&');
        const pic = a.web_albumpic_short ? 'https://img1.kuwo.cn/star/albumcover/' + a.web_albumpic_short : '';
        return vod(rid + '|' + encodeURIComponent(title + (artist ? ' - ' + artist : '')), title, pic, artist);
    }).filter((v) => v.vod_id.split('|')[0] && v.vod_name);
}
export const impl = {
    async home() { return { class: CLASSES, list: await kwSearch(CLASSES[0].type_id, 1) }; },
    async category(id, page = 1) { const list = await kwSearch(id, page); return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30); },
    async search(wd, page = 1) {
        let list = await kwSearch(BRAND ? BRAND + ' ' + wd : wd, page);
        if (!list.length && BRAND) list = await kwSearch(wd, page);
        return pageResult(list, page, list.length >= 30 ? page + 1 : page, 30);
    },
    async detail(id) {
        const [rid, enc] = String(id).split('|');
        const title = enc ? decodeURIComponent(enc) : ('歌曲 ' + rid);
        return { list: [vod(id, title, '', '', { vod_play_from: '轮回', vod_play_url: '播放$' + rid })] };
    },
    async play(flag, id) {
        return { parse: 0, url: 'http://antiserver.kuwo.cn/anti.s?format=mp3&rid=MUSIC_' + id + '&type=convert_url&response=res' };
    },
};
