import { makeMacCMS } from '../lib/maccms.js';
export const meta = { key: 'dongpian', name: '懂片|秒播', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
// 未实现/失效: dongpian10.com、dongpiandi.ai 及 dongpian2/6/9/26/27.com 本机出口全部 CloudFront 403
// (站方要求加密请求头), 无法探明站内结构; 先以通用 MacCMS 引擎占位, 网络可达时或可工作
export const impl = makeMacCMS({
    hosts: ['https://dongpian10.com', 'https://dongpiandi.ai', 'https://dongpian6.com', 'https://www.dongpian2.com'],
});
