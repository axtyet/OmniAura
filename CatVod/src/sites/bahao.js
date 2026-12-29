import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'bahao', name: '八号|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({
    hosts: ['https://www.bahaotv.com'],
    classes: [
        { type_id: 'movie', type_name: '电影' },
        { type_id: 'tvseries', type_name: '电视剧' },
        { type_id: 'anime', type_name: '动漫' },
    ],
    catPath: (id, page) => `/vodshow/${id}--------${page}---.html`,
    detailPath: (id) => `/details/${id}.html`,
    searchPath: (w) => `/so.html?wd=${w}`,
});
