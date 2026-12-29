import { makeMacCMS } from '../lib/maccms.js';
import { cleanText } from '../lib/http.js';
import { vod } from '../util/native.js';
export const meta = { key: 'wouniu', name: '蜗牛|4K', type: 40, searchable: 1, filterable: 1, quickSearch: 1 };
// 网盘站: 详情页网盘链接登录后可见, 游客仅见资源标题; 线路=网盘分组, 集名=资源标题, 链接回详情页
export const impl = makeMacCMS({
    hosts: ['https://wn4k.com'],
    catPath: (id, page) => `/vodtype/${id}-${page}/`,
    detailPath: (id) => `/voddetail/${id}/`,
    searchPath: (w) => `/vodsearch/-------------/?wd=${w}`,
    detailFallback: async ($, r) => {
        const name = cleanText($('h1').first().text()) || cleanText($('title').text()).split('-')[0].trim();
        let pic = '';
        $('img').each((_, img) => {
            const s = $(img).attr('data-original') || $(img).attr('data-src') || $(img).attr('src') || '';
            if (s && !/logo|loading|icon/i.test(s) && !pic) pic = s;
        });
        const from = [];
        const urls = [];
        $('.pan-group').each((_, g) => {
            const gname = cleanText($(g).find('.pan-group-title').first().text()) || '网盘';
            const eps = [];
            $(g).find('.pan-link-title').each((i, el) => {
                const t = cleanText($(el).text()).replace(/\$/g, ' ').slice(0, 80) || `资源${i + 1}`;
                eps.push(`${t}$${r.url}`);
            });
            // 已登录时若有真实网盘链接则优先
            $(g).find('a[href^="http"]').each((i, el) => {
                const href = $(el).attr('href');
                if (/pan\.|quark|aliyun|115\.com|uc\.cn|xunlei|123pan/i.test(href)) eps[i] = `${cleanText($(el).text()) || '网盘链接'}$${href}`;
            });
            if (eps.length) { from.push(gname); urls.push(eps.join('#')); }
        });
        const id = (r.url.match(/voddetail\/(\d+)/) || [])[1] || '';
        return { list: [vod(id, name, pic.startsWith('http') ? pic : 'https://wn4k.com' + pic, '网盘链接需登录', {
            vod_content: cleanText($('.detail-desc,.desc,.intro').first().text()),
            vod_play_from: from.join('$$$') || '网盘',
            vod_play_url: urls.join('$$$') || `详情页$${r.url}`,
        })] };
    },
});
