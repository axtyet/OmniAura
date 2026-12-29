import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'kvms', name: '四K|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://www.4kvms.com';

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/^\/play\/([A-Za-z0-9]+)$/);
        if (!m) return;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-src') || $img.attr('data-original') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).find('h3,h4,.title').first().text()) || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(m[1]);
        if (!old && name && name.length <= 80) seen.set(m[1], vod(m[1], name, absUrl(HOST, pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(HOST, pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await getPage(HOST + '/');
        return {
            class: [
                { type_id: 'movie', type_name: '电影' },
                { type_id: 'tv', type_name: '电视剧' },
                { type_id: 'anime', type_name: '动漫' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await getPage(`${HOST}/${id}`);
        const list = parseList(r.text);
        return pageResult(list.slice(0, 90), page, 1, list.length);
    },
    async search(wd, page = 1) {
        const r = await getPage(`${HOST}/search?q=${encodeURIComponent(wd)}`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await getPage(`${HOST}/play/${id}`);
        const $ = cheerio.load(r.text);
        const title = cleanText($('title').text()).replace(/-4k影视.*$/, '').trim();
        const name = title.replace(/\s*-\s*第\d+集$/, '');
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|avatar/i.test(s) && !pic) pic = s;
        });
        // 播放地址由 WASM 加密下发, 无直链; 集数各自独立 /play/<code>, 此处以当前集为线路
        const ep = (title.match(/第\d+集/) || ['正片'])[0];
        return {
            list: [vod(id, name, absUrl(HOST, pic), ep, {
                vod_content: cleanText($('.desc,.intro,.synopsis').first().text()).slice(0, 1000),
                vod_play_from: '4K影视',
                vod_play_url: `${ep}$${HOST}/play/${id}`,
            })],
        };
    },
    async play(flag, id) {
        const url = String(id);
        if (/\.m3u8(\?|$)/.test(url)) return { parse: 0, url };
        return { parse: 1, url: url.startsWith('http') ? url : `${HOST}/play/${url}` };
    },
};
