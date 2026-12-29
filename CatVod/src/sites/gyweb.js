// 观影视界: SSR 资源搜索站, 首页/搜索 /?q= , 详情 /r/<id>, 页内含网盘链接
import * as cheerio from 'cheerio';
import { request, cleanText, absUrl, extractPanLinks, cookieHint, playPan, UA_PC } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'gyweb', name: '视界|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const BASE = 'https://gyweb.duckdns.org';

async function fetchPage(path) {
    const r = await request(BASE + path, { ua: UA_PC, timeout: 20000, headers: { Referer: BASE + '/' } });
    return r.ok ? r.text : '';
}

function parseList(html) {
    const $ = cheerio.load(html || '');
    const seen = new Map();
    $('a[href^="/r/"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/^\/r\/(\d+)$/);
        if (!m) return;
        const name = cleanText($(a).text());
        if (!name || name === '详情' || name.length > 80) {
            if (!seen.has(m[1])) seen.set(m[1], vod(m[1], '', '', ''));
            return;
        }
        const old = seen.get(m[1]);
        if (!old || !old.vod_name) {
            // 卡片内找网盘类型/备注
            const $card = $(a).closest('div,li,article,section');
            const cardText = cleanText($card.text());
            const remarks = (cardText.match(/\d+ 个网盘|更新 \d+ 集|已完结|连载中/) || [''])[0];
            let pic = '';
            const $img = $card.find('img').first();
            if ($img.length) pic = $img.attr('data-src') || $img.attr('src') || '';
            seen.set(m[1], vod(m[1], name, absUrl(BASE, pic), remarks));
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

export const impl = {
    async home() {
        const html = await fetchPage('/');
        return {
            class: [
                { type_id: 'new', type_name: '最新收录' },
                { type_id: 'calendar', type_name: '更新日历' },
            ],
            list: parseList(html).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const html = await fetchPage(id === 'calendar' ? '/calendar' : `/?page=${page}`);
        const list = parseList(html);
        return pageResult(list, page, page + 1, list.length);
    },
    async search(wd, page = 1) {
        const html = await fetchPage(`/?q=${encodeURIComponent(wd)}`);
        const list = parseList(html);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const html = await fetchPage(`/r/${id}`);
        if (!html) return { list: [] };
        const $ = cheerio.load(html);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('·')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon/i.test(s) && !pic) pic = s;
        });
        const bodyText = cleanText($('body').text());
        const content = bodyText.slice(0, 1200);
        const links = extractPanLinks(html);
        const hint = await cookieHint(links);
        return {
            list: [
                vod(id, name, absUrl(BASE, pic), links.length ? `${links.length}个网盘链接` : '', {
                    vod_content: [content, hint].filter(Boolean).join('\n'),
                    ...await expandPanPlayFields(links),
                }),
            ],
        };
    },
    play: playPan,
};
