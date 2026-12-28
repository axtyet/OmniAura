// 观影聚合: 快影 + 虎斑 两个网盘资源子站
// 探活(2026-12-28): 快影可用; 虎斑跳转到不可达 IP, 保留域名待恢复。
import { makePanMac, makePanAggregate } from '../lib/panmac.js';

export const meta = { key: 'filejin', name: '☁️ 观影', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanAggregate([
    {
        key: 'kuaiying',
        name: '快影',
        engine: makePanMac({ hosts: ['http://38.76.197.172:12521', 'http://xsayang.fun:12512'], searchPost: true }),
    },
    {
        key: 'huban',
        name: '虎斑',
        engine: makePanMac({ hosts: ['http://38.76.197.172:16969', 'http://xhban.xyz:20720'] }),
    },
]);
