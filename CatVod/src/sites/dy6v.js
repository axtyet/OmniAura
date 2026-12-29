import * as cheerio from 'cheerio';
import { getPage } from '../lib/maccms.js';
import { request, absUrl, cleanText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'dy6v', name: '六维|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOSTS = ['https://www.6vdy.org', 'https://www.xb6v.com'];
let host = HOSTS[0];
const CLASSES = [
    ['dongzuopian', '动作片'], ['xijupian', '喜剧片'], ['aiqingpian', '爱情片'], ['kehuanpian', '科幻片'],
    ['kongbupian', '恐怖片'], ['juqingpian', '剧情片'], ['zhanzhengpian', '战争片'], ['jilupian', '纪录片'],
    ['donghuapian', '动画片'], ['dianshiju/guoju', '国产剧'], ['dianshiju/oumeiju', '欧美剧'],
    ['dianshiju/rihanju', '日韩剧'], ['ZongYi', '综艺'],
];

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/^\/(?:[A-Za-z]+\/){1,2}(\d+)\.html/) || href.match(/^https?:\/\/[^/]+(\/(?:[A-Za-z]+\/){1,2}\d+\.html)/);
        if (!m) return;
        const path = (m[1].startsWith('/') ? m[1] : href).split('#')[0];
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-original') || $img.attr('data-src') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(path);
        if (!old && name && name.length <= 80 && !/^\d+$/.test(name)) seen.set(path, vod(path, name, absUrl(host, pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(host, pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        let r = await getPage(host + '/');
        if (!r.ok) { host = HOSTS[1]; r = await getPage(host + '/'); }
        return { class: CLASSES.map(([type_id, type_name]) => ({ type_id, type_name })), list: parseList(r.text).slice(0, 60) };
    },
    async category(id, page = 1) {
        const r = await getPage(`${host}/${id}/${page > 1 ? `index_${page}.html` : ''}`);
        const list = parseList(r.text);
        let pagecount = page;
        for (const m of r.text.matchAll(/index_(\d+)\.html/g)) pagecount = Math.max(pagecount, Number(m[1]));
        return pageResult(list, page, pagecount, list.length);
    },
    async search(wd, page = 1) {
        // 帝国CMS搜索: POST 后 302 到 result/?searchid=, 需带回 Set-Cookie
        let html = '';
        try {
            const body = new URLSearchParams({ show: 'title', tempid: '1', tbname: 'article', mid: '1', dopost: 'search', keyboard: wd });
            const r1 = await fetch(host + '/e/search/so.php', {
                method: 'POST', redirect: 'manual',
                headers: { 'User-Agent': UA_PC, Referer: host + '/', 'Content-Type': 'application/x-www-form-urlencoded' },
                body, signal: AbortSignal.timeout(15000),
            });
            const cookie = (r1.headers.get('set-cookie') || '').split(';')[0];
            const loc = r1.headers.get('location');
            if (loc) {
                const r2 = await fetch(new URL(loc, host + '/e/search/so.php').href, {
                    headers: { 'User-Agent': UA_PC, Referer: host + '/', Cookie: cookie },
                    signal: AbortSignal.timeout(15000),
                });
                html = await r2.text();
            } else html = await r1.text();
        } catch (e) { html = ''; }
        const list = parseList(html).filter((v) => v.vod_name.includes(wd)).concat(parseList(html).filter((v) => !v.vod_name.includes(wd)));
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const path = String(id).startsWith('/') ? id : '/' + id;
        const r = await getPage(host + path);
        const $ = cheerio.load(r.text);
        const name = cleanText($('title').text()).replace(/-新版6v电影.*$/, '').trim() || cleanText($('h1').first().text());
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|loading/i.test(s) && !pic) pic = s;
        });
        const groups = new Map();
        const add = (g, label, url) => {
            if (!groups.has(g)) groups.set(g, []);
            const eps = groups.get(g);
            if (!eps.some((e) => e.endsWith('$' + url))) eps.push(`${label.replace(/\$/g, ' ').slice(0, 60)}$${url}`);
        };
        for (const m of r.text.matchAll(/magnet:\?xt=urn:btih:[A-Za-z0-9]+[^"'\s<]*/g)) {
            const dn = (m[0].match(/dn=([^&]+)/) || [])[1];
            add('磁力', dn ? decodeURIComponent(dn) : '磁力链接', m[0].replace(/&amp;/g, '&'));
        }
        for (const m of r.text.matchAll(/https:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9]+/g)) add('夸克网盘', '夸克网盘', m[0]);
        for (const m of r.text.matchAll(/https:\/\/pan\.baidu\.com\/s\/[A-Za-z0-9_-]+(?:\?pwd=[A-Za-z0-9]+)?/g)) add('百度网盘', '百度网盘', m[0]);
        for (const m of r.text.matchAll(/ed2k:\/\/[^"'\s<]+/g)) add('电驴', '电驴链接', m[0]);
        const from = [...groups.keys()];
        return {
            list: [vod(id, name, absUrl(host, pic), from.join('/'), {
                vod_content: cleanText($('#text,.content,.intro,article').first().text()).slice(0, 1000),
                vod_play_from: from.join('$$$') || '下载',
                vod_play_url: from.map((g) => groups.get(g).join('#')).join('$$$') || `详情页$${host}${path}`,
            })],
        };
    },
    async play(flag, id) {
        return { parse: 1, url: String(id) };
    },
};
