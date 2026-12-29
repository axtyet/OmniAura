import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'ppnix', name: '皮皮|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://www.ppnix.com';

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/^\/(movie|tv)\/(\d+)\.html/);
        if (!m) return;
        const id = `${m[1]}/${m[2]}`;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-src') || $img.attr('src') || $(a).attr('data-original') || '';
        const name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).text());
        const old = seen.get(id);
        if (!old && name) seen.set(id, vod(id, name, absUrl(HOST, pic), m[1] === 'tv' ? 'TV' : 'Movie'));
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
                { type_id: 'tv', type_name: '剧集' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const type = id === 'tv' ? 'tv' : 'movie';
        const r = await getPage(`${HOST}/${type}/---${page}-.html`);
        const list = parseList(r.text);
        let pagecount = page;
        for (const m of r.text.matchAll(new RegExp(`/${type}/---(\\d+)-\\.html`, 'g'))) pagecount = Math.max(pagecount, Number(m[1]));
        return pageResult(list, page, pagecount, list.length);
    },
    async search(wd, page = 1) {
        const r = await getPage(`${HOST}/search/${encodeURIComponent(wd.replace(/-/g, ' '))}--.html`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const m = String(id).match(/^(movie|tv)\/(\d+)$/) || [null, 'movie', String(id)];
        const r = await getPage(`${HOST}/${m[1]}/${m[2]}.html`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon/i.test(s) && !pic) pic = s;
        });
        // 页面脚本: infoid=9601; m3u8=['1080P'] 或剧集 ['1','2',...]
        const epsRaw = (r.text.match(/m3u8=\[([^\]]*)\]/) || [])[1] || '';
        const eps = [...epsRaw.matchAll(/'([^']+)'/g)].map((x) => x[1]);
        const playUrl = (eps.length ? eps : ['1080P'])
            .map((p) => `${/^\d+$/.test(p) ? '第' + p + '集' : p}$${HOST}/info/m3u8/${m[2]}/${encodeURIComponent(p)}.m3u8`)
            .join('#');
        return {
            list: [vod(id, name, absUrl(HOST, pic), '', {
                vod_content: cleanText($('.article-content,.desc,.intro,article').first().text()).slice(0, 1000),
                vod_play_from: 'PPnix',
                vod_play_url: playUrl,
            })],
        };
    },
    async play(flag, id) {
        return { parse: 0, url: String(id), header: { Referer: HOST + '/' } };
    },
};
