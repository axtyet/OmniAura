// 通用 MacCMS (苹果CMS) 站点引擎: 自己实现的通用解析
// 覆盖常见 URL 形态: vodtype/vodshow/voddetail/vodplay/vodsearch 及 index.php/vod/... 形态
import * as cheerio from 'cheerio';
import { request, hostPicker, absUrl, cleanText, UA_PC } from './http.js';
import { vod, pageResult } from '../util/native.js';

export function extractItems($, base) {
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const $a = $(a);
        const href = $a.attr('href') || '';
        const m =
            href.match(/voddetail\/(\d+)(?:\.html|\/)?(?:$|[?#])/) ||
            href.match(/\/details?\/(\d+)\.html/) ||
            href.match(/vod\/detail\/id\/(\d+)/) ||
            href.match(/\/movie\/(\d+)\.html/) ||
            href.match(/\/video\/(\d+)\.html/) ||
            href.match(/\/play\/(\d+)\.html/);
        if (!m) return;
        const id = m[1];
        const $img = $a.find('img').first();
        let pic = $img.attr('data-original') || $img.attr('data-src') || $img.attr('src') || $a.attr('data-original') || $a.attr('data-src') || '';
        if (/loading|placeholder|nopic|blank/i.test(pic)) pic = $img.attr('data-original') || '';
        let name =
            $a.attr('title') ||
            $img.attr('alt') ||
            cleanText($a.find('.vod-name,.title,.name,h3,h4').first().text()) ||
            cleanText($a.text());
        name = name.replace(/\s*(HD|高清|更新至.*|全\d+集|第\d+集).*$/i, '').trim();
        if (!name || name.length > 60) {
            const old = seen.get(id);
            if (old && pic && !old.vod_pic) old.vod_pic = absUrl(base, pic);
            return;
        }
        // remarks: 同卡片内的备注元素
        let remarks = '';
        const $card = $a.closest('li,.module-item,.vodlist_item,.stui-vodlist__item,.item,.col,.card,div');
        if ($card.length) {
            remarks =
                cleanText(
                    $card
                        .find('.remarks,.module-item-note,.pic-text,.vod-remarks,.note,.score,.rating,.update,.status')
                        .first()
                        .text()
                ) || '';
        }
        if (!remarks) remarks = cleanText($a.find('.remarks,.note,.pic-text').first().text());
        const old = seen.get(id);
        if (!old) {
            seen.set(id, vod(id, name, absUrl(base, pic), remarks));
        } else {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(base, pic);
            if (remarks && !old.vod_remarks) old.vod_remarks = remarks;
            if (name.length > old.vod_name.length && old.vod_name.length < 2) old.vod_name = name;
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

export function extractClasses($) {
    const map = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const name = cleanText($(a).text());
        if (!name || name.length > 12) return;
        let m =
            href.match(/vodtype\/(\d+)\.html/) ||
            href.match(/vodshow\/(\d+)-/) ||
            href.match(/vod\/type\/id\/(\d+)/) ||
            href.match(/\/type\/(\d+)(?:-\d+)?\.html/) ||
            href.match(/\/category\/(\d+)\.html/) ||
            href.match(/\/channel\/(\d+)\.html/) ||
            href.match(/\/show\/(\d+)-/) ||
            href.match(/\/vodtype\/(\d+)\//);
        if (!m) return;
        if (/首页|排行|留言|专题|资讯|新闻|APP|下载/.test(name)) return;
        if (!map.has(m[1])) map.set(m[1], name);
    });
    return [...map.entries()].slice(0, 30).map(([type_id, type_name]) => ({ type_id, type_name }));
}

function pageCount($, html) {
    let max = 1;
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m =
            href.match(/(?:vodshow|show|vodsearch|search)\/[^/]*-(\d+)---\.html/) ||
            href.match(/(?:vodtype|channel|type)\/\d+-(\d+)\.html/) ||
            href.match(/page\/(\d+)/);
        if (m) max = Math.max(max, Math.min(10000, parseInt(m[1], 10)));
    });
    const total = html.match(/共\s*(\d+)\s*页/);
    if (total) max = Math.max(max, parseInt(total[1], 10));
    return max;
}

export function makeMacCMS(cfg) {
    const hosts = Array.isArray(cfg.hosts) ? cfg.hosts : [cfg.hosts];
    const pick = hostPicker(hosts);
    const ua = cfg.ua || UA_PC;
    let classesCache = null;

    async function fetch(path) {
        const base = await pick();
        const url = path.startsWith('http') ? path : base + path;
        const r = await request(url, { ua, headers: { Referer: base + '/' } });
        if (r.ok || typeof globalThis.fetch !== 'function') return { ...r, base };
        try {
            const fr = await globalThis.fetch(url, {
                headers: { 'User-Agent': ua, Referer: base + '/' },
                signal: AbortSignal.timeout(15000),
            });
            const text = await fr.text();
            return { code: fr.status, text, headers: {}, url: fr.url || url, ok: fr.status >= 200 && fr.status < 400 && text.length > 0, base };
        } catch (e) {
            return { ...r, base };
        }
    }

    function catPaths(id, page) {
        if (cfg.catPath) return [cfg.catPath(id, page)];
        return [
            `/vodshow/${id}--------${page}---.html`,
            `/vodtype/${id}-${page}.html`,
            `/show/${id}--------${page}---.html`,
            `/index.php/vod/show/id/${id}/page/${page}.html`,
            `/index.php/vod/type/id/${id}/page/${page}.html`,
            `/type/${id}-${page}.html`,
            `/vodtype/${id}.html`,
            `/channel/${id}-${page}.html`,
            `/channel/${id}.html`,
        ];
    }
    function detailPaths(id) {
        if (cfg.detailPath) return [cfg.detailPath(id)];
        if (/^https?:/.test(id) || String(id).startsWith('/')) return [id];
        return [`/voddetail/${id}.html`, `/detail/${id}.html`, `/details/${id}.html`, `/voddetail/${id}/`, `/index.php/vod/detail/id/${id}.html`];
    }
    function searchPaths(wd, page) {
        const w = encodeURIComponent(wd);
        if (cfg.searchPath) return [cfg.searchPath(w, page)];
        return [
            `/vodsearch/${w}----------${page}---.html`,
            `/index.php/vod/search/page/${page}/wd/${w}.html`,
            `/vodsearch/${w}-------------.html`,
            `/search/${w}/${page}.html`,
            `/search.html?wd=${w}`,
            `/search/${w}-------------.html`,
            `/search?k=${w}`,
            `/search?wd=${w}`,
        ];
    }

    async function listFrom(paths, page) {
        for (const p of paths) {
            const r = await fetch(p);
            if (!r.ok) continue;
            const $ = cheerio.load(r.text);
            const list = extractItems($, r.base);
            if (list.length) return pageResult(list, page, pageCount($, r.text), list.length);
        }
        return pageResult([], page, 1, 0);
    }

    return {
        async home() {
            const r = await fetch(cfg.homePath || '/');
            const $ = cheerio.load(r.text || '');
            const classes = cfg.classes || extractClasses($);
            classesCache = classes;
            const list = extractItems($, r.base).slice(0, 60);
            return { class: classes, list };
        },
        async category(id, page = 1) {
            return listFrom(catPaths(id, page), page);
        },
        async search(wd, page = 1) {
            if (cfg.searchToken) {
                const home = await fetch('/');
                const tok = (home.text.match(/name=["']t["']\s+value=["']([^"']+)["']/) || [])[1] || '';
                const w = encodeURIComponent(wd);
                return listFrom([`/search?k=${w}&t=${encodeURIComponent(tok)}`], page);
            }
            const r = await listFrom(searchPaths(wd, page), page);
            r.list.sort((x, y) => (y.vod_name.includes(wd) ? 1 : 0) - (x.vod_name.includes(wd) ? 1 : 0));
            return r;
        },
        async detail(id) {
            for (const p of detailPaths(String(id))) {
                const r = await fetch(p);
                if (!r.ok) continue;
                const $ = cheerio.load(r.text);
                const name =
                    cleanText($('h1').first().text()) ||
                    cleanText($('.vod-name,.title,.module-info-heading h1').first().text()) ||
                    cleanText($('title').text()).split(/[-_|]/)[0].trim();
                let pic = $('img[data-original],img[data-src]').first().attr('data-original') || '';
                if (!pic) {
                    $('img').each((_, img) => {
                        const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
                        if (s && !/logo|loading|icon/i.test(s) && !pic) pic = s;
                    });
                }
                const content = cleanText(
                    $('.vod-content,.module-info-introduction-content,.desc,.intro,.content,.sketch').first().text()
                );
                const metaText = cleanText($('body').text()).slice(0, 4000);
                const grab = (re) => {
                    const m = metaText.match(re);
                    return m ? m[1].trim().slice(0, 80) : '';
                };
                // 播放线路: 按 vodplay 链接的 sid 分组
                const lines = new Map();
                $('a[href*="vodplay"],a[href*="/play/"]').each((_, a) => {
                    const href = $(a).attr('href') || '';
                    const m = href.match(/vodplay\/(\d+)-(\d+)-(\d+)\.html/) || href.match(/\/play\/(\d+)-(\d+)-(\d+)\.html/) || href.match(/vod\/play\/id\/(\d+)\/sid\/(\d+)\/nid\/(\d+)/);
                    if (!m) return;
                    const sid = m[2];
                    const epName = cleanText($(a).text()) || `第${m[3]}集`;
                    if (!lines.has(sid)) lines.set(sid, []);
                    const eps = lines.get(sid);
                    const playId = absUrl(r.base, href);
                    if (!eps.some((e) => e.url === playId)) eps.push({ name: epName, url: playId, nid: Number(m[3]) });
                });
                // 线路名
                const lineNames = [];
                $('.module-tab-item,.tab-item,.play-source,.source-tab,[class*="tab"] span,[class*="tab"] a').each((_, el) => {
                    const t = cleanText($(el).text());
                    if (t && t.length <= 20 && !/首页|立即播放|^第\d+集$|排行榜|分类/.test(t) && !lineNames.includes(t)) lineNames.push(t);
                });
                const fromArr = [];
                const urlArr = [];
                let idx = 0;
                for (const [, eps] of [...lines.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
                    eps.sort((a, b) => a.nid - b.nid);
                    fromArr.push(lineNames[idx] || `线路${idx + 1}`);
                    urlArr.push(eps.map((e) => `${e.name}$${e.url}`).join('#'));
                    idx++;
                }
                if (!fromArr.length && p !== detailPaths(String(id)).slice(-1)[0]) continue;
                if (!fromArr.length && cfg.detailFallback) {
                    const fb = await cfg.detailFallback($, r);
                    if (fb) return fb;
                }
                return {
                    list: [
                        vod(id, name, absUrl(r.base, pic), grab(/状态[:：]\s*([^\s]+)/), {
                            vod_year: grab(/年份[:：]\s*(\d{4})/),
                            vod_area: grab(/地区[:：]\s*([^\s]+)/),
                            vod_actor: grab(/主演[:：]\s*(.+?)(?:导演|类型|年份|地区|状态|简介|$)/),
                            vod_director: grab(/导演[:：]\s*(.+?)(?:主演|类型|年份|地区|状态|简介|$)/),
                            vod_content: content,
                            vod_play_from: fromArr.join('$$$'),
                            vod_play_url: urlArr.join('$$$'),
                        }),
                    ],
                };
            }
            return { list: [] };
        },
        async play(flag, id) {
            const url = String(id);
            if (/\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url)) return { parse: 0, url };
            const r = await fetch(url);
            const html = r.text || '';
            // player_aaaa={...}
            let pm = null;
            const pStart = html.search(/player_\w+\s*=\s*\{/);
            if (pStart >= 0) {
                let i = html.indexOf('{', pStart), depth = 0, inStr = false, esc = false;
                for (let j = i; j < html.length; j++) {
                    const c = html[j];
                    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; }
                    else if (c === '"') inStr = true;
                    else if (c === '{') depth++;
                    else if (c === '}' && --depth === 0) { pm = [null, html.slice(i, j + 1)]; break; }
                }
            }
            if (pm) {
                try {
                    const obj = JSON.parse(pm[1].replace(/\/u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))));
                    let u = obj.url || '';
                    if (obj.encrypt === 1) u = decodeURIComponent(u);
                    else if (obj.encrypt === 2) u = decodeURIComponent(Buffer.from(u, 'base64').toString('utf-8'));
                    u = absUrl(r.base, u);
                    if (u) {
                        const direct = /\.m3u8(\?|$)/i.test(u) || /\.mp4(\?|$)/i.test(u);
                        if (!direct && /^https?:/.test(u)) {
                            const r2 = await fetch(u);
                            const m2 = (r2.text || '').replace(/\\\//g, '/').match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/);
                            if (m2) return { parse: 0, url: m2[0], header: { Referer: r.base + '/', 'User-Agent': ua } };
                        }
                        return { parse: direct ? 0 : 1, url: u, header: { Referer: r.base + '/', 'User-Agent': ua } };
                    }
                } catch (e) {}
            }
            const m3u8 = html.replace(/\\\//g, '/').match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/);
            if (m3u8) return { parse: 0, url: m3u8[0].replace(/\\\//g, '/'), header: { Referer: r.base + '/' } };
            const iframes = [...html.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]).filter((u) => !/googletagmanager|google-analytics|doubleclick/i.test(u));
            if (iframes.length) return { parse: 1, url: absUrl(r.base, iframes[0]) };
            return { parse: 1, url: absUrl(r.base, url) };
        },
    };
}

// 自定义站点复用: request 失败时回退 global fetch (部分站对 axios abort)
export async function getPage(url, ua = UA_PC) {
    const origin = (() => { try { return new URL(url).origin + '/'; } catch (e) { return url; } })();
    const r = await request(url, { ua, headers: { Referer: origin } });
    if (r.ok || typeof globalThis.fetch !== 'function') return r;
    try {
        const fr = await globalThis.fetch(url, { headers: { 'User-Agent': ua, Referer: origin }, signal: AbortSignal.timeout(15000) });
        const text = await fr.text();
        return { code: fr.status, text, headers: {}, url: fr.url || url, ok: fr.status >= 200 && fr.status < 400 && text.length > 0 };
    } catch (e) {
        return r;
    }
}
