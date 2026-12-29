import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'yhmanju', name: '樱花|漫剧', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://yhmanju.com';

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/^\/(short-video-player|video-player)\/([0-9a-f]{24})\/([^/?#]+)/);
        if (!m) return;
        const id = `${m[1]}/${m[2]}/${m[3]}`;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-src') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).text()) || decodeURIComponent(m[3]);
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(id);
        if (!old && name && name.length <= 80) seen.set(id, vod(id, name, absUrl(HOST, pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(HOST, pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await getPage(HOST + '/');
        return {
            class: [
                { type_id: 'all', type_name: '全部' },
                { type_id: 'short', type_name: '漫剧热播' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await getPage(id === 'short' ? `${HOST}/search-result/short/${encodeURIComponent('漫剧热播榜')}?tag_ids=3106819118892603181` : `${HOST}/all-categories`);
        const list = parseList(r.text);
        const size = 60;
        return pageResult(list.slice((page - 1) * size, page * size), page, Math.max(1, Math.ceil(list.length / size)), size);
    },
    async search(wd, page = 1) {
        const r = await getPage(`${HOST}/search-result/short/${encodeURIComponent(wd)}`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await getPage(`${HOST}/${id}`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|svg/i.test(s) && !pic) pic = s;
        });
        // 每集一个 preview token 播放地址 (RSC 内嵌)
        const tokens = [...new Set([...r.text.matchAll(/\/api\/v1\/content\/preview\/([A-Za-z0-9._-]+)/g)].map((m) => m[1]))];
        const seo = (r.text.match(/https:\/\/yhmanju\.com\/api\/v1\/seo\/[A-Za-z0-9]+\/index\.m3u8/) || [])[0];
        const eps = tokens.length
            ? tokens.map((t, i) => `第${i + 1}集$${HOST}/api/v1/content/preview/${t}`)
            : seo ? [`正片$${seo}`] : [`正片$${HOST}/${id}`];
        return {
            list: [vod(id, name, absUrl(HOST, pic), eps.length > 1 ? `共${eps.length}集` : '', {
                vod_content: cleanText($('[class*="desc"],[class*="intro"]').first().text()).slice(0, 1000),
                vod_play_from: '樱花漫剧',
                vod_play_url: eps.join('#'),
            })],
        };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /\.m3u8(\?|$)|content\/preview/.test(url) ? 0 : 1, url, header: { Referer: HOST + '/' } };
    },
};
