import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'duse', name: '毒舌|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({
    hosts: ['https://www.duse0.com', 'https://www.duse1.com', 'https://www.duse2.com', 'https://www.duse3.com', 'https://www.duse4.com'],
    catPath: (id, page) => `/channel/${id}-${page}.html`,
    detailPath: (id) => `/detail/${id}.html`,
    searchToken: true,
});
