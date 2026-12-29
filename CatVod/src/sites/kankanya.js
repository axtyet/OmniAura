import * as cheerio from 'cheerio';
import { absUrl, cleanText, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'kankanya', name: '看看|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOSTS = ['https://www.kankanya.me', 'https://www.kankanya.cc', 'https://www.kankanya.vip'];
let host = HOSTS[0];
let verified = false;
let cookie = '';

// 站点人机验证: 页面脚本 encrypt(href/token) 后 POST /robot.php 放行 IP
function encrypt(str) {
    const s = 'PXhw7UT1B0a9kQDKZsjIASmOezxYG4CHo5Jyfg2b8FLpEvRr3WtVnlqMidu6cN';
    let out = '';
    for (const ch of str) {
        const n = s.indexOf(ch);
        const code = n === -1 ? ch : s[(n + 3) % 62];
        out += s[Math.floor(Math.random() * 62)] + code + s[Math.floor(Math.random() * 62)];
    }
    return Buffer.from(out).toString('base64');
}
async function rawGet(path) {
    const r = await fetch(host + path, { headers: { 'User-Agent': UA_PC, Referer: host + '/', Cookie: cookie }, signal: AbortSignal.timeout(15000) });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    return { code: r.status, text: await r.text() };
}
async function get(path) {
    let r = await rawGet(path);
    if (/人机验证|防火墙正在检查/.test(r.text.slice(0, 3000))) {
        const tok = (r.text.match(/var token = encrypt\("([^"]+)"\)/) || [])[1] || '';
        const data = 'value=' + encodeURIComponent(encrypt(host + path)) + '&token=' + encodeURIComponent(encrypt(tok));
        await fetch(host + '/robot.php', {
            method: 'POST',
            headers: { 'User-Agent': UA_PC, 'Content-Type': 'application/x-www-form-urlencoded', Referer: host + path, Cookie: cookie },
            body: data,
            signal: AbortSignal.timeout(15000),
        }).catch(() => {});
        verified = true;
        r = await rawGet(path);
    }
    return r;
}

function parseList(html) {
    const $ = cheerio.load(html);
    const seen = new Map();
    $('a[href]').each((_, a) => {
        const href = $(a).attr('href') || '';
        const m = href.match(/\/detail\/([A-Za-z0-9]+)\.html/);
        if (!m) return;
        const $img = $(a).find('img').first();
        const pic = $img.attr('data-original') || $img.attr('data-src') || $img.attr('src') || '';
        let name = $(a).attr('title') || $img.attr('alt') || cleanText($(a).text());
        name = name.replace(/\s+/g, ' ').trim();
        const old = seen.get(m[1]);
        if (!old && name && name.length <= 80) seen.set(m[1], vod(m[1], name, absUrl(host, pic), ''));
        else if (old && pic && !old.vod_pic) old.vod_pic = absUrl(host, pic);
    });
    return [...seen.values()];
}

export const impl = {
    async home() {
        const r = await get('/');
        return {
            class: [
                { type_id: 'dianying', type_name: '电影' },
                { type_id: 'juji', type_name: '剧集' },
                { type_id: 'zongyi', type_name: '综艺' },
                { type_id: 'dongman', type_name: '动漫' },
            ],
            list: parseList(r.text).slice(0, 60),
        };
    },
    async category(id, page = 1) {
        const r = await get(page > 1 ? `/show/${id}--------${page}---.html` : `/type/${id}.html`);
        const list = parseList(r.text);
        return pageResult(list, page, page + (list.length ? 1 : 0), list.length);
    },
    async search(wd, page = 1) {
        const r = await get(`/search/${encodeURIComponent(wd)}----------${page}---.html`);
        const list = parseList(r.text);
        return pageResult(list, page, page + (list.length ? 1 : 0), list.length);
    },
    async detail(id) {
        const r = await get(`/detail/${id}.html`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('详情')[0];
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|loading/i.test(s) && !pic) pic = s;
        });
        const lines = new Map();
        $('a[href*="/play/"]').each((_, a) => {
            const href = $(a).attr('href') || '';
            const m = href.match(/\/play\/([A-Za-z0-9]+)-(\d+)-(\d+)\.html/);
            if (!m || m[1] !== id) return;
            if (!lines.has(m[2])) lines.set(m[2], []);
            const eps = lines.get(m[2]);
            if (!eps.some((e) => e.nid === Number(m[3]))) eps.push({ name: cleanText($(a).text()) || `第${m[3]}集`, url: absUrl(host, href), nid: Number(m[3]) });
        });
        const from = [];
        const urls = [];
        for (const [sid, eps] of [...lines.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
            eps.sort((a, b) => a.nid - b.nid);
            from.push(`线路${sid}`);
            urls.push(eps.map((e) => `${e.name}$${e.url}`).join('#'));
        }
        return {
            list: [vod(id, name, absUrl(host, pic), '', {
                vod_content: cleanText($('.desc,.intro,.content').first().text()).slice(0, 1000),
                vod_play_from: from.join('$$$'),
                vod_play_url: urls.join('$$$'),
            })],
        };
    },
    async play(flag, id) {
        const path = String(id).replace(/^https?:\/\/[^/]+/, '');
        const r = await get(path);
        const pm = r.text.match(/player_aaaa=(\{.+?\})<\/script>/s) || r.text.match(/player_aaaa=(\{.+?\});/s);
        if (pm) {
            try {
                const obj = JSON.parse(pm[1]);
                let u = obj.url || '';
                if (obj.encrypt === 1) u = decodeURIComponent(u);
                else if (obj.encrypt === 2) u = decodeURIComponent(Buffer.from(u, 'base64').toString('utf-8'));
                if (u && !/\.m3u8(\?|$)/i.test(u)) {
                    const r2 = await get(u.startsWith('http') ? u.replace(/^https?:\/\/[^/]+/, '') : u);
                    const m2 = r2.text.replace(/\\\//g, '/').match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/);
                    if (m2) return { parse: 0, url: m2[0], header: { Referer: host + '/' } };
                }
                if (u) return { parse: /\.m3u8(\?|$)/i.test(u) ? 0 : 1, url: absUrl(host, u), header: { Referer: host + '/' } };
            } catch (e) {}
        }
        const m3u8 = r.text.replace(/\\\//g, '/').match(/https?:\/\/[^"'\s\\]+\.m3u8[^"'\s\\]*/);
        if (m3u8) return { parse: 0, url: m3u8[0], header: { Referer: host + '/' } };
        return { parse: 1, url: absUrl(host, path) };
    },
};
