// 移动|4K: 移动云盘影视库公开 API (vidsite), 详情 resUrl 为 yun.139.com 分享链接
// 游客流程: 先 addAccessRecord 登记设备指纹, 再 qryVideoDetail 取详情
import crypto from 'crypto';
import { request, extractPanLinks, cookieHint, playPan, UA_PC } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: 'yidong4k', name: '移动|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

const API = 'https://vidsite.cloudseekr.com/vidsite/vs/';
const CLASSES = [
    { type_id: '1', type_name: '电影' },
    { type_id: '2', type_name: '电视剧' },
    { type_id: '3', type_name: '动漫' },
];
let fprint = '';
let guestReady = false;

function ensureFprint() {
    if (!fprint)
        fprint = crypto
            .createHash('md5')
            .update(`yidong4k_${Date.now()}_${Math.random()}`)
            .digest('hex');
    return fprint;
}

async function api(path, body) {
    const r = await request(API + path, {
        method: 'POST',
        data: body,
        ua: UA_PC,
        timeout: 20000,
        headers: { 'Content-Type': 'application/json', Referer: 'https://vidsite.cloudseekr.com/' },
    });
    try {
        return JSON.parse(r.text);
    } catch (e) {
        return null;
    }
}

async function ensureGuest() {
    if (guestReady) return;
    const d = await api('addAccessRecord', { fprint: ensureFprint() });
    guestReady = !!(d && String(d.code) === '000000');
}

function toVod(v) {
    const remarks =
        v.score && String(v.score) !== '0' && String(v.score) !== '0.0'
            ? `评分 ${v.score}`
            : String(v.updateTime || '').slice(0, 10);
    return vod(v.id, v.title, v.appCoverUrl || v.pcCoverUrl || '', remarks, {
        vod_actor: v.actor || '',
        vod_director: v.director || '',
        vod_content: v.remark || v.intro || v.description || '',
    });
}

async function columnList(columnId, page, searchKey) {
    const body = { columnId: String(columnId), pageIndex: page, pageSize: 30, fprint: ensureFprint() };
    if (searchKey) body.searchKey = searchKey;
    const d = await api('qryPageColumnVideo', body);
    const data = (d && d.data) || {};
    return { list: (data.list || []).map(toVod), pages: data.pages || 1, total: data.total || 0 };
}

export const impl = {
    async init() {
        ensureFprint();
    },
    async home() {
        const { list } = await columnList('1', 1);
        return { class: CLASSES, list };
    },
    async category(id, page = 1) {
        const col = CLASSES.some((c) => c.type_id === String(id)) ? String(id) : '1';
        const { list, pages, total } = await columnList(col, page);
        return pageResult(list, page, pages, total || list.length);
    },
    async search(wd, page = 1) {
        const results = await Promise.all(CLASSES.map((c) => columnList(c.type_id, page, wd).catch(() => ({ list: [] }))));
        const seen = new Set();
        const list = [];
        for (const r of results)
            for (const v of r.list)
                if (!seen.has(v.vod_id)) {
                    seen.add(v.vod_id);
                    list.push(v);
                }
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        await ensureGuest();
        let d = await api('qryVideoDetail', { videoId: Number(id) || id, fprint: ensureFprint() });
        if (!d || String(d.code) !== '000000' || !d.data) {
            guestReady = false;
            await ensureGuest();
            d = await api('qryVideoDetail', { videoId: Number(id) || id, fprint: ensureFprint() });
        }
        const v = d && d.data;
        if (!v) return { list: [] };
        // yun.139 分享链接含 # (shareweb/#/w/i/...), 与 vod_play_url 的集数分隔符冲突, 编码后 play 再解码
        const links = extractPanLinks(v.resUrl || '').map((l) => ({ ...l, url: l.url.replace(/#/g, '%23') }));
        if (!links.length && v.resUrl)
            links.push({ type: 'mobile', label: '移动云盘', url: String(v.resUrl).replace(/#/g, '%23') });
        const hint = await cookieHint(links);
        const item = toVod(v);
        item.vod_remarks = links.length ? '移动云盘分享' : item.vod_remarks;
        item.vod_content = [item.vod_content, hint].filter(Boolean).join('\n');
        Object.assign(item, await expandPanPlayFields(links));
        return { list: [item] };
    },
    async play(flag, id) {
        return playPan(flag, String(id || '').replace(/%23/g, '#'));
    },
};
