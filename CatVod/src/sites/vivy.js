import * as cheerio from 'cheerio';
import { makeMacCMS, getPage } from '../lib/maccms.js';
import { getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'vivy', name: 'vivy追番', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
// vivy 主接口签名保护; 其公开 gg-catalog 目录 (GV 码) 对应 girigiri 播放页, 以此实现
const GG = 'https://bg.girigirilove.com';
const mac = makeMacCMS({ hosts: [GG] });
let catalog = null;
async function getCatalog() {
    if (catalog) return catalog;
    const d = await getJson('https://vivyv.com/api/gg-catalog', { headers: { Referer: 'https://vivyv.com/' }, timeout: 20000 });
    catalog = Object.entries(d?.items || {}).map(([id, v]) => vod(id, v.title, '', v.eps ? `更新至${v.eps}集` : ''));
    return catalog;
}

export const impl = {
    async home() {
        const list = await getCatalog();
        return { class: [{ type_id: 'gg', type_name: '番剧' }], list: list.slice(0, 60) };
    },
    async category(id, page = 1) {
        const list = await getCatalog();
        const size = 60;
        return pageResult(list.slice((page - 1) * size, page * size), page, Math.ceil(list.length / size), size);
    },
    async search(wd, page = 1) {
        const list = (await getCatalog()).filter((v) => v.vod_name.includes(wd));
        return pageResult(list.slice(0, 60), page, 1, list.length);
    },
    async detail(id) {
        const r = await getPage(`${GG}/${id}/`);
        const $ = cheerio.load(r.text);
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('_')[0];
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|icon|loading/i.test(s) && !pic) pic = s;
        });
        const lines = new Map();
        $('a[href]').each((_, a) => {
            const href = $(a).attr('href') || '';
            const m = href.match(/\/play(GV\d+)-(\d+)-(\d+)\//);
            if (!m || m[1] !== id) return;
            if (!lines.has(m[2])) lines.set(m[2], []);
            const eps = lines.get(m[2]);
            const epName = cleanText($(a).text()) || `第${m[3]}集`;
            if (!eps.some((e) => e.nid === Number(m[3]))) eps.push({ name: epName, url: GG + href, nid: Number(m[3]) });
        });
        const from = [];
        const urls = [];
        for (const [sid, eps] of [...lines.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
            eps.sort((a, b) => a.nid - b.nid);
            from.push(`线路${sid}`);
            urls.push(eps.map((e) => `${e.name}$${e.url}`).join('#'));
        }
        return {
            list: [vod(id, name, pic, '', {
                vod_content: cleanText($('.desc,.intro,.content').first().text()).slice(0, 1000),
                vod_play_from: from.join('$$$'),
                vod_play_url: urls.join('$$$'),
            })],
        };
    },
    async play(flag, id) {
        return mac.play(flag, id);
    },
};
