import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { absUrl, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'hdmoli', name: 'HDmoli', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOSTS = ['https://www.hdmoli.com', 'https://www.hdmoli.pro'];
let host = null;
async function get(path) {
    if (host) return getPage(host + path);
    for (const h of HOSTS) {
        const r = await getPage(h + path);
        if (r.ok) { host = h; return r; }
    }
    host = HOSTS[0];
    return getPage(host + path);
}

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/movie\/index(\d+)\.html/);
        if (!m) return;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-original') || $img.attr('data-src') || $img.attr('src') || $(a).attr('data-original') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).find('h3,h4,.title').first().text()) || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(m[1]);
        if (!old && name && name.length <= 80) seen.set(m[1], vod(m[1], name, absUrl(host || HOSTS[0], pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(host || HOSTS[0], pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await get('/');
        return {
            class: [
                { type_id: '1', type_name: '电影' },
                { type_id: '2', type_name: '剧集' },
                { type_id: '41', type_name: '动画' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await get(page > 1 ? `/mlist/index${id}-${page}.html` : `/mlist/index${id}.html`);
        const list = parseList(r.text);
        let pagecount = page;
        for (const m of r.text.matchAll(new RegExp(`/mlist/index${id}-(\\d+)\\.html`, 'g'))) pagecount = Math.max(pagecount, Number(m[1]));
        return pageResult(list, page, pagecount, list.length);
    },
    async search(wd, page = 1) {
        const r = await get(`/search.php?searchkey=${encodeURIComponent(wd)}`);
        const list = parseList(r.text);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const r = await get(`/movie/index${id}.html`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split(/\s+/)[0];
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|loading/i.test(s) && !pic) pic = s;
        });
        // 网盘/磁力链接按类型分组
        const groups = new Map();
        const add = (g, label, url) => {
            if (!groups.has(g)) groups.set(g, []);
            const eps = groups.get(g);
            if (!eps.some((e) => e.endsWith('$' + url))) eps.push(`${label}$${url}`);
        };
        $('a[href]').each((_, a) => {
            const href = $(a).attr('href') || '';
            const label = cleanText($(a).text()).slice(0, 40) || '下载';
            if (/pan\.quark\.cn/.test(href)) add('夸克网盘', label, href);
            else if (/pan\.baidu\.com/.test(href)) add('百度网盘', label, href);
            else if (/aliyundrive|alipan/.test(href)) add('阿里云盘', label, href);
            else if (/115\.com|115cdn/.test(href)) add('115网盘', label, href);
            else if (/^magnet:/.test(href)) add('磁力', label, href);
            else if (/^ed2k:/.test(href)) add('电驴', label, href);
        });
        for (const m of r.text.matchAll(/magnet:\?xt=urn:btih:[A-Za-z0-9]+[^"'\s<]*/g)) add('磁力', '磁力链接', m[0]);
        for (const m of r.text.matchAll(/https:\/\/pan\.baidu\.com\/s\/[A-Za-z0-9_-]+(?:\?pwd=[A-Za-z0-9]+)?/g)) add('百度网盘', '百度网盘', m[0]);
        for (const m of r.text.matchAll(/https:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9]+/g)) add('夸克网盘', '夸克网盘', m[0]);
        const from = [...groups.keys()];
        return {
            list: [vod(id, name, absUrl(host || HOSTS[0], pic), from.join('/'), {
                vod_content: cleanText($('.desc,.intro,.content,.myui-content__detail').first().text()).slice(0, 1000),
                vod_play_from: from.join('$$$') || '网盘',
                vod_play_url: from.map((g) => groups.get(g).join('#')).join('$$$') || `详情页$${(host || HOSTS[0])}/movie/index${id}.html`,
            })],
        };
    },
    async play(flag, id) {
        return { parse: 1, url: String(id) };
    },
};
