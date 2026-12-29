// 日期站 (不是站源): 名称为订阅更新日期 YYMMDD|更新, 构建时由 scripts/gen-build-date.mjs 自动生成
import { BUILD_DATE } from '../build-date.js';
import { vod, pageResult } from '../util/native.js';

export const meta = { key: '261228', name: `${BUILD_DATE}|更新`, type: 3, searchable: 0, filterable: 0, quickSearch: 0 };

const DESC = `本订阅更新于 20${BUILD_DATE.slice(0, 2)}-${BUILD_DATE.slice(2, 4)}-${BUILD_DATE.slice(4, 6)}。此条目只是更新日期标识, 不是站源; 站点列表按类别排序: 4K、影视、秒播、采集、网盘、动漫、漫剧、音乐, 其余类别在最后。`;

export const impl = {
    async home() {
        return {
            class: [{ type_id: 'update', type_name: '更新说明' }],
            list: [vod('update', `订阅更新日期 ${BUILD_DATE}`, '', '日期标识, 非站源', { vod_content: DESC })],
        };
    },
    async category(id, page = 1) {
        return pageResult([vod('update', `订阅更新日期 ${BUILD_DATE}`, '', '', { vod_content: DESC })], page, 1, 30);
    },
    async detail() {
        return { list: [vod('update', `订阅更新日期 ${BUILD_DATE}`, '', '', { vod_content: DESC })] };
    },
    async search(wd, page = 1) {
        return pageResult([], page, 1, 30);
    },
    async play() {
        return { parse: 1, url: '' };
    },
};
