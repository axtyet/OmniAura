// 爱看机器人: 自行实现的网页解析 (首页/热门/搜索/播放页线路接口)
import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { cleanText, absUrl, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'ikanbot', name: '爱看|采集', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const HOSTS = ['https://ikanbot.eu.org', 'https://www.ikanbot.com', 'https://www2.ikanbot.com'];
let host = HOSTS[0];

async function fetchPage(path) {
    for (const h of [host, ...HOSTS.filter((x) => x !== host)]) {
        const r = await getPage(h + path, UA_PC);
        if (r.ok && /ikanbot|爱看/.test(r.text.slice(0, 4000))) {
            host = h;
            return r;
        }
    }
    return { ok: false, text: '' };
}

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href^="/play/"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/play\/(\d+)/);
        if (!m) return;
        const id = m[1];
        const $img = $(a).find('img').first();
        let pic = $img.attr('data-src') || $img.attr('src') || '';
        if (/^data:/.test(pic)) pic = $img.attr('data-src') || '';
        let name = cleanText($(a).attr('title') || $img.attr('alt') || $(a).text());
        name = name.replace(/\s+(19|20)\d{2}$/, '').trim();
        const old = seen.get(id);
        if (!old) {
            if (name) seen.set(id, vod(id, name, absUrl(host, pic), ''));
        } else {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(host, pic);
            if (name && name.length > old.vod_name.length) old.vod_name = name;
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

const CLASSES = [
    { type_id: 'movie-热门', type_name: '热门电影' },
    { type_id: 'tv-热门', type_name: '热门剧集' },
    { type_id: 'movie-最新', type_name: '最新电影' },
    { type_id: 'tv-最新', type_name: '最新剧集' },
    { type_id: 'movie-豆瓣高分', type_name: '豆瓣高分' },
    { type_id: 'movie-华语', type_name: '华语电影' },
    { type_id: 'tv-华语', type_name: '华语剧集' },
    { type_id: 'movie-欧美', type_name: '欧美电影' },
    { type_id: 'tv-欧美', type_name: '欧美剧集' },
    { type_id: 'movie-韩国', type_name: '韩国电影' },
    { type_id: 'tv-韩国', type_name: '韩国剧集' },
    { type_id: 'movie-日本', type_name: '日本电影' },
    { type_id: 'tv-日本', type_name: '日本剧集' },
    { type_id: 'movie-动作', type_name: '动作' },
    { type_id: 'movie-喜剧', type_name: '喜剧' },
    { type_id: 'movie-爱情', type_name: '爱情' },
    { type_id: 'movie-科幻', type_name: '科幻' },
    { type_id: 'movie-悬疑', type_name: '悬疑' },
    { type_id: 'movie-动画', type_name: '动画' },
];

export const impl = {
    async home() {
        const r = await fetchPage('/');
        return { class: CLASSES, list: parseList(r.text).slice(0, 48) };
    },
    async category(id, page = 1) {
        const suffix = page > 1 ? `-p-${page}` : '';
        const r = await fetchPage(`/hot/index-${encodeURIComponent(id)}${suffix}.html`);
        const list = parseList(r.text);
        const hasNext = /下一页/.test(r.text);
        return pageResult(list, page, hasNext ? page + 1 : page, list.length);
    },
    async search(wd, page = 1) {
        const r = await fetchPage(`/search?q=${encodeURIComponent(wd)}${page > 1 ? `&p=${page}` : ''}`);
        const list = parseList(r.text);
        return pageResult(list, page, /下一页/.test(r.text) ? page + 1 : page, list.length);
    },
    async detail(id) {
        const r = await fetchPage(`/play/${id}`);
        if (!r.ok) return { list: [] };
        const $ = cheerio.load(r.text);
        const name = cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('src') || '';
            if (!pic && s && !/logo|data:/.test(s)) pic = s;
        });
        const mtype = $('#mtype').val() || '1';
        // 线路接口: 返回多条线路, 每条 resData 为 [{flag,url:"集名$m3u8#..."}]
        const api = await getPage(`${host}/api/getResN?videoId=${id}&mtype=${mtype}`, UA_PC);
        let lines = [];
        try {
            lines = JSON.parse(api.text)?.data?.list || [];
        } catch (e) {}
        const fromArr = [];
        const urlArr = [];
        lines.slice(0, 12).forEach((line, i) => {
            let groups = [];
            try {
                groups = typeof line.resData === 'string' ? JSON.parse(line.resData) : line.resData || [];
            } catch (e) {}
            for (const g of groups) {
                if (!g || !g.url) continue;
                fromArr.push(`线路${i + 1}${g.flag ? '-' + g.flag : ''}`);
                urlArr.push(g.url);
            }
        });
        return {
            list: [
                vod(id, name, absUrl(host, pic), fromArr.length ? `${fromArr.length}条线路` : '', {
                    vod_play_from: fromArr.join('$$$'),
                    vod_play_url: urlArr.join('$$$'),
                }),
            ],
        };
    },
    async play(flag, id) {
        const url = String(id || '');
        return { parse: /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
