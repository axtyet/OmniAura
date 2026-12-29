// 咖啡|体育 (自己实现): 咖啡直播公开赛程接口, 主播 stream_url 直播流
import { UA_PC, absUrl } from '../lib/http.js';
import { vod, pageResult } from '../util/native.js';
export const meta = { key: 'sportkafei', name: '咖啡|体育', type: 3, searchable: 1, filterable: 1, quickSearch: 1 };
const BASE = 'https://www.kafeizhibo.cc';
const CLASSES = [['all', '全部'], ['1', '足球'], ['2', '篮球']];
const H = { ua: UA_PC, timeout: 20000, headers: { Referer: BASE + '/index.html' } };

// 该站响应为分块传输, 工程 axios 层会报 maxContentLength 错误, 改用 fetch
async function getJson(url, opts = {}) {
    for (let i = 0; i < 3; i++) {
        try {
            const r = await fetch(url, { headers: { 'User-Agent': UA_PC, ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 20000) });
            if (r.ok) return await r.json();
        } catch (e) { /* retry */ }
    }
    return null;
}
function statusText(s) {
    return { live: '直播中', upcoming: '未开始', finished: '已结束' }[s] || s || '';
}
function toVod(m) {
    const pic = m.screenshot ? absUrl(BASE, m.screenshot) : (m.home_team_logo || '');
    return vod(m.id, `${m.league_name || ''} ${m.home_team || ''} vs ${m.away_team || ''}`.trim(), pic,
        `${m.start_time || ''} ${statusText(m.status)} ${m.home_score ?? ''}:${m.away_score ?? ''}`.trim());
}
async function fetchSchedule(type, page, size = 30) {
    let j = null;
    for (let i = 0; i < 3 && !j?.data?.length; i++) {
        j = await getJson(`${BASE}/api/v1/schedule?type=${type}&page=${page}&size=${size}&platform=pc`, H);
    }
    return { list: (j?.data || []).map(toVod), total: j?.total || 0, raw: j?.data || [] };
}
export const impl = {
    async home() {
        const { list } = await fetchSchedule('all', 1);
        return { class: CLASSES.map(([type_id, type_name]) => ({ type_id, type_name })), list };
    },
    async category(id, page = 1) {
        const r = await fetchSchedule(id || 'all', page);
        return pageResult(r.list, page, Math.max(1, Math.ceil(r.total / 30)), 30);
    },
    async search(wd, page = 1) {
        const { raw } = await fetchSchedule('all', 1, 100);
        const list = raw.filter((m) => `${m.league_name}${m.home_team}${m.away_team}`.includes(wd)).map(toVod);
        return pageResult(list, page, 1, 30);
    },
    async detail(id) {
        // 在最近赛程里找该场, 取主播直播流; 找不到则回退房间页
        let match = null;
        for (const type of ['all', '1', '2']) {
            const { raw } = await fetchSchedule(type, 1, 100);
            match = raw.find((m) => String(m.id) === String(id));
            if (match) break;
        }
        if (!match) {
            return { list: [vod(id, '咖啡直播比赛 ' + id, '', '', {
                vod_play_from: '咖啡直播', vod_play_url: '打开比赛页$' + BASE + '/index.html#/room/' + id,
            })] };
        }
        const archors = (match.archors || []).filter((a) => a.stream_url);
        const eps = archors.map((a, i) => `${a.name || '直播' + (i + 1)}$${a.stream_url}`).join('#');
        const v = toVod(match);
        return { list: [vod(v.vod_id, v.vod_name, v.vod_pic, v.vod_remarks, {
            vod_content: eps ? '' : '暂无直播信号, 点击打开比赛页。',
            vod_play_from: '咖啡直播',
            vod_play_url: eps || ('打开比赛页$' + BASE + '/index.html#/room/' + id),
        })] };
    },
    async play(flag, id) {
        const url = String(id);
        return { parse: /\.(m3u8|flv)(\?|$)/i.test(url) ? 0 : 1, url, header: { Referer: BASE + '/' } };
    },
};
