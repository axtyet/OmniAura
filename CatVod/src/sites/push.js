// 手动推送 (自己实现): 搜索框粘贴链接生成条目, 直链直接播放
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'push', name: '手动|推送', type: 3, searchable: 1, filterable: 0, quickSearch: 1 };
const HELP = '用法: 在搜索框粘贴 m3u8/mp4 等直链或网盘/网页链接, 生成条目后点击播放。直链 parse:0 直接播放, 其他链接 parse:1 交给播放器解析。';
function isUrl(s) { return /^https?:\/\/\S+$/i.test(String(s).trim()); }
function isDirect(s) { return /\.(m3u8|mp4|mkv|mp3|m4a|flac)(\?|$)/i.test(s); }
function item(url) {
    return vod('push:' + encodeURIComponent(url), url.length > 50 ? url.slice(0, 50) + '…' : url, '', isDirect(url) ? '直链' : '待解析链接', {
        vod_content: url, vod_play_from: '手动推送', vod_play_url: '播放$' + url,
    });
}
export const impl = {
    async home() {
        return { class: [{ type_id: 'help', type_name: '使用说明' }], list: [vod('help', '手动推送使用说明', '', '搜索框粘贴链接', { vod_content: HELP })] };
    },
    async category(id, page = 1) { return pageResult([vod('help', '手动推送使用说明', '', '', { vod_content: HELP })], page, 1, 30); },
    async search(wd, page = 1) {
        const s = String(wd || '').trim();
        if (isUrl(s)) return pageResult([item(s)], page, 1, 30);
        return pageResult([vod('help', `「${s}」不是链接`, '', '请粘贴完整 http(s) 链接', { vod_content: HELP })], page, 1, 30);
    },
    async detail(id) {
        const s = String(id);
        if (s.startsWith('push:')) return { list: [item(decodeURIComponent(s.slice(5)))] };
        return { list: [vod('help', '手动推送使用说明', '', '', { vod_content: HELP, vod_play_from: '说明', vod_play_url: '说明$https://example.com/' })] };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: isDirect(url) ? 0 : 1, url };
    },
};
