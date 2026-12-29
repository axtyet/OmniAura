import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'mogo', name: '蘑菇|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeMacCMS({ hosts: ['https://www.5o5k.com'] });
