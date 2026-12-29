// 玩偶聚合 (已拆分为独立站欧歌/多多/雷鲸/木偶/哥哥/至臻/蜡笔, 本文件保留未注册)
import { makePanAggregate } from '../lib/panmac.js';
import { wanouSubs } from './wanou-subs.js';

export const meta = { key: 'wanoujuhe', name: '玩偶|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
export const impl = makePanAggregate(wanouSubs, { twoLevel: true });
