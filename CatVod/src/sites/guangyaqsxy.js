// 光鸭臻影社: 花卷站同源, 详情优先只保留光鸭云盘链接 (无光鸭链接时保留全部并如实呈现)
import { makePanMac } from '../lib/panmac.js';

export const meta = { key: 'guangyaqsxy', name: '☁️ 光鸭臻影社', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanMac({
    hosts: ['https://www.huanjuanwp.shop', 'https://www.hjzhencai.top'],
    typeFilter: ['guangya'],
});
