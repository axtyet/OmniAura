// 片库|4K: SSR 影视站, 首页/分类 /show?kind=, 详情 /work/<id> 内嵌线路 JSON,
// 播放页 /play/<work>/<line>/<ep> 内含 m3u8 或官方站链接。
// 站内搜索有人机验证, search 先试 /search, 被验证拦截时扫首页+分类列表按标题过滤 (如实兜底)。
import * as cheerio from 'cheerio';
import { request, cleanText, absUrl, playPan, UA_PC } from '../lib/panhttp.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'pianku', name: '片库|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const BASE = 'https://4k01.pianku.online';
const KINDS = ['电影', '电视剧', '动漫', '综艺', '普通短剧', 'AI漫剧', '漫剧', '纪录片'];
const CLASSES = KINDS.map((k) => ({ type_id: k, type_name: k }));

async function fetchPage(path) {
    const r = await request(BASE + path, { ua: UA_PC, timeout: 20000, headers: { Referer: BASE + '/' } });
    return r.ok ? r.text : '';
}

function parseList(html) {
    const $ = cheerio.load(html || '');
    const seen = new Map();
    $('a[href^="/work/"]').each((_, a) => {
        const m = ($(a).attr('href') || '').match(/^\/work\/(\d+)$/);
        if (!m) return;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-poster-origin') || $img.attr('src') || '';
        const name =
            cleanText($(a).find('.title,h4,h3').first().text()) ||
            cleanText($img.attr('alt') || '');
        const remarks = cleanText($(a).find('.remarks').first().text());
        const old = seen.get(m[1]);
        if (!old) {
            if (name) seen.set(m[1], vod(m[1], name, absUrl(BASE, pic), remarks));
        } else {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(BASE, pic);
            if (remarks && !old.vod_remarks) old.vod_remarks = remarks;
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

export const impl = {
    async init() {},
    async home() {
        const list = parseList(await fetchPage('/'));
        return { class: CLASSES, list: list.slice(0, 60) };
    },
    async category(id, page = 1) {
        const kind = KINDS.includes(id) ? id : '电影';
        const html = await fetchPage(`/show?kind=${encodeURIComponent(kind)}${page > 1 ? `&page=${page}` : ''}`);
        const list = parseList(html);
        return pageResult(list, page, list.length ? page + 1 : page, list.length);
    },
    async search(wd, page = 1) {
        const html = await fetchPage(`/search?q=${encodeURIComponent(wd)}`);
        if (html && !/安全验证|human-gate/.test(html)) {
            const list = parseList(html);
            if (list.length) return pageResult(list, page, 1, list.length);
        }
        // 人机验证拦截: 扫首页 + 各分类第一页按标题过滤
        const pages = ['/', ...KINDS.slice(0, 4).map((k) => `/show?kind=${encodeURIComponent(k)}`)];
        const seen = new Map();
        for (const p of pages) {
            for (const v of parseList(await fetchPage(p)))
                if (v.vod_name.includes(wd)) seen.set(v.vod_id, v);
        }
        return pageResult([...seen.values()], page, 1, seen.size);
    },
    async detail(id) {
        const html = await fetchPage(`/work/${String(id).replace(/\D/g, '')}`);
        if (!html) return { list: [] };
        const $ = cheerio.load(html);
        const name = cleanText($('title').text()).replace(/\s*\(\d{4}\)\s*-\s*片库$/, '').trim();
        const workJson = (html.match(/\{"cover_url"[^<]*?\}/) || [])[0];
        let pic = '';
        let remarks = '';
        try {
            const w = JSON.parse(workJson || '{}');
            pic = w.cover_url || '';
            remarks = w.remarks || '';
        } catch (e) {}
        if (!pic) pic = $('img').first().attr('src') || '';
        const bodyText = cleanText($('body').text());
        const grab = (re) => (bodyText.match(re) || [])[1]?.trim().slice(0, 120) || '';
        // 线路: 内嵌 JSON 的 lines + ep_runs 生成集数, 播放 id 为站内 /play 路径
        let lines = [];
        const lineJson = (html.match(/\{"epIdx"[\s\S]*?\}(?=<\/script>)/) || [])[0];
        try {
            lines = JSON.parse(lineJson || '{}').lines || [];
        } catch (e) {}
        const from = [];
        const urls = [];
        // 非官方线路 (可直出 m3u8) 排前面
        for (const line of [...lines].sort((a, b) => (a.official ? 1 : 0) - (b.official ? 1 : 0))) {
            const eps = [];
            for (const run of line.ep_runs || []) {
                const [pre, start, end, suf] = run;
                for (let i = start; i <= Math.min(end, start + 300); i++)
                    eps.push(`${pre}${i}${suf}$/play/${id}/${line.line_id}/${i}`);
            }
            if (!eps.length) eps.push(`播放$/play/${id}/${line.line_id}/1`);
            from.push(line.label || line.base_name || '线路');
            urls.push(eps.join('#'));
        }
        if (!from.length) {
            from.push('站内播放');
            urls.push(`播放$/play/${id}`);
        }
        return {
            list: [
                vod(id, name, absUrl(BASE, pic), remarks, {
                    vod_year: grab(/年份[:：]\s*(\d{4})/),
                    vod_area: grab(/地区[:：]\s*([^\s]+)/),
                    vod_actor: grab(/主演[:：]\s*(.+?)(?:剧情简介|$)/),
                    vod_director: grab(/导演[:：]\s*(.+?)(?:主演|剧情简介|$)/),
                    vod_content: grab(/剧情简介\s*(.+?)(?:播放收藏|已选|$)/),
                    vod_play_from: from.join('$$$'),
                    vod_play_url: urls.join('$$$'),
                }),
            ],
        };
    },
    async play(flag, id) {
        const path = String(id || '');
        if (/^https?:/.test(path)) return playPan(flag, path);
        const html = await fetchPage(path.startsWith('/') ? path : '/' + path);
        if (!html) return { parse: 1, url: absUrl(BASE, path) };
        const m3u8 = (html.match(/https?:\/\/[^\s"'<>\\]+\.m3u8[^\s"'<>\\]*/) || [])[0];
        if (m3u8) return { parse: 0, url: m3u8 };
        const official = (html.match(/https?:\/\/(?:www\.)?(?:iqiyi\.com|v\.qq\.com|youku\.com|mgtv\.com|bilibili\.com)[^\s"'<>\\]*/) || [])[0];
        if (official) return { parse: 1, url: official };
        return { parse: 1, url: absUrl(BASE, path) };
    },
};
