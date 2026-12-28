import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'movtor', name: 'Movtor', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://vipmov.cc';

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/movie\/([A-Za-z0-9]+)\/?$/);
        if (!m) return;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-src') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).find('h3,h4,.title').first().text()) || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(m[1]);
        if (!old && name && name.length <= 80) seen.set(m[1], vod(m[1], name, absUrl(HOST, pic), ''));
        else if (old) {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(HOST, pic);
            if (name && name !== '立即播放' && (old.vod_name === '立即播放' || name.length > old.vod_name.length)) old.vod_name = name;
        }
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await getPage(HOST + '/');
        return { class: [{ type_id: 'movie', type_name: '电影' }], list: parseList(r.text).slice(0, 60) };
    },
    async category(id, page = 1) {
        const r = await getPage(page > 1 ? `${HOST}/movie?page=${page - 1}` : `${HOST}/movie`);
        const list = parseList(r.text);
        return pageResult(list, page, page + 1, list.length);
    },
    async search(wd, page = 1) {
        const r = await getPage(`${HOST}/search?name=${encodeURIComponent(wd)}`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await getPage(`${HOST}/movie/${id}/`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split(/\s+/)[0];
        const playUrl = (r.text.match(/playUrl:\s*"([^"]+)"/) || [])[1]?.replace(/\\u0026/g, '&') || '';
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|preview/i.test(s) && !pic) pic = s;
        });
        return {
            list: [vod(id, name, absUrl(HOST, pic), '', {
                vod_content: cleanText($('.desc,.intro,.synopsis').first().text()).slice(0, 1000),
                vod_play_from: 'Movtor',
                vod_play_url: playUrl ? `正片$${absUrl(HOST, playUrl)}` : `正片$${HOST}/movie/${id}/`,
            })],
        };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /format=m3u8|\.m3u8/.test(url) ? 0 : 1, url, header: { Referer: HOST + '/' } };
    },
};
