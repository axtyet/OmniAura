import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { getJson, absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'xgcartoon', name: '西瓜|动漫', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://www.xgcartoon.com';

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/detail\/([A-Za-z0-9-]+)/);
        if (!m) return;
        const $img = $(a).find('img,amp-img').first();
        const pic = $img.attr('src') || $img.attr('data-src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim().replace(/^《|》動畫封面$|》$/g, '');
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
                { type_id: 'jp', type_name: '日本动漫' },
                { type_id: 'cn', type_name: '国产动漫' },
                { type_id: 'kr', type_name: '韩国动漫' },
                { type_id: 'en', type_name: '欧美动漫' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await getPage(`${HOST}/classify?type=*&region=${id}&state=*&filter=*&page=${page}`);
        const list = parseList(r.text);
        return pageResult(list, page, page + (list.length ? 1 : 0), list.length);
    },
    async search(wd, page = 1) {
        const r = await getPage(`${HOST}/search?q=${encodeURIComponent(wd)}`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await getPage(`${HOST}/detail/${id}`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).replace(/^《|》.*$/g, '');
        let pic = '';
        $('img,amp-img').each((_, img) => {
            const s = $(img).attr('src') || '';
            if (s && /cover|poster/i.test(s) && !pic) pic = s;
        });
        const eps = [];
        const seen = new Set();
        $('a[href*="page_direct"]').each((_, a) => {
            const href = ($(a).attr('href') || '').replace(/&amp;/g, '&');
            const chapter = (href.match(/chapter_id=([A-Za-z0-9]+)/) || [])[1];
            if (!chapter || seen.has(chapter)) return;
            seen.add(chapter);
            const epName = cleanText($(a).text()).replace(/\s+/g, ' ').slice(0, 40) || `第${eps.length + 1}话`;
            const num = Number((epName.match(/第(\d+)[話话集]/) || [])[1] || (epName === '播放' ? 1 : eps.length + 1));
            eps.push({ num, text: `${epName === '播放' ? '第01話' : epName}$${chapter}` });
        });
        return {
            list: [vod(id, name, absUrl(HOST, pic), eps.length ? `共${eps.length}话` : '', {
                vod_content: cleanText($('.desc,.intro,.detail-meta-block').first().text()).slice(0, 1000),
                vod_play_from: '西瓜卡通',
                vod_play_url: eps.sort((a, b) => a.num - b.num).map((e) => e.text).join('#'),
            })],
        };
    },
    async play(flag, id) {
        const d = await getJson(`${HOST}/user/amp/content_pframe_url?chapter_id=${encodeURIComponent(id)}`, {
            headers: { Referer: HOST + '/' },
        });
        if (d?.data) return { parse: 1, url: d.data };
        return { parse: 1, url: `${HOST}/user/page_direct?chapter_id=${id}` };
    },
};
