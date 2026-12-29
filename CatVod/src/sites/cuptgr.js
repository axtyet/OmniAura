import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'cuptgr', name: '茶杯|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({
    hosts: ['https://cuptgr.com'],
    catPath: (id, page) => `/show/${id}--------${page}---.html`,
    detailPath: (id) => `/detail/${id}.html`,
    searchPath: (w, page) => `/search/----------${page}---.html?wd=${w}`,
});
