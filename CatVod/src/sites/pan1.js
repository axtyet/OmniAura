// 123社区: 花卷网盘资源站 (MacCMS, 详情页含各网盘分享链接)
import { makePanMac } from '../lib/panmac.js';

export const meta = { key: 'pan1', name: '☁️ 123社区', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanMac({
    hosts: ['https://www.huanjuanwp.shop', 'https://www.hjzhencai.top'],
});
