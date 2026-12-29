import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'dbku', name: '独播|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({ hosts: ['https://www.dbku.tv'], searchPath: (w) => `/vodsearch/-------------.html?wd=${w}` });
