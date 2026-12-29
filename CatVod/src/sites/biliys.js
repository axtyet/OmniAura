// 哔哩影视: B站 PGC 官方公开接口 (番剧/电影/电视剧/综艺/纪录片), 无需账号
// 播放优先取直链 mp4, 受地区/大会员限制时回退官方播放页 parse=1
import { request, UA_PC } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'biliys', name: '哔哩|影视', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const API = 'https://api.bilibili.com';
let cookie = '';

async function ensureCookie() {
    if (cookie) return;
    try {
        const r = await fetch('https://www.bilibili.com/', { headers: { 'User-Agent': UA_PC } });
        const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
        cookie = sc.map((c) => c.split(';')[0]).join('; ');
        await r.text();
    } catch (e) {}
}

async function api(path) {
    await ensureCookie();
    const headers = { Referer: 'https://www.bilibili.com/', ...(cookie ? { Cookie: cookie } : {}) };
    const r = await request(API + path, { ua: UA_PC, headers });
    if (r.ok) {
        try {
            return JSON.parse(r.text);
        } catch (e) {}
    }
    try {
        const fr = await fetch(API + path, { headers: { 'User-Agent': UA_PC, ...headers }, signal: AbortSignal.timeout(15000) });
        return await fr.json();
    } catch (e) {
        return null;
    }
}

function toVod(v) {
    return vod(
        v.season_id,
        String(v.title || '').replace(/<[^>]+>/g, ''),
        String(v.cover || '').replace(/^http:/, 'https:'),
        v.index_show || v.new_ep?.index_show || v.badge || ''
    );
}

// season_type: 1番剧 2电影 4国创 5电视剧 7综艺 3纪录片
const CLASSES = [
    { type_id: '1', type_name: '番剧' },
    { type_id: '2', type_name: '电影' },
    { type_id: '5', type_name: '电视剧' },
    { type_id: '4', type_name: '国创' },
    { type_id: '7', type_name: '综艺' },
    { type_id: '3', type_name: '纪录片' },
];

export const impl = {
    async home() {
        const d = await api('/pgc/season/rank/web/list?season_type=1&day=3');
        const list = (d?.data?.list || []).map(toVod);
        return { class: CLASSES, list };
    },
    async category(id, page = 1) {
        const d = await api(
            `/pgc/season/index/result?season_type=${id}&order=3&sort=0&page=${page}&pagesize=24&type=1`
        );
        const list = (d?.data?.list || []).map(toVod);
        return pageResult(list, page, d?.data?.has_next ? page + 1 : page, list.length);
    },
    async search(wd, page = 1) {
        const d = await api(`/x/web-interface/search/all/v2?keyword=${encodeURIComponent(wd)}&page=${page}`);
        const list = [];
        for (const sec of d?.data?.result || []) {
            if (!['media_bangumi', 'media_ft'].includes(sec.result_type)) continue;
            for (const v of sec.data || []) {
                if (!v.season_id) continue;
                list.push(
                    vod(
                        v.season_id,
                        String(v.title || '').replace(/<[^>]+>/g, ''),
                        String(v.cover || '').replace(/^\/\//, 'https://').replace(/^http:/, 'https:'),
                        v.index_show || v.season_type_name || ''
                    )
                );
            }
        }
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const d = await api(`/pgc/view/web/season?season_id=${id}`);
        const s = d?.result;
        if (!s) return { list: [] };
        const eps = (s.episodes || []).map((ep) => `${ep.title || ep.long_title || ep.id}$${ep.id}`);
        const sections = (s.section || []).flatMap((sec) =>
            (sec.episodes || []).map((ep) => `${sec.title}-${ep.title || ep.id}$${ep.id}`)
        );
        const fromArr = [];
        const urlArr = [];
        if (eps.length) {
            fromArr.push('哔哩哔哩');
            urlArr.push(eps.join('#'));
        }
        if (sections.length) {
            fromArr.push('花絮/预告');
            urlArr.push(sections.join('#'));
        }
        return {
            list: [
                vod(id, s.title, String(s.cover || '').replace(/^http:/, 'https:'), s.new_ep?.desc || s.badge || '', {
                    vod_year: (s.publish?.pub_time || '').slice(0, 4),
                    vod_area: (s.areas || []).map((a) => a.name).join('/'),
                    vod_actor: String(s.actors || '').replace(/\n/g, ' '),
                    vod_content: s.evaluate || '',
                    vod_play_from: fromArr.join('$$$'),
                    vod_play_url: urlArr.join('$$$'),
                }),
            ],
        };
    },
    async play(flag, id) {
        const epId = String(id || '').replace(/\D/g, '');
        const d = await api(`/pgc/player/web/playurl?ep_id=${epId}&qn=64&fnval=1&fourk=1`);
        const durl = d?.result?.durl?.[0]?.url;
        if (durl) {
            return { parse: 0, url: durl, header: { Referer: 'https://www.bilibili.com/', 'User-Agent': UA_PC } };
        }
        // 地区/大会员限制: 回退官方播放页
        return { parse: 1, url: `https://www.bilibili.com/bangumi/play/ep${epId}` };
    },
};
