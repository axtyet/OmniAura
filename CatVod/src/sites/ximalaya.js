// 喜马拉雅听书 (自己实现): mobile discovery 推荐 + revision 搜索/曲目
// 注: 本机代理 IP 下搜索接口返回 risk invalid、曲目接口返回需登录; 手机直连可能正常, 已做降级说明条目
import { getJson, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'ximalaya', name: '喜马|听书', type: 30, searchable: 1, filterable: 0, quickSearch: 1 };
const H = { headers: { Referer: 'https://www.ximalaya.com/' }, ua: UA_PC, timeout: 15000 };
// 常用分类 id (有声书/相声评书/儿童/历史/商业财经/情感生活/悬疑/广播剧)
const CLASSES = [[3, '有声书'], [12, '相声评书'], [6, '儿童'], [5, '历史'], [8, '商业财经'], [10, '情感生活'], [51, '悬疑'], [14, '广播剧']];
function albumVod(a) {
    return vod(a.albumId || a.id, a.title || a.albumTitle || '', a.albumCoverUrl290 || a.coverSmall || a.coverPath || '',
        [a.nickname || '', a.tracks ? a.tracks + '集' : '', a.intro || ''].filter(Boolean).join(' ').slice(0, 60),
        { vod_content: a.intro || '' });
}
async function discovery() {
    const d = await getJson('https://mobile.ximalaya.com/mobile/discovery/v1/recommends?channel=ios-b1&device=iPhone&includeActivity=true&includeSpecial=true&scale=2&version=6.0.0', { timeout: 15000 });
    const out = [];
    for (const k of ['editorRecommendAlbums', 'hotRecommends', 'discoveryColumns', 'specialColumn']) {
        for (const a of d?.[k]?.list || []) if (a.albumId || a.id) out.push(albumVod(a));
    }
    return out;
}
export const impl = {
    async home() {
        return { class: CLASSES.map(([id, name]) => ({ type_id: String(id), type_name: name })), list: await discovery() };
    },
    async category(id, page = 1) {
        const d = await getJson(`https://mobile.ximalaya.com/mobile/discovery/v2/category/recommends?categoryId=${id}&contentType=album&device=iPhone&scale=2&version=6.0.0&pageId=${page}`, { timeout: 15000 });
        let list = [];
        const walk = (o) => { if (!o || typeof o !== 'object') return; if ((o.albumId || o.id) && (o.title || o.albumTitle)) list.push(albumVod(o)); for (const v of Object.values(o)) walk(v); };
        walk(d);
        if (!list.length && page === 1) list = await discovery();
        const seen = new Set(); list = list.filter((v) => !seen.has(v.vod_id) && seen.add(v.vod_id));
        return pageResult(list, page, list.length ? page + 1 : 1, 30);
    },
    async search(wd, page = 1) {
        const d = await getJson(`https://www.ximalaya.com/revision/search/main?core=album&kw=${encodeURIComponent(wd)}&page=${page}&rows=30&condition=relation&device=iPhone`, H);
        const albums = d?.data?.result?.response?.docs || d?.data?.albums || [];
        const list = albums.map((a) => albumVod({ albumId: a.id, title: a.title, coverSmall: a.cover_path, nickname: a.nickname, tracks: a.tracks }));
        if (!list.length) list.push(vod('help', `搜索「${wd}」暂无结果(接口风控/需登录)`, '', '点开查看说明'));
        return pageResult(list, page, list.length >= 30 ? page + 1 : 1, 30);
    },
    async detail(id) {
        if (String(id) === 'help') return { list: [vod('help', '喜马拉雅搜索说明', '', '', { vod_content: '当前网络下喜马拉雅搜索接口返回风控(risk invalid), 曲目接口可能要求登录。请在手机直连环境重试, 或从首页推荐进入专辑。', vod_play_from: '喜马拉雅', vod_play_url: '打开喜马拉雅$m.ximalaya.com' })] };
        // 曲目: 先 revision 接口, 再 mobile 接口
        let tracks = [];
        const d1 = await getJson(`https://www.ximalaya.com/revision/album/v1/getTracksList?albumId=${id}&pageNum=1&pageSize=100`, H);
        tracks = d1?.data?.tracks || [];
        if (!tracks.length) {
            const d2 = await getJson(`https://mobile.ximalaya.com/mobile/v1/album/track?albumId=${id}&pageId=1&pageSize=100&device=iPhone`, { timeout: 15000 });
            tracks = d2?.data?.list || d2?.list || [];
        }
        const eps = tracks.map((t) => `${String(t.title || t.trackTitle || '声音').replace(/[$#]/g, ' ')}$track:${t.trackId || t.id}`).join('#');
        return { list: [vod(id, '喜马拉雅专辑 ' + id, '', tracks.length ? tracks.length + '集' : '曲目接口需登录/风控', {
            vod_content: tracks.length ? '' : '曲目接口当前返回需登录或内容下架, 点击播放打开专辑页。',
            vod_play_from: '喜马拉雅',
            vod_play_url: eps || ('打开专辑页$https://m.ximalaya.com/album/' + id),
        })] };
    },
    async play(flag, id) {
        const s = String(id);
        if (s.startsWith('track:')) {
            const tid = s.slice(6);
            const d = await getJson(`https://www.ximalaya.com/revision/play/v1/audio?id=${tid}&ptype=1`, H);
            const url = d?.data?.src || d?.data?.playPath || '';
            if (url) return { parse: 0, url };
            return { parse: 1, url: 'https://m.ximalaya.com/sound/' + tid };
        }
        return { parse: 1, url: s.startsWith('http') ? s : 'https://' + s };
    },
};
