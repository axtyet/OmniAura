// 用法: node scripts/test-site.mjs src/sites/xxx.js [搜索词]
// 模块需 export default {meta, impl} 或 export const meta/impl
import path from 'path';
import { pathToFileURL } from 'url';

const file = process.argv[2];
const wd = process.argv[3] || '庆余年';
const mod = await import(pathToFileURL(path.resolve(file)).href);
const impl = mod.impl || mod.default?.impl || mod.default;
const meta = mod.meta || mod.default?.meta || {};
console.log('META', JSON.stringify(meta));
if (impl.init) await impl.init(meta);
const home = await impl.home({});
console.log('HOME class=', (home.class || []).length, JSON.stringify((home.class || []).slice(0, 8)));
console.log('HOME list=', (home.list || []).length, JSON.stringify((home.list || []).slice(0, 3)).slice(0, 600));
let first = (home.list || [])[0];
if (home.class && home.class.length && impl.category) {
    const cat = await impl.category(home.class[0].type_id, 1, {});
    console.log('CATEGORY', home.class[0], 'list=', (cat.list || []).length, 'pagecount=', cat.pagecount);
    if (!first && cat.list?.length) first = cat.list[0];
}
if (impl.search) {
    const s = await impl.search(wd, 1);
    console.log('SEARCH', wd, 'list=', (s.list || []).length, JSON.stringify((s.list || []).slice(0, 3)).slice(0, 400));
    if (s.list?.length) first = s.list[0];
}
if (first && impl.detail) {
    const d = await impl.detail(first.vod_id);
    const v = (d.list || [])[0];
    console.log('DETAIL', v ? v.vod_name : 'EMPTY', 'from=', v?.vod_play_from, 'url=', String(v?.vod_play_url || '').slice(0, 300));
    if (v && v.vod_play_url && impl.play) {
        const firstEp = v.vod_play_url.split('$$$')[0].split('#')[0];
        const epId = firstEp.includes('$') ? firstEp.split('$').slice(1).join('$') : firstEp;
        const p = await impl.play((v.vod_play_from || '').split('$$$')[0], epId);
        console.log('PLAY', JSON.stringify(p).slice(0, 400));
    }
}
