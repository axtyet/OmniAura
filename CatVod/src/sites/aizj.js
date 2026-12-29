import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'aizj', name: '追剧|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({
    hosts: ['https://www.aizj.pro'],
    catPath: (id, page) => `/show/${id}--------${page}---.html`,
    detailPath: (id) => `/detail/${id}.html`,
    searchPath: (w, page) => `/search/----------${page}---.html?wd=${w}`,
});
