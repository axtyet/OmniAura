// 我的网盘 (自己实现): 展示配置中心各网盘凭据状态, 播放打开对应网盘网页
import { getPanConfig, PAN_FIELDS, maskValue } from '../lib/store.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'mycloud', name: '我的|网盘', type: 40, searchable: 0, filterable: 0, quickSearch: 0 };
const PANS = [
    ['ali', '阿里云盘', 'https://www.aliyundrive.com/'], ['quark', '夸克网盘', 'https://pan.quark.cn/'],
    ['uc', 'UC网盘', 'https://drive.uc.cn/'], ['115', '115网盘', 'https://115.com/'],
    ['baidu', '百度网盘', 'https://pan.baidu.com/'], ['tianyi', '天翼云盘', 'https://cloud.189.cn/'],
    ['123', '123云盘', 'https://www.123pan.com/'], ['pikpak', 'PikPak', 'https://mypikpak.com/'],
    ['xunlei', '迅雷云盘', 'https://pan.xunlei.com/'],
];
export const impl = {
    async home() {
        const cfg = await getPanConfig();
        const list = PANS.map(([pan, name]) => {
            const filled = PAN_FIELDS.some((f) => f.pan === pan && cfg[f.key]);
            return vod(pan, name, '', filled ? '已填写凭据' : '未填写, 请到配置中心填写');
        });
        return { class: [{ type_id: 'all', type_name: '全部网盘' }], list };
    },
    async category(id, page = 1) { const h = await this.home(); return pageResult(h.list, page, 1, 30); },
    async search(wd, page = 1) { const h = await this.home(); return pageResult(h.list.filter((v) => v.vod_name.includes(wd)), page, 1, 30); },
    async detail(id) {
        const p = PANS.find((x) => x[0] === String(id)) || PANS[0];
        const cfg = await getPanConfig();
        const lines = PAN_FIELDS.filter((f) => f.pan === p[0]).map((f) => `${f.label}: ${maskValue(cfg[f.key])}`);
        const filled = PAN_FIELDS.some((f) => f.pan === p[0] && cfg[f.key]);
        return { list: [vod(p[0], p[1], '', filled ? '已填写凭据' : '未填写凭据', {
            vod_content: lines.join('\n') + (filled ? '' : '\n尚未填写凭据, 请先到配置中心填写后再使用网盘播放。'),
            vod_play_from: p[1], vod_play_url: '打开网盘网页$' + p[2],
        })] };
    },
    async play(flag, id) { return { parse: 1, url: String(id) }; },
};
