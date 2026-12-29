// 听友听书 (自己实现): 站点 API(appp.fdhtbz.cn/api/h5/listening) 返回加密二进制, 无明文接口
// 降级为入口型: 分类/搜索生成条目, 播放打开站点听书页
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'tingyou', name: '听友|听书', type: 30, searchable: 1, filterable: 0, quickSearch: 1 };
const NOTE = '听友听书接口返回加密数据, 暂无法直取音频; 点击播放打开站点听书页收听。';
function item(id, name, remarks) { return vod(id, name, '', remarks || '', { vod_content: NOTE, vod_play_from: '听友听书', vod_play_url: '打开听书页$https://tingyou.fm/listening' }); }
export const impl = {
    async home() {
        return {
            class: [{ type_id: 'listening', type_name: '听书' }, { type_id: 'filter', type_name: '筛选' }],
            list: [item('listening', '听友听书 · 听书首页', '加密接口, 网页收听'), item('filter', '听友听书 · 分类筛选', '')],
        };
    },
    async category(id, page = 1) { return pageResult([item(id, '听友听书 · ' + id, '')], page, 1, 30); },
    async search(wd, page = 1) { return pageResult([item('search:' + wd, `在听友听书搜索「${wd}」`, '打开站点后搜索')], page, 1, 30); },
    async detail(id) { return { list: [item(id, '听友听书', '')] }; },
    async play(flag, id) { return { parse: 1, url: String(id).startsWith('http') ? String(id) : 'https://tingyou.fm/listening' }; },
};
