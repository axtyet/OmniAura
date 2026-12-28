// 久久短剧: 域名未知, 线索与公开搜索均未找到可确认的站点/API (2026-12-28)。
// 如实返回空结果, 不造假数据; 拿到域名后按 aggduanju 的 SSR/API 方式接入即可。
import { pageResult } from '../util/native.js';

export const meta = { key: 'sm3', name: '🎬 久久短剧', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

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
        return { parse: 1, url: String(id || '') };
    },
};
