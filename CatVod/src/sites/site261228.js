// 261228 每日推荐 (自己实现): 无原站域名线索, 用 3 个采集 API 聚合最新更新
import { makeCmsAggregate } from '../lib/cmsapi.js';
export const meta = { key: '261228', name: '261228|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makeCmsAggregate([
    'https://api.wujinapi.cc/api.php/provide/vod',
    'https://cj.lziapi.com/api.php/provide/vod',
    'http://caiji.dyttzyapi.com/api.php/provide/vod/from/dyttm3u8/at/json',
]);
