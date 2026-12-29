import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'huashijie', name: '华视|直播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({
    hosts: ['https://huashijie.tv'],
    catPath: (id, page) => `/index.php/vod/type/id/${id}/page/${page}.html`,
    detailPath: (id) => `/index.php/vod/detail/id/${id}.html`,
    searchPath: (w, page) => `/index.php/vod/search/page/${page}/wd/${w}.html`,
});
