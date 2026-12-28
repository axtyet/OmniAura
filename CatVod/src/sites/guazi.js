// 瓜子影视: App 接口 api.bp7kprw.com/Pc 等
// 探活(2026-12-28): 域名活着但所有猜测路由均回 {"code":-1,"message":"不存在的路由"},
// 真实路由/签名参数未知 (App 私有协议), 无法从公开网页结构还原。
// 如实返回空结果, 不造假数据; 拿到抓包路由与签名方式后可在此接入。
import { pageResult } from '../util/native.js';

export const meta = { key: 'guazi', name: '🎬 瓜子影视', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

// 已知 API 域名 (待接入)
export const API_HOSTS = ['https://api.bp7kprw.com/Pc', 'https://api.yamkxn4.com/Pc', 'https://sdapi.cfxyr5z.com/Pc'];

export const impl = {
    async home() {
        return { class: [], list: [] };
    },
    async category(id, page = 1) {
        return pageResult([], page, 1, 0);
    },
    async search(wd, page = 1) {
        return pageResult([], page, 1, 0);
    },
    async detail(id) {
        return { list: [] };
    },
    async play(flag, id) {
        const url = String(id || '');
        return { parse: /\.m3u8(\?|$)/i.test(url) ? 0 : 1, url };
    },
};
