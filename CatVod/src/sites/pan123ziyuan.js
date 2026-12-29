// 盘迷|4K: 123分享社区 (Xiuno BBS), 游客可看短剧版列表/搜索/帖子正文;
// 网盘链接为回复可见, 游客详情如实提示需登录回复 (若本地存有站点 cookie 则带上请求)
import * as cheerio from 'cheerio';
import { request, cleanText, absUrl, extractPanLinks, cookieHint, playPan, UA_PC } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { vod, pageResult } from '../util/native.js';
import { storeGet } from '../lib/store.js';

export const meta = { key: 'pan123ziyuan', name: '盘迷|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const BASE = 'https://123panfx.com';
const CLASSES = [
    { type_id: '59', type_name: '短剧' },
    { type_id: '38', type_name: '公告' },
];

async function fetchPage(path) {
    const cookie = await storeGet('siteCookie/pan123ziyuan/cookie', '').catch(() => '');
    const r = await request(BASE + path, {
        ua: UA_PC,
        timeout: 20000,
        headers: { Referer: BASE + '/', ...(cookie ? { Cookie: cookie } : {}) },
    });
    return r.ok ? r.text : '';
}

function parseThreads(html) {
    const $ = cheerio.load(html || '');
    const seen = new Map();
    $('a[href*="thread-"]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/thread-(\d+)\.htm/);
        if (!m || href.includes('#')) return;
        const name = cleanText($(a).text());
        if (!name || name.length < 4 || /发帖|主题|回复/.test(name)) return;
        if (!seen.has(m[1])) seen.set(m[1], vod(m[1], name.slice(0, 90), '', '123分享'));
    });
    return [...seen.values()];
}

export const impl = {
    async init() {},
    async home() {
        const list = parseThreads(await fetchPage('/?forum-59.htm'));
        return { class: CLASSES, list: list.slice(0, 60) };
    },
    async category(id, page = 1) {
        const fid = CLASSES.some((c) => c.type_id === String(id)) ? String(id) : '59';
        const path = page > 1 ? `/?forum-${fid}-${page}.htm` : `/?forum-${fid}.htm`;
        const list = parseThreads(await fetchPage(path));
        return pageResult(list, page, list.length ? page + 1 : page, list.length);
    },
    async search(wd, page = 1) {
        const html = await fetchPage(`/?search-${encodeURIComponent(wd)}.htm`);
        const list = parseThreads(html);
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const html = await fetchPage(`/?thread-${String(id).replace(/\D/g, '')}.htm`);
        if (!html) return { list: [] };
        const $ = cheerio.load(html);
        if (/权限不足|无权访问/.test(html) && !$('.message').length)
            return {
                list: [
                    vod(id, '该帖游客无权查看', '', '需登录', {
                        vod_content: '该板块/帖子游客权限不足, 需登录 123分享社区账号后查看。',
                        vod_play_from: '',
                        vod_play_url: '',
                    }),
                ],
            };
        const name =
            cleanText($('h1,h2,.thread-title').first().text()) ||
            cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('.message img, .post img, article img').each((_, img) => {
            const s = $(img).attr('src') || $(img).attr('data-src') || '';
            if (s && !/avatar|logo|emoji|water/i.test(s) && !pic) pic = s;
        });
        const content = cleanText($('.message').first().text()).slice(0, 1500);
        const links = extractPanLinks(html);
        const hidden = /回复后再查看|回复可见|请先登录/.test(html);
        const hint = await cookieHint(links);
        return {
            list: [
                vod(id, name, absUrl(BASE, pic), links.length ? `${links.length}个网盘链接` : '链接回复可见', {
                    vod_content: [
                        content,
                        !links.length && hidden
                            ? '网盘链接为回复可见: 需登录 123分享社区并回复该帖后查看, 游客无法直接获取。'
                            : '',
                        hint,
                    ]
                        .filter(Boolean)
                        .join('\n'),
                    ...await expandPanPlayFields(links),
                }),
            ],
        };
    },
    play: playPan,
};
