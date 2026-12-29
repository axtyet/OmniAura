// 网盘/聚合批次专用 HTTP 层 (自己实现)
// 用全局 fetch: 本机开发走环境代理 (NODE_USE_ENV_PROXY), App 内直连;
// 公共 http.js 的 axios+HttpsProxyAgent 在本机代理下会 socket hang up, 故本批次不依赖它。
import { getPanCookie } from './store.js';

export const UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export const UA_PC =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export async function request(url, options = {}) {
    const method = (options.method || (options.data !== undefined ? 'POST' : 'GET')).toUpperCase();
    const headers = Object.assign({ 'User-Agent': options.ua || UA_PC, Accept: '*/*' }, options.headers || {});
    let body;
    if (method !== 'GET' && method !== 'HEAD' && options.data !== undefined) {
        if (typeof options.data === 'string') body = options.data;
        else if (headers['Content-Type'] && headers['Content-Type'].includes('application/json'))
            body = JSON.stringify(options.data);
        else {
            body = new URLSearchParams(
                Object.entries(options.data).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])
            ).toString();
            if (!headers['Content-Type']) headers['Content-Type'] = 'application/x-www-form-urlencoded';
        }
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), options.timeout || 15000);
    try {
        const res = await fetch(url, { method, headers, body, redirect: 'follow', signal: ctrl.signal });
        const text = await res.text();
        return {
            code: res.status,
            text,
            url: res.url || url,
            ok: res.status >= 200 && res.status < 400 && text.length > 0,
            headers: Object.fromEntries(res.headers.entries()),
        };
    } catch (e) {
        return { code: 0, text: '', url, ok: false, error: e.message, headers: {} };
    } finally {
        clearTimeout(timer);
    }
}

export async function getText(url, options = {}) {
    return (await request(url, options)).text;
}
export async function getJson(url, options = {}) {
    const r = await request(url, options);
    try {
        return JSON.parse(r.text);
    } catch (e) {
        return null;
    }
}

export function cleanText(s) {
    return String(s || '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

export function absUrl(base, u) {
    if (!u) return '';
    u = String(u).trim();
    if (!u) return '';
    if (u.startsWith('//')) return 'https:' + u;
    try {
        return new URL(u, base.endsWith('/') ? base : base + '/').href;
    } catch (e) {
        return u;
    }
}

// 网盘分享链接识别: type 与配置中心 pan 字段对应 (ali/quark/uc/115/baidu/tianyi/123/pikpak/xunlei)
export const PAN_DEFS = [
    { type: 'ali', label: '阿里云盘', re: /https?:\/\/(?:www\.)?(?:alipan\.com|aliyundrive\.com)\/s\/[A-Za-z0-9]+(?:\?[^"'\s<>]*)?/g },
    { type: 'quark', label: '夸克网盘', re: /https?:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9]+(?:\?[^"'\s<>]*)?/g },
    { type: 'uc', label: 'UC网盘', re: /https?:\/\/drive\.uc\.cn\/s\/[A-Za-z0-9]+(?:\?[^"'\s<>]*)?/g },
    { type: '115', label: '115网盘', re: /https?:\/\/(?:115\.com|115cdn\.com|anxia\.com)\/s\/[A-Za-z0-9]+(?:\?[^"'\s<>]*)?/g },
    { type: 'baidu', label: '百度网盘', re: /https?:\/\/pan\.baidu\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'\s<>]*)?/g },
    { type: 'tianyi', label: '天翼云盘', re: /https?:\/\/cloud\.189\.cn\/(?:t\/[A-Za-z0-9]+|web\/share\?[^"'\s<>]+)/g },
    { type: '123', label: '123网盘', re: /https?:\/\/(?:www\.)?(?:123pan\.com|123684\.com|123912\.com|123865\.com|123pan\.cn)\/s\/[A-Za-z0-9_-]+(?:\?[^"'\s<>]*)?/g },
    { type: 'guangya', label: '光鸭云盘', re: /https?:\/\/(?:www\.)?guangyapan\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'\s<>]*)?/g },
    { type: 'pikpak', label: 'PikPak', re: /https?:\/\/mypikpak\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'\s<>]*)?/g },
    { type: 'xunlei', label: '迅雷云盘', re: /https?:\/\/pan\.xunlei\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'\s<>]*)?/g },
    { type: 'mobile', label: '移动云盘', re: /https?:\/\/(?:yun\.139\.com|caiyun\.139\.com)\/[^"'\s<>]+/g },
];

export function panTypeOf(url) {
    for (const d of PAN_DEFS) {
        d.re.lastIndex = 0;
        if (d.re.test(String(url || ''))) return d;
    }
    return { type: 'other', label: '网盘' };
}

// 从 HTML/文本里提取去重后的网盘链接 [{type,label,url}]
export function extractPanLinks(text) {
    const src = String(text || '').replace(/&amp;/g, '&').replace(/\\\//g, '/');
    const seen = new Set();
    const out = [];
    for (const d of PAN_DEFS) {
        d.re.lastIndex = 0;
        let m;
        while ((m = d.re.exec(src))) {
            const url = m[0].replace(/[)\]】」，。；、]+$/, '');
            if (seen.has(url)) continue;
            seen.add(url);
            out.push({ type: d.type, label: d.label, url });
        }
    }
    return out;
}

// 按网盘类型分组 -> CatVod vod_play_from / vod_play_url
export function panPlayFields(links) {
    const groups = new Map();
    for (const l of links || []) {
        if (!groups.has(l.label)) groups.set(l.label, []);
        groups.get(l.label).push(l);
    }
    const from = [];
    const urls = [];
    for (const [label, arr] of groups) {
        from.push(label);
        urls.push(arr.map((l, i) => `${arr.length > 1 ? '链接' + (i + 1) : '打开链接'}$${l.url}`).join('#'));
    }
    return { vod_play_from: from.join('$$$'), vod_play_url: urls.join('$$$') };
}

// 读配置中心网盘 cookie, 只提示填没填 (绝不回显值)
export async function cookieHint(links) {
    const types = [...new Set((links || []).map((l) => l.type))].filter((t) =>
        ['ali', 'quark', 'uc', '115', 'baidu', 'tianyi', '123', 'pikpak', 'xunlei'].includes(t)
    );
    if (!types.length) return '';
    const parts = [];
    for (const t of types) {
        const v = await getPanCookie(t).catch(() => '');
        const label = (PAN_DEFS.find((d) => d.type === t) || {}).label || t;
        parts.push(v ? `${label}已填凭据` : `${label}未填凭据(配置中心填写后可转存/播放)`);
    }
    return parts.join('；');
}

// 网盘链接播放: 用配置中心凭据解析成直链 (lib/panplay.js); 直链 parse:0
export async function playPan(flag, id) {
    const url = String(id || '');
    if (/\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url)) return { parse: 0, url };
    const { resolvePanPlay } = await import('./panplay.js');
    return resolvePanPlay(flag, id);
}
