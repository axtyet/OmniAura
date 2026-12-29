// 玩偶聚合: 多个网盘资源子站聚合搜索 (木偶/玩偶哥哥/雷鲸/多多/至臻/欧歌/蜡笔)
// 两行分类: 一级=全部+子站, 二级 filters=子站自身分类
// 探活(2026-12-28): 欧歌/多多/雷鲸可用; 木偶/蜡笔/至臻域名连不上或已停放, 保留域名待恢复。
import { makePanMac, makeLeijing, makePanAggregate } from '../lib/panmac.js';

export const meta = { key: 'wanoujuhe', name: '玩偶|4K', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanAggregate([
    { key: 'ouge', name: '欧歌', engine: makePanMac({ hosts: ['https://woog.430520.xyz', 'https://woog.nxog.fun'] }) },
    { key: 'duoduo', name: '多多', engine: makePanMac({ hosts: ['https://tv.214521.xyz', 'https://tv.yydsys.top'] }) },
    { key: 'leijing', name: '雷鲸', engine: makeLeijing(['https://www.leijing.xyz', 'https://www.leijing1.com']) },
    {
        key: 'muou',
        name: '木偶',
        engine: makePanMac({ hosts: ['https://333.333291.xyz', 'https://666.666291.xyz', 'https://www.muoua.top'] }),
    },
    { key: 'wogg', name: '玩偶哥哥', engine: makePanMac({ hosts: ['https://www.wogg.one', 'https://wogg.333232.xyz'] }) },
    {
        key: 'zhizhen',
        name: '至臻',
        engine: makePanMac({ hosts: ['https://mihdr.top', 'https://www.zhizhenpan.fun', 'https://www.miqk.cc'] }),
    },
    { key: 'labi', name: '蜡笔', engine: makePanMac({ hosts: ['https://feimao666.fun', 'http://feimo.fun'] }) },
], { twoLevel: true });
