// quickjs 猫源全局环境适配: req / pdfa / pdfh / pd / local / CryptoJS 等
import axios from 'axios';
import https from 'https';
import http from 'http';
import CryptoJS from 'crypto-js';
import * as cheerio from 'cheerio';
import { jsoup, jsonpath } from './htmlParser.js';

const client = axios.create({
    httpsAgent: new https.Agent({ keepAlive: true, rejectUnauthorized: false }),
    httpAgent: new http.Agent({ keepAlive: true }),
    validateStatus: () => true,
    transformResponse: [(d) => d],
    responseType: 'arraybuffer',
    maxRedirects: 10,
});

// quickjs req(url, {method, headers, data/body, timeout, buffer, redirect})
// 返回 {content, headers, code}
async function req(url, options = {}) {
    if (!url) return { content: '', headers: {}, code: 0 };
    const opts = options || {};
    const method = (opts.method || (opts.data || opts.body ? 'POST' : 'GET')).toUpperCase();
    let data = opts.data !== undefined ? opts.data : opts.body;
    const headers = Object.assign({}, opts.headers || {});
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
            timeout: opts.timeout || 15000,
            maxRedirects: opts.redirect === false || opts.redirect === 0 ? 0 : 10,
        });
        const buf = Buffer.from(res.data || []);
        let content;
        if (opts.buffer === 2 || opts.toBase64) {
            content = buf.toString('base64');
        } else {
            content = buf.toString('utf-8');
        }
        return { content, headers: res.headers || {}, code: res.status, url: res.request?.res?.responseUrl || url };
    } catch (e) {
        return { content: '', headers: e.response?.headers || {}, code: e.response?.status || 0, error: e.message };
    }
}

const jsp = new jsoup('');
const pdfa = (html, parse) => jsp.pdfa(html, parse);
const pdfh = (html, parse, baseUrl) => jsp.pdfh(html, parse, baseUrl || '');
const pd = (html, parse, baseUrl) => jsp.pd(html, parse, baseUrl || '');

const _store = new Map();
const local = {
    get(storage, key) {
        const v = _store.get(storage + ':' + key);
        return v === undefined ? '' : v;
    },
    set(storage, key, val) {
        _store.set(storage + ':' + key, val);
    },
    delete(storage, key) {
        _store.delete(storage + ':' + key);
    },
};

let installed = false;
export function installCatEnv() {
    if (installed) return;
    installed = true;
    const g = globalThis;
    g.req = req;
    g.http = req;
    g.pdfa = pdfa;
    g.pdfh = pdfh;
    g.pd = pd;
    g._pdfa = pdfa;
    g._pdfh = pdfh;
    g._pd = pd;
    g.jsp = jsp;
    g.jsoup = jsoup;
    g.jsonpath = jsonpath;
    g.pdfl = (html, parse, t, u, k) => jsp.pdfl(html, parse, t, u, k);
    g.pq = (html) => jsp.pq(html);
    g.pjfh = (html, parse, add) => jsp.pjfh(html, parse, add);
    g.pj = (html, parse) => jsp.pj(html, parse);
    g.pjfa = (html, parse) => jsp.pjfa(html, parse);
    if (!Object.getOwnPropertyDescriptor(String.prototype, 'parseX')) {
        Object.defineProperty(String.prototype, 'parseX', {
            get() {
                try {
                    return JSON.parse(this);
                } catch (e) {
                    return this.startsWith('[') ? [] : {};
                }
            },
            configurable: true,
        });
    }
    g.BaseSpider = class BaseSpider {
        constructor() {
            this.home = this.homeContent;
            this.category = this.categoryContent;
            this.search = this.searchContent;
            this.play = this.playerContent;
            this.homeVod = this.homeVideoContent;
            this.proxy = this.localProxy;
        }
        async fetch(url, options) {
            const resp = await req(url, options);
            return {
                ...resp,
                get data() {
                    try {
                        return JSON.parse(this.content);
                    } catch (e) {
                        return {};
                    }
                },
            };
        }
        async homeContent() {}
        async categoryContent() {}
        async detailContent() {}
        async searchContent() {}
        async playerContent() {}
        async homeVideoContent() {}
        async localProxy() {}
        async action() {}
    };
    g.local = local;
    g.CryptoJS = CryptoJS;
    g.cheerio = cheerio;
    g.print = (...a) => console.log(...a);
    g.log = (...a) => console.log(...a);
    g.getProxyUrl = () => '';
    g.getProxy = () => '';
    g.js2Proxy = () => '';
    g.setItem = (k, v) => _store.set('setItem:' + k, v);
    g.getItem = (k) => _store.get('setItem:' + k) || '';
    if (!g.atob) g.atob = (s) => Buffer.from(s, 'base64').toString('binary');
    if (!g.btoa) g.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
}

export { req, pdfa, pdfh, pd, local };
