// Alist测试 (自己实现): Alist API 浏览 (/api/fs/list, /api/fs/get, /api/fs/search)
// 服务器地址从 store 读取(alistCeshiServer), 默认 http://118.122.130.22:5678
import { request } from '../lib/http.js';
import { storeGet } from '../lib/store.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'alist_ceshi', name: '测试|Alist', type: 40, searchable: 1, filterable: 0, quickSearch: 1 };
const DEFAULT_SERVER = 'http://118.122.130.22:5678';
async function server() {
    const s = await storeGet('alistCeshiServer', '');
    return String(s || DEFAULT_SERVER).replace(/\/$/, '');
}
async function api(path, data) {
    const base = await server();
    const r = await request(base + path, { method: 'POST', data, headers: { 'Content-Type': 'application/json' }, timeout: 12000 });
    try { return { base, d: JSON.parse(r.text) }; } catch (e) { return { base, d: null }; }
}
function joinPath(dir, name) { return (dir === '/' ? '' : dir.replace(/\/$/, '')) + '/' + name; }
function fileVod(dir, f) {
    const p = joinPath(dir, f.name);
    return vod((f.is_dir ? 'dir:' : 'file:') + encodeURIComponent(p), f.name, f.thumb || '', f.is_dir ? '文件夹' : (f.size ? Math.round(f.size / 1048576) + 'MB' : ''));
}
async function listDir(dir) {
    const { base, d } = await api('/api/fs/list', { path: dir, page: 1, per_page: 100, refresh: false });
    const content = d?.data?.content || [];
    return { base, list: content.map((f) => fileVod(dir, f)) };
}
function helpItem(base) {
    return vod('help', 'Alist 服务器未连接: ' + base, '', '请确认服务器地址/服务状态', {
        vod_content: '无法连接 Alist 服务器 ' + base + '。可在配置中心修改服务器地址(store: alistCeshiServer), 或确认 Alist 服务已启动。',
        vod_play_from: 'Alist', vod_play_url: '打开服务器$' + base,
    });
}
export const impl = {
    async home() {
        const { base, list } = await listDir('/');
        return { class: [{ type_id: '/', type_name: '根目录' }], list: list.length ? list : [helpItem(base)] };
    },
    async category(id, page = 1) {
        const dir = String(id || '/');
        const { base, list } = await listDir(dir);
        return pageResult(list.length ? list : [helpItem(base)], page, 1, 100);
    },
    async search(wd, page = 1) {
        const { base, d } = await api('/api/fs/search', { parent: '/', keywords: wd, scope: 0, page, per_page: 50 });
        const list = (d?.data?.content || []).map((f) => fileVod(f.parent || '/', f));
        return pageResult(list.length ? list : [helpItem(base)], page, 1, 50);
    },
    async detail(id) {
        const s = String(id);
        const base = await server();
        if (s === 'help') return { list: [helpItem(base)] };
        if (s.startsWith('dir:')) {
            const dir = decodeURIComponent(s.slice(4));
            const { list } = await listDir(dir);
            const eps = list.map((v) => v.vod_name.replace(/[$#]/g, ' ') + '$' + v.vod_id).join('#');
            return { list: [vod(s, dir, '', list.length + '项', { vod_play_from: 'Alist', vod_play_url: eps || ('打开目录$' + base + dir) })] };
        }
        const path = s.startsWith('file:') ? decodeURIComponent(s.slice(5)) : s;
        const { d } = await api('/api/fs/get', { path, password: '' });
        const raw = d?.data?.raw_url || '';
        return { list: [vod(s, path.split('/').pop(), d?.data?.thumb || '', '', {
            vod_content: path, vod_play_from: 'Alist',
            vod_play_url: '播放$' + (raw || (base + '/d' + path)),
        })] };
    },
    async play(flag, id) {
        const s = String(id);
        if (s.startsWith('file:') || s.startsWith('dir:')) {
            const d = await this.detail(s);
            const url = (d.list[0]?.vod_play_url || '').split('#')[0].split('$').slice(1).join('$');
            return { parse: /\.(m3u8|mp4|mkv|mp3|m4a)(\?|$)/i.test(url) ? 0 : 1, url };
        }
        return { parse: /\.(m3u8|mp4|mkv|mp3|m4a)(\?|$)/i.test(s) ? 0 : 1, url: s };
    },
};
