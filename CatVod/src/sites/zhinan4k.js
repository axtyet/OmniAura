// 原盘|4K: 4K指南 (WordPress onenav 主题), 详情页含夸克等网盘分享链接, 游客可看
import * as cheerio from 'cheerio';
import { request, cleanText, absUrl, extractPanLinks, cookieHint, playPan, UA_PC } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'zhinan4k', name: '原盘|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const HOSTS = ['https://4kzn.com', 'https://4kzn.cc'];
const CLASSES = [
    { type_id: 'zuixin', type_name: '最新' },
    { type_id: 'dianying', type_name: '电影' },
    { type_id: 'juji', type_name: '剧集' },
    { type_id: 'top250', type_name: 'TOP250' },
    { type_id: 'xiliehj', type_name: '系列合集' },
];
let base = HOSTS[0];

async function fetchPage(path) {
    for (const h of [base, ...HOSTS.filter((x) => x !== base)]) {
        const r = await request(h + path, { ua: UA_PC, timeout: 20000, headers: { Referer: h + '/' } });
        if (r.ok) {
            base = h;
            return r.text;
        }
    }
    return '';
}

function parseList(html) {
    const $ = cheerio.load(html || '');
    const seen = new Map();
    $('a[href*="/book/"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/book\/(\d+)\.html/);
        if (!m) return;
        const $img = $(a).find('img').first();
        let pic = $img.attr('data-src') || $img.attr('src') || '';
        if (/t1\.svg|gravatar|dalogo|logo/i.test(pic)) pic = $img.attr('data-src') || '';
        const name = cleanText($(a).attr('title') || $img.attr('alt') || $(a).text());
        const old = seen.get(m[1]);
        if (!old) {
            if (name) seen.set(m[1], vod(m[1], name, absUrl(base, pic), ''));
        } else {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(base, pic);
            if (name && !old.vod_name) old.vod_name = name;
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

export const impl = {
    async init() {},
    async home() {
        const html = await fetchPage('/books/zuixin');
        return { class: CLASSES, list: parseList(html).slice(0, 60) };
    },
    async category(id, page = 1) {
        const slug = CLASSES.some((c) => c.type_id === id) ? id : 'zuixin';
        const path = page > 1 ? `/books/${slug}/page/${page}` : `/books/${slug}`;
        const list = parseList(await fetchPage(path));
        return pageResult(list, page, list.length ? page + 1 : page, list.length);
    },
    async search(wd, page = 1) {
        const path = `/?s=${encodeURIComponent(wd)}&post_type=books${page > 1 ? `&paged=${page}` : ''}`;
        const list = parseList(await fetchPage(path));
        return pageResult(list, page, list.length >= 20 ? page + 1 : page, list.length);
    },
    async detail(id) {
        const html = await fetchPage(`/book/${String(id).replace(/\D/g, '')}.html`);
        if (!html) return { list: [] };
        const $ = cheerio.load(html);
        const name =
            cleanText($('h1').first().text()) ||
            cleanText($('title').text()).split('|')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/t1\.svg|gravatar|dalogo|logo|qrcode/i.test(s) && !pic) pic = s;
        });
        const bodyText = cleanText($('body').text());
        const grab = (re) => (bodyText.match(re) || [])[1]?.trim().slice(0, 100) || '';
        const links = extractPanLinks(html);
        const hint = await cookieHint(links);
        return {
            list: [
                vod(id, name, absUrl(base, pic), links.length ? `${links.length}个网盘链接` : '未找到网盘链接', {
                    vod_actor: grab(/主演[:：]\s*(.+?)(?:类型|制片|语言|上映|$)/),
                    vod_director: grab(/导演[:：]\s*(.+?)(?:主演|类型|$)/),
                    vod_content: [grab(/剧情简介\s*(.+?)(?:相关|暂无评论|网盘链接|$)/), hint]
                        .filter(Boolean)
                        .join('\n'),
                    ...await expandPanPlayFields(links),
                }),
            ],
        };
    },
    play: playPan,
};
