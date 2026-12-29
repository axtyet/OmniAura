// 花子|动漫: huazidm.com 站内公开 API (自己实现)
// 注: 站内搜索需滑块验证码, search 以目录多页过滤兜底; 播放走 /api/play/resolve
import { request, getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'animehuazi', name: '花子|动漫', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://www.huazidm.com';
const HEADERS = { Referer: HOST + '/' };

function toVod(v) {
    return vod(v.vodId, v.vodName, v.vodPic || '', v.vodRemarks || '', {
        vod_year: v.vodYear || '',
        vod_area: v.vodArea || '',
        vod_actor: v.vodActor || '',
        vod_director: v.vodDirector || '',
        vod_content: cleanText(v.vodContent || v.vodBlurb || ''),
    });
}

async function catalog(params) {
    const qs = new URLSearchParams(params).toString();
    return getJson(`${HOST}/api/videos?${qs}`, { headers: HEADERS, timeout: 15000 });
}

export const impl = {
    async home() {
        const [cats, d] = await Promise.all([
            getJson(`${HOST}/api/categories`, { headers: HEADERS, timeout: 15000 }),
            catalog({ page: 1, pageSize: 48 }),
        ]);
        return {
            class: (cats?.list || []).map((c) => ({ type_id: String(c.typeId), type_name: c.typeName })),
            list: (d?.list || []).map(toVod),
        };
    },
    async category(id, page = 1) {
        const d = await catalog({ page, pageSize: 48, typeId: id });
        const list = (d?.list || []).map(toVod);
        const pagecount = d?.total ? Math.ceil(d.total / 48) : 1;
        return pageResult(list, page, pagecount, list.length);
    },
    async search(wd, page = 1) {
        // 站内 /api/search 需验证码 token; 以目录前 8 页 (每页100) 按名/别名过滤兜底
        const pages = await Promise.allSettled(
            Array.from({ length: 8 }, (_, i) => catalog({ page: i + 1, pageSize: 100 }))
        );
        const seen = new Set();
        const list = [];
        for (const p of pages) {
            if (p.status !== 'fulfilled') continue;
            for (const v of p.value?.list || []) {
                if (seen.has(v.vodId)) continue;
                if ((v.vodName || '').includes(wd) || (v.vodSub || '').includes(wd)) {
                    seen.add(v.vodId);
                    list.push(toVod(v));
                }
            }
        }
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const d = await getJson(`${HOST}/api/videos/${encodeURIComponent(id)}`, { headers: HEADERS, timeout: 15000 });
        const v = d?.data;
        if (!v) return { list: [] };
        const from = [];
        const urls = [];
        for (const s of v.playSources || []) {
            const eps = (s.episodes || []).map(
                (e, i) => `${e.name || `第${i + 1}集`}$${v.vodId}|${s.sourceCode}|${i + 1}`
            );
            if (!eps.length) continue;
            from.push(s.sourceName || s.sourceCode);
            urls.push(eps.join('#'));
        }
        const item = toVod(v);
        item.vod_play_from = from.join('$$$');
        item.vod_play_url = urls.join('$$$');
        return { list: [item] };
    },
    async play(flag, id) {
        const [vodId, sourceCode, ep] = String(id).split('|');
        const r = await request(`${HOST}/api/play/resolve`, {
            method: 'POST',
            headers: { ...HEADERS, 'Content-Type': 'application/json' },
            data: JSON.stringify({ vodId: Number(vodId), sourceCode, ep: Number(ep) || 1 }),
            timeout: 20000,
        });
        let d = null;
        try { d = JSON.parse(r.text); } catch (e) {}
        const url = d?.playUrl || '';
        if (url && /^https?:/.test(url)) {
            const direct = /\.(m3u8|mp4)(\?|$)/i.test(url) || d.parsed;
            return { parse: direct ? 0 : 1, url, header: { Referer: HOST + '/' } };
        }
        return { parse: 1, url: `${HOST}/anime/${vodId}` };
    },
};
