import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'keke', name: '可可|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
// 接口域名 vres.crw279.com 根路径 403, 网页端与毒舌同模板: /detail/ /channel/ /play/, 搜索需 token
export const impl = makeMacCMS({
    hosts: ['https://www.kkys20.com'],
    catPath: (id, page) => `/channel/${id}-${page}.html`,
    detailPath: (id) => `/detail/${id}.html`,
    searchToken: true,
});
