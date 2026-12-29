import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'fktv', name: '凡客|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOSTS = ['https://fktv.me', 'https://m.fktv.me'];
let host = HOSTS[0];
async function get(path) {
    let r = await getPage(host + path);
    if (!r.ok && host === HOSTS[0]) { host = HOSTS[1]; r = await getPage(host + path); }
    return r;
}

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/movie\/([0-9a-f]{16})\/([A-Za-z0-9-]+)/);
        if (!m) return;
        const id = `${m[1]}/${m[2]}`;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-src') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).find('h3,h4').first().text()) || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(id);
        if (!old && name && name.length <= 80) seen.set(id, vod(id, name, absUrl(host, pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(host, pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await get('/');
        return {
            class: [
                { type_id: 'movie', type_name: '电影' },
                { type_id: 'tv', type_name: '电视剧' },
                { type_id: 'comic', type_name: '动漫' },
                { type_id: 'zy', type_name: '综艺' },
                { type_id: 'short_tv', type_name: '短剧' },
                { type_id: 'jlp', type_name: '纪录片' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await get(`/channel/${id}`);
        const list = parseList(r.text);
        return pageResult(list.slice(0, 90), page, 1, list.length);
    },
    async search(wd, page = 1) {
        // 站内搜索为前端接口, 服务端参数不生效; 以片库页本地过滤兜底
        const r = await get('/channel');
        const list = parseList(r.text).filter((v) => v.vod_name.toLowerCase().includes(wd.toLowerCase()));
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await get(`/movie/${id}`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|placeholder|empty/i.test(s) && !pic) pic = s;
        });
        // 集数按钮无直链 (Next 播放器接口), 以详情页为解析地址
        const epCount = $('[class*="episodeBtn"]').length;
        const eps = [];
        for (let i = 1; i <= Math.max(1, epCount); i++) eps.push(`第${i}集$${host}/movie/${id}`);
        return {
            list: [vod(id, name, absUrl(host, pic), epCount ? `共${epCount}集` : '', {
                vod_content: cleanText($('[class*="desc"],[class*="intro"]').first().text()).slice(0, 1000),
                vod_play_from: '凡客TV',
                vod_play_url: eps.join('#'),
            })],
        };
    },
    async play(flag, id) {
        return { parse: 1, url: String(id) };
    },
};
