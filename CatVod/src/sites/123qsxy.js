// 123臻藏阁: 花卷站同源, 详情优先只保留 123 网盘链接 (无 123 链接时保留全部并如实呈现)
import { makePanMac } from '../lib/panmac.js';

export const meta = { key: '123qsxy', name: '☁️ 123臻藏阁', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };

export const impl = makePanMac({
    hosts: ['https://www.huanjuanwp.shop', 'https://www.hjzhencai.top'],
    typeFilter: ['123'],
});
