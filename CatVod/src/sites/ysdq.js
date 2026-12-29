import { getJson, cleanText } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'ysdq', name: '大全|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const HOST = 'https://yingshidaquan.top';
const api = (qs) => getJson(`${HOST}/api_proxy.php?${qs}`, { headers: { Referer: HOST + '/' }, timeout: 20000 });

function toVod(v, source) {
    const src = source || v._source_key || 'ffzy';
    return vod(`${src}|${v.vod_id}`, v.vod_name, v.vod_pic, v.vod_remarks || v._source || '', {
        vod_year: v.vod_year || '',
        vod_area: v.vod_area || '',
        vod_actor: v.vod_actor || '',
        vod_director: v.vod_director || '',
        vod_content: cleanText(v.vod_content || v.vod_blurb || ''),
        vod_play_from: v.vod_play_from || '',
        vod_play_url: v.vod_play_url || '',
    });
}

export const impl = {
    async home() {
        const d = await api('do=list&page=1');
        return {
            class: [{ type_id: 'list', type_name: '最新' }],
            list: (d?.list || []).map((v) => toVod(v, 'ffzy')),
        };
    },
    async category(id, page = 1) {
        const d = await api(`do=list&page=${page}`);
        const list = (d?.list || []).map((v) => toVod(v, 'ffzy'));
        return pageResult(list, page, d?.pagecount || 1, list.length);
    },
    async search(wd, page = 1) {
        const d = await api(`do=search&wd=${encodeURIComponent(wd)}&page=${page}`);
        const list = (d?.list || []).map((v) => toVod(v));
        return pageResult(list, page, d?.pagecount || 1, list.length);
    },
    async detail(id) {
        const [source, vid] = String(id).includes('|') ? String(id).split('|') : ['ffzy', String(id)];
        const d = await api(`do=detail&id=${encodeURIComponent(vid)}&source=${encodeURIComponent(source)}`);
        if (!d || !d.vod_id) return { list: [] };
        return { list: [toVod(d, source)] };
    },
    async play(flag, id) {
        const url = String(id);
        const direct = /\.m3u8(\?|$)/i.test(url) || /\.mp4(\?|$)/i.test(url);
        return { parse: direct ? 0 : 1, url };
    },
};
