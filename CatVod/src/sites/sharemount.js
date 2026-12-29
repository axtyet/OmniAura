// 网盘合集 (自己实现): 各网盘入口 + 配置中心 cookie 状态(掩码) + 盘搜 API 搜索
import { request } from '../lib/http.js';
import { getPanConfig, PAN_FIELDS, maskValue } from '../lib/store.js';
import { vod, pageResult } from '../util/native.js';
import { playPan, panTypeOf } from '../lib/panhttp.js';
import { expandPanPlayFields } from '../lib/panplay.js';
export const meta = { key: 'sharemount', name: '合集|网盘', type: 40, searchable: 1, filterable: 0, quickSearch: 1 };
const PANS = [
    ['ali', '阿里云盘', 'https://www.aliyundrive.com/'], ['quark', '夸克网盘', 'https://pan.quark.cn/'],
    ['uc', 'UC网盘', 'https://drive.uc.cn/'], ['115', '115网盘', 'https://115.com/'],
    ['baidu', '百度网盘', 'https://pan.baidu.com/'], ['tianyi', '天翼云盘', 'https://cloud.189.cn/'],
    ['123', '123云盘', 'https://www.123pan.com/'], ['pikpak', 'PikPak', 'https://mypikpak.com/'],
    ['xunlei', '迅雷云盘', 'https://pan.xunlei.com/'],
];
async function statusText(pan) {
    const cfg = await getPanConfig();
    const fields = PAN_FIELDS.filter((f) => f.pan === pan);
    return fields.map((f) => `${f.label}: ${maskValue(cfg[f.key])}`).join('\n') || '无凭据字段';
}
export const impl = {
    async home() {
        const cfg = await getPanConfig();
        const list = PANS.map(([pan, name]) => {
            const filled = PAN_FIELDS.some((f) => f.pan === pan && cfg[f.key]);
            return vod(pan, name, '', filled ? '已填写凭据' : '未填写凭据');
        });
        return { class: PANS.map(([pan, name]) => ({ type_id: pan, type_name: name })), list };
    },
    async category(id, page = 1) {
        const p = PANS.find((x) => x[0] === id) || PANS[0];
        return pageResult([vod(p[0], p[1], '', '')], page, 1, 30);
    },
    async search(wd, page = 1) {
        // PanSou 盘搜 API: POST /api/search {kw, res:'merge'}
        const r = await request('https://so.111651.xyz/api/search', {
            method: 'POST', data: { kw: wd, res: 'merge' },
            headers: { 'Content-Type': 'application/json' }, timeout: 15000,
        });
        let list = [];
        try {
            const d = JSON.parse(r.text);
            const merged = d?.data?.merged_by_type || {};
            for (const [type, items] of Object.entries(merged)) {
                for (const it of items || []) {
                    const link = it.url || it.link || '';
                    if (link) list.push(vod('link:' + encodeURIComponent(link), it.note || it.title || wd, '', type));
                }
            }
        } catch (e) { /* 盘搜不可用时降级 */ }
        if (!list.length) list.push(vod('help', `盘搜「${wd}」暂无结果/接口不可用`, '', '可到 so.111651.xyz 网页搜索'));
        return pageResult(list.slice(0, 60), page, 1, 30);
    },
    async detail(id) {
        const s = String(id);
        if (s.startsWith('link:')) {
            const link = decodeURIComponent(s.slice(5));
            const t = panTypeOf(link);
            const fields = await expandPanPlayFields([{ type: t.type, label: t.label, url: link }]);
            return { list: [vod(s, '网盘分享链接', '', '', { vod_content: link, ...fields })] };
        }
        if (s === 'help') return { list: [vod('help', '盘搜说明', '', '', { vod_content: '盘搜 API 当前不可用或无结果, 可打开网页版搜索。', vod_play_from: '盘搜', vod_play_url: '打开盘搜$https://so.111651.xyz/' })] };
        const p = PANS.find((x) => x[0] === s) || PANS[0];
        return { list: [vod(p[0], p[1], '', '', {
            vod_content: (await statusText(p[0])) + '\n凭据在配置中心填写; 未填写时仅能打开网盘网页。',
            vod_play_from: p[1], vod_play_url: '打开网盘网页$' + p[2],
        })] };
    },
    play: playPan,
};
