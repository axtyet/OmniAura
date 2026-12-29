// 聚影聚合: 二小 + 闪电 两个网盘资源子站
// 探活(2026-12-28): 二小/闪电全部域名均连不上 (闪电 sd.sduc.site 域名已过期停放),
// 保留域名与通用引擎, 域名恢复后即可用; 当前 home/search 如实返回空。
import { makePanMac, makePanAggregate } from '../lib/panmac.js';

export const meta = { key: 'jying', name: '聚影|4K', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanAggregate([
    {
        key: 'erxiao',
        name: '二小',
        engine: makePanMac({
            hosts: ['https://www.2xiaopan.top', 'https://www.erxiaozhan.top', 'https://www.2xiaozhan.top', 'https://wexwp.cc'],
        }),
    },
    {
        key: 'shandian',
        name: '闪电',
        engine: makePanMac({ hosts: ['https://sd.sduc.site', 'http://shandian.blog'] }),
    },
]);
