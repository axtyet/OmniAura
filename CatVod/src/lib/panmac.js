// 网盘类 MacCMS 站引擎 + 多子站聚合 (自己实现, 基于站点公开网页结构)
// 这类站详情页正文里直接放阿里/夸克/百度等分享链接, 播放即打开网盘链接。
import * as cheerio from 'cheerio';
import { request, cleanText, absUrl, extractPanLinks, cookieHint, playPan, UA_PC } from './panhttp.js';
import { expandPanPlayFields } from './panplay.js';
import { vod, pageResult } from '../util/native.js';

function extractItems($, base) {
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const $a = $(a);
        const href = $a.attr('href') || '';
        const m = href.match(/vod\/detail\/id\/(\d+)\.html/) || href.match(/voddetail\/(\d+)\.html/);
        if (!m) return;
        const id = m[1];
        // 封面 img 常在卡片容器里而不在 <a> 内 (如玩偶子站), 先找 a 内, 再找卡片
        const $card0 = $a.closest('li,.module-item,.vodlist_item,.stui-vodlist__item,.item,.col,.card,div');
        let $img = $a.find('img').first();
        if (!$img.length && $card0.length) $img = $card0.find('img').first();
        let pic =
            $img.attr('data-original') || $img.attr('data-src') || $img.attr('data-lazy-src') || $img.attr('src') || '';
        if (/^data:image|loading|placeholder|nopic|blank|logo/i.test(pic))
            pic = $img.attr('data-original') || $img.attr('data-src') || '';
        let name =
            $a.attr('title') ||
            $img.attr('alt') ||
            cleanText($a.find('.vod-name,.title,.name,h3,h4').first().text()) ||
            cleanText($a.text());
        name = cleanText(name).replace(/\s*(HD|高清|更新至.*|全\d+集|第\d+集).*$/i, '').trim();
        const old = seen.get(id);
        if (!name || name.length > 80) {
            if (old && pic && !old.vod_pic) old.vod_pic = absUrl(base, pic);
            return;
        }
        let remarks = '';
        const $card = $a.closest('li,.module-item,.vodlist_item,.stui-vodlist__item,.item,.col,.card,div');
        if ($card.length)
            remarks = cleanText(
                $card.find('.remarks,.module-item-note,.pic-text,.vod-remarks,.note,.score,.update,.status').first().text()
            );
        if (!old) seen.set(id, vod(id, name, absUrl(base, pic), remarks));
        else {
            if (pic && !old.vod_pic) old.vod_pic = absUrl(base, pic);
            if (remarks && !old.vod_remarks) old.vod_remarks = remarks;
        }
    });
    return [...seen.values()].filter((v) => v.vod_name);
}

function extractClasses($) {
    const map = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/vod\/type\/id\/(\d+)\.html/) || href.match(/vodtype\/(\d+)\.html/);
        if (!m) return;
        const name = cleanText($(a).text());
        if (!name || name.length > 12 || /首页|排行|留言|专题|APP|下载/.test(name)) return;
        if (!map.has(m[1])) map.set(m[1], name);
    });
    return [...map.entries()].slice(0, 30).map(([type_id, type_name]) => ({ type_id, type_name }));
}

// 单个网盘 MacCMS 子站
export function makePanMac(cfg) {
    const hosts = (Array.isArray(cfg.hosts) ? cfg.hosts : [cfg.hosts]).map((h) => h.replace(/\/$/, ''));
    let picked = null;
    async function fetchPath(path, timeout = 15000) {
        const order = picked ? [picked] : hosts;
        const tryHost = async (base) => {
            const url = path.startsWith('http') ? path : base + path;
            const r = await request(url, { ua: UA_PC, timeout, headers: { Referer: base + '/' } });
            if (r.ok && !/Just a moment|人机验证/.test(r.text.slice(0, 1500))) return { ...r, base };
            throw Object.assign(new Error('bad host'), { code: r.code || 0 });
        };
        try {
            // 未选定域名时并行竞速, 避免死域名串行拖慢聚合搜索
            const r = order.length === 1 ? await tryHost(order[0]) : await Promise.any(order.map(tryHost));
            picked = r.base;
            return r;
        } catch (e) {
            if (picked && hosts.length > 1) {
                picked = null;
                return fetchPath(path, timeout);
            }
            const code = e && e.errors ? Math.max(0, ...e.errors.map((x) => x.code || 0)) : (e && e.code) || 0;
            return { code, text: '', ok: false, base: hosts[0], url: hosts[0] + path };
        }
    }
    async function listFrom(paths, page, timeout = 12000) {
        for (const p of paths) {
            const r = await fetchPath(p, timeout);
            if (!r.ok) { if (!r.code) break; continue; }
            const $ = cheerio.load(r.text);
            const list = extractItems($, r.base);
            if (list.length) return pageResult(list, page, page + (list.length >= 20 ? 1 : 0), list.length);
        }
        return pageResult([], page, 1, 0);
    }
    return {
        hosts,
        async home() {
            const r = await fetchPath('/', 12000);
            if (!r.ok) return { class: [], list: [] };
            const $ = cheerio.load(r.text);
            return { class: extractClasses($), list: extractItems($, r.base).slice(0, 60) };
        },
        async category(id, page = 1) {
            return listFrom(
                [
                    `/index.php/vod/show/id/${id}/page/${page}.html`,
                    `/index.php/vod/type/id/${id}.html`,
                    `/vodshow/${id}--------${page}---.html`,
                    `/vodtype/${id}-${page}.html`,
                ],
                page
            );
        },
        async search(wd, page = 1) {
            if (cfg.searchPost) {
                for (const base of picked ? [picked] : hosts) {
                    const r = await request(base + '/index.php/vod/search.html', {
                        method: 'POST', data: { wd }, ua: UA_PC, timeout: 15000,
                        headers: { Referer: base + '/' },
                    });
                    if (!r.ok) continue;
                    picked = base;
                    const list = extractItems(cheerio.load(r.text), base);
                    if (list.length) return pageResult(list, page, 1, list.length);
                }
                return pageResult([], page, 1, 0);
            }
            const w = encodeURIComponent(wd);
            return listFrom(
                [
                    `/index.php/vod/search/wd/${w}.html`,
                    `/index.php/vod/search.html?wd=${w}`,
                    `/index.php/vod/search/page/${page}/wd/${w}.html`,
                    `/vodsearch/${w}----------${page}---.html`,
                ],
                page,
                9000
            );
        },
        async detail(id) {
            const paths = /^https?:/.test(String(id))
                ? [String(id)]
                : [`/index.php/vod/detail/id/${id}.html`, `/voddetail/${id}.html`];
            for (const p of paths) {
                const r = await fetchPath(p);
                if (!r.ok) continue;
                const $ = cheerio.load(r.text);
                let name =
                    cleanText($('h1').first().text()) ||
                    cleanText($('title').text()).split(/[-_|]/)[0].replace(/详情介绍|在线观看|剧情介绍/g, '').trim();
                let pic = '';
                $('img').each((_, img) => {
                    const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
                    if (s && !/logo|loading|icon|qrcode/i.test(s) && !pic) pic = s;
                });
                const content = cleanText(
                    $('.vod-content,.module-info-introduction-content,.desc,.intro,.content,.sketch,.detail-content')
                        .first()
                        .text()
                ).slice(0, 1500);
                let links = extractPanLinks(r.text);
                if (cfg.typeFilter) {
                    const filtered = links.filter((l) => cfg.typeFilter.includes(l.type));
                    if (filtered.length) links = filtered;
                }
                let fields = await expandPanPlayFields(links);
                if (!links.length) {
                    // 无网盘链接时退回站内播放页链接
                    const eps = [];
                    $('a[href*="vod/play"]').each((_, a) => {
                        const href = $(a).attr('href') || '';
                        const epName = cleanText($(a).text()) || '播放';
                        const u = absUrl(r.base, href);
                        if (!eps.some((e) => e.url === u)) eps.push({ name: epName, url: u });
                    });
                    if (eps.length)
                        fields = {
                            vod_play_from: '站内播放',
                            vod_play_url: eps.map((e) => `${e.name}$${e.url}`).join('#'),
                        };
                }
                const hint = await cookieHint(links);
                return {
                    list: [
                        vod(id, name, absUrl(r.base, pic), links.length ? `${links.length}个网盘链接` : '', {
                            vod_content: [content, hint].filter(Boolean).join('\n'),
                            ...fields,
                        }),
                    ],
                };
            }
            return { list: [] };
        },
        play: playPan,
    };
}

// 雷鲸小站 (论坛型): 首页/分类帖子列表, 搜索需登录故用标题过滤兜底, 详情抓帖内网盘链接
export function makeLeijing(hosts) {
    const bases = hosts.map((h) => h.replace(/\/$/, ''));
    async function fetchPath(path) {
        for (const base of bases) {
            const r = await request(base + path, { ua: UA_PC, timeout: 6000, headers: { Referer: base + '/' } });
            if (r.ok && !/\/login/.test(r.url)) return { ...r, base };
        }
        return { code: 0, text: '', ok: false, base: bases[0] };
    }
    function threads($, base) {
        const seen = new Map();
        $('a[href*="thread?topicId="]').each((_, a) => {
            const href = $(a).attr('href') || '';
            const m = href.match(/topicId=(\d+)/);
            const name = cleanText($(a).text());
            if (!m || !name || name.length > 90 || seen.has(m[1])) return;
            seen.set(m[1], vod(m[1], name, '', '雷鲸'));
        });
        return [...seen.values()];
    }
    return {
        async home() {
            const r = await fetchPath('/', 12000);
            if (!r.ok) return { class: [], list: [] };
            const $ = cheerio.load(r.text);
            const classes = [];
            $('a[href*="tagId="]').each((_, a) => {
                const m = ($(a).attr('href') || '').match(/tagId=(\d+)/);
                const name = cleanText($(a).text());
                if (m && name && name.length <= 12 && /电影|剧集|电视剧|影视|原盘|动漫|动画|纪录|综艺|短剧|合集|蓝光|4K/i.test(name) && !classes.some((c) => c.type_id === m[1]))
                    classes.push({ type_id: m[1], type_name: name });
            });
            return { class: classes.slice(0, 25), list: threads($, r.base).slice(0, 60) };
        },
        async category(id, page = 1) {
            const r = await fetchPath(`/?tagId=${id}${page > 1 ? `&page=${page}` : ''}`);
            if (!r.ok) return pageResult([], page, 1, 0);
            const list = threads(cheerio.load(r.text), r.base);
            return pageResult(list, page, page + 1, list.length);
        },
        async search(wd, page = 1) {
            // 站内搜索需登录: 扫首页+电影/剧集分类帖子标题过滤 (如实兜底, 非全站搜索)
            const pages = ['/', '/?tagId=42204681950354', '/?tagId=42204684250355'];
            const seen = new Map();
            for (const p of pages) {
                const r = await fetchPath(p);
                if (!r.ok) continue;
                for (const v of threads(cheerio.load(r.text), r.base))
                    if (v.vod_name.includes(wd)) seen.set(v.vod_id, v);
            }
            return pageResult([...seen.values()], page, 1, seen.size);
        },
        async detail(id) {
            const r = await fetchPath(`/thread?topicId=${id}`);
            if (!r.ok) return { list: [] };
            const $ = cheerio.load(r.text);
            const name = cleanText($('title').text()).split('-')[0].trim();
            const links = extractPanLinks(r.text);
            const hint = await cookieHint(links);
            const hidden = /内容已被隐藏|登录后|积分购买/.test(r.text);
            return {
                list: [
                    vod(id, name, '', links.length ? `${links.length}个网盘链接` : '链接可能需登录可见', {
                        vod_content: [hidden ? '部分内容被站方隐藏, 可能需登录/积分后可见。' : '', hint]
                            .filter(Boolean)
                            .join('\n'),
                        ...await expandPanPlayFields(links),
                    }),
                ],
            };
        },
        play: playPan,
    };
}

// 多子站聚合: home 分类=子站, category=子站列表, search 并行合并, detail 按子站前缀路由
// subs: [{key,name,engine}]  vod_id 形如 subKey:原始id
// opts.twoLevel: 两行分类, 一级 class=全部+子站, 二级 filters=子站自身分类 (全部的二级为子站切换)
export function makePanAggregate(subs, opts = {}) {
    const byKey = Object.fromEntries(subs.map((s) => [s.key, s]));
    const tag = (sub, list) =>
        (list || []).map((v) => ({ ...v, vod_id: `${sub.key}:${v.vod_id}`, vod_remarks: v.vod_remarks || sub.name }));
    if (!opts.twoLevel) {
        return {
            async home() {
                const classes = subs.map((s) => ({ type_id: s.key, type_name: s.name }));
                for (const s of subs) {
                    try {
                        const h = await s.engine.home();
                        if (h.list && h.list.length) return { class: classes, list: tag(s, h.list).slice(0, 60) };
                    } catch (e) {}
                }
                return { class: classes, list: [] };
            },
            async category(id, page = 1) {
                const sub = byKey[id] || subs[0];
                const h = await sub.engine.home().catch(() => ({ class: [], list: [] }));
                if (page > 1 || !(h.list || []).length) {
                    const firstClass = (h.class || [])[0];
                    if (firstClass && sub.engine.category) {
                        const c = await sub.engine.category(firstClass.type_id, page).catch(() => null);
                        if (c && c.list.length) return { ...c, list: tag(sub, c.list) };
                    }
                }
                return pageResult(tag(sub, h.list || []), page, page + 1, (h.list || []).length);
            },
            search: aggregateSearch,
            detail: aggregateDetail,
            play: playPan,
        };
    }
    // ---- 二级分类模式 ----
    const homeCache = new Map(); // subKey -> {ts, class, list}
    const CACHE_TTL = 10 * 60 * 1000;
    const withTimeout = (p, ms, fallback) =>
        Promise.race([
            Promise.resolve(p).catch(() => fallback),
            new Promise((r) => setTimeout(() => r(fallback), ms)),
        ]);
    async function subHome(sub, timeout = 6000) {
        const cached = homeCache.get(sub.key);
        if (cached && Date.now() - cached.ts < (cached.list.length ? CACHE_TTL : 2 * 60 * 1000)) return cached;
        const h = await withTimeout(sub.engine.home(), timeout, null);
        if (h && ((h.list || []).length || (h.class || []).length)) {
            const entry = { ts: Date.now(), class: h.class || [], list: h.list || [] };
            homeCache.set(sub.key, entry);
            return entry;
        }
        // 抓取失败降级: 用旧缓存, 没有则空并负缓存 (不整站报错, 不反复重试死域名)
        if (cached && cached.list.length) return cached;
        const empty = { ts: Date.now(), class: (cached && cached.class) || [], list: [] };
        homeCache.set(sub.key, empty);
        return empty;
    }
    // 各子站列表交错合并 (聚合推荐), 同名去重
    function mergeLists(pairs, limit = 60) {
        const seen = new Set();
        const out = [];
        const maxLen = Math.max(0, ...pairs.map((p) => p.list.length));
        for (const picOnly of [true, false]) {
        for (let i = 0; i < maxLen && out.length < limit; i++) {
            for (const { sub, list } of pairs) {
                const v = list[i];
                if (!v || seen.has(v.vod_name) || (picOnly && !v.vod_pic)) continue;
                seen.add(v.vod_name);
                out.push(...tag(sub, [v]));
                if (out.length >= limit) break;
            }
        }
        }
        return out;
    }
    async function aggregateList(page) {
        if (page <= 1) {
            const homes = await Promise.all(subs.map(async (s) => ({ sub: s, list: (await subHome(s)).list })));
            return mergeLists(homes);
        }
        // 翻页: 各子站用其第一个分类取该页, 并行合并
        const pairs = await Promise.all(
            subs.map(async (s) => {
                const h = await subHome(s);
                const firstClass = (h.class || [])[0];
                if (!firstClass || !s.engine.category) return { sub: s, list: [] };
                const c = await withTimeout(s.engine.category(firstClass.type_id, page), 7000, null);
                return { sub: s, list: (c && c.list) || [] };
            })
        );
        return mergeLists(pairs);
    }
    async function subCategory(sub, cat, page) {
        if (cat && sub.engine.category) {
            const c = await withTimeout(sub.engine.category(cat, page), 8000, null);
            if (c && (c.list || []).length) return { ...c, list: tag(sub, c.list) };
            // 分类抓取失败降级为子站默认列表
            const h = await subHome(sub);
            return pageResult(tag(sub, h.list || []), page, page, (h.list || []).length);
        }
        const h = await subHome(sub);
        if (page > 1 || !(h.list || []).length) {
            const firstClass = (h.class || [])[0];
            if (firstClass && sub.engine.category) {
                const c = await withTimeout(sub.engine.category(firstClass.type_id, page), 12000, null);
                if (c && (c.list || []).length) return { ...c, list: tag(sub, c.list) };
            }
        }
        return pageResult(tag(sub, h.list || []), page, page + 1, (h.list || []).length);
    }
    return {
        async home() {
            const homes = await Promise.all(subs.map(async (s) => ({ sub: s, home: await subHome(s) })));
            // 两行分类: 一级 class=全部+子站, 二级走 filters (App 在一级栏下渲染第二行)
            // filters 标准结构: {classId: [{key, name, value: [{n, v}]}]}, category 以 filters.cat/sub 回传
            const classes = [{ type_id: 'all', type_name: '全部' }, ...subs.map((s) => ({ type_id: s.key, type_name: s.name }))];
            const filters = {
                all: [{
                    key: 'sub',
                    name: '子站',
                    value: [{ n: '全部', v: '' }, ...subs.map((s) => ({ n: s.name, v: s.key }))],
                }],
            };
            for (const { sub, home } of homes) {
                const seen = new Set();
                const value = [{ n: '全部', v: '' }];
                for (const c of home.class || []) {
                    if (!c.type_id || !c.type_name || seen.has(String(c.type_id))) continue;
                    seen.add(String(c.type_id));
                    value.push({ n: c.type_name, v: String(c.type_id) });
                }
                // 死子站抓不到分类, 二级仅「全部」
                filters[sub.key] = [{ key: 'cat', name: '分类', value }];
            }
            const list = mergeLists(homes.map(({ sub, home }) => ({ sub, list: home.list || [] })));
            return { class: classes, filters, list };
        },
        async category(id, page = 1, filters = {}) {
            const f = filters && typeof filters === 'object' ? filters : {};
            const m = String(id).match(/^([a-z0-9]+)~(.+)$/i);
            if (m && byKey[m[1]]) return subCategory(byKey[m[1]], m[2], page);
            if (id === 'all' || !byKey[id]) {
                if (f.sub && byKey[f.sub]) return subCategory(byKey[f.sub], f.cat || '', page);
                const list = await aggregateList(page);
                return pageResult(list, page, page + (list.length >= 20 ? 1 : 0), list.length);
            }
            return subCategory(byKey[id], f.cat || f.class || f.type || '', page);
        },
        search: aggregateSearch,
        detail: aggregateDetail,
        play: playPan,
    };
    async function aggregateSearch(wd, page = 1) {
        const results = await Promise.allSettled(
            subs.map(async (s) => {
                const r = opts.twoLevel
                    ? await withTimeout(s.engine.search(wd, page), 8000, null)
                    : await s.engine.search(wd, page);
                return tag(s, (r && r.list) || []);
            })
        );
        const seen = new Set();
        const list = [];
        for (const r of results) {
            if (r.status !== 'fulfilled') continue;
            for (const v of r.value) {
                const k = v.vod_name + '|' + v.vod_id.split(':')[0];
                if (!seen.has(k)) {
                    seen.add(k);
                    list.push(v);
                }
            }
        }
        return pageResult(list.slice(0, 100), page, 1, list.length);
    }
    async function aggregateDetail(id) {
        const m = String(id).match(/^([a-z0-9]+):(.+)$/i);
        if (!m || !byKey[m[1]]) return { list: [] };
        const d = await byKey[m[1]].engine.detail(m[2]);
        return { list: tag(byKey[m[1]], d.list || []) };
    }
}
