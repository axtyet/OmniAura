// 公共 HTTP 层: 统一 UA / 超时 / 多域名容错
import axios from 'axios';
import https from 'https';
import http from 'http';

export const UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
export const UA_PC =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// 本地开发环境可能有 http_proxy; 手机 App 内无此变量, 直连
import { HttpsProxyAgent } from 'https-proxy-agent';
function envProxyUrl() {
    try {
        return process.env.https_proxy || process.env.HTTPS_PROXY || process.env.http_proxy || '';
    } catch (e) {
        return '';
    }
}
const _proxyUrl = envProxyUrl();
const client = axios.create({
    ...(_proxyUrl
        ? { httpsAgent: new HttpsProxyAgent(_proxyUrl), httpAgent: new HttpsProxyAgent(_proxyUrl), proxy: false }
        : {
              httpsAgent: new https.Agent({ keepAlive: true, rejectUnauthorized: false }),
              httpAgent: new http.Agent({ keepAlive: true }),
          }),
    validateStatus: () => true,
    transformResponse: [(d) => d],
    responseType: 'arraybuffer',
    maxRedirects: 10,
});

export async function request(url, options = {}) {
    const method = (options.method || (options.data !== undefined ? 'POST' : 'GET')).toUpperCase();
    let data = options.data;
    const headers = Object.assign({ 'User-Agent': options.ua || UA }, options.headers || {});
    if (data && typeof data === 'object' && !(data instanceof Buffer)) {
        const ct = headers['Content-Type'] || headers['content-type'] || '';
        if (ct.includes('application/json')) {
            data = JSON.stringify(data);
        } else {
            data = new URLSearchParams(
                Object.entries(data).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])
            ).toString();
            if (!ct) headers['Content-Type'] = 'application/x-www-form-urlencoded';
        }
    }
    try {
        const res = await client.request({
            url,
            method,
            headers,
            data: method === 'GET' || method === 'HEAD' ? undefined : data,
            timeout: options.timeout || 15000,
            maxRedirects: options.redirect === false ? 0 : 10,
        });
        const buf = Buffer.from(res.data || []);
        const text = buf.toString(options.encoding || 'utf-8');
        return {
            code: res.status,
            text,
            headers: res.headers || {},
            url: res.request?.res?.responseUrl || url,
            ok: res.status >= 200 && res.status < 400 && text.length > 0,
        };
    } catch (e) {
        return { code: 0, text: '', headers: {}, url, ok: false, error: e.message };
    }
}

export async function getText(url, options = {}) {
    const r = await request(url, options);
    return r.text;
}

export async function getJson(url, options = {}) {
    const r = await request(url, options);
    try {
        return JSON.parse(r.text);
    } catch (e) {
        return null;
    }
}

// 多域名: 依次尝试, 返回第一个可用 host (缓存)
export function hostPicker(hosts) {
    let picked = null;
    return async function pick(path = '/') {
        if (picked) return picked;
        for (const h of hosts) {
            const base = h.replace(/\/$/, '');
            const r = await request(base + path, { timeout: 10000 });
            if (r.ok && !/人机验证|403 Forbidden|Just a moment/i.test(r.text.slice(0, 2000))) {
                picked = base;
                return picked;
            }
        }
        picked = hosts[0].replace(/\/$/, '');
        return picked;
    };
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

export function cleanText(s) {
    return String(s || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim();
}
