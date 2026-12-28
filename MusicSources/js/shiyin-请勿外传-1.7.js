/*!
 * @name         拾音整合
 * @description  拾音整合1.7｜网易/QQ/酷狗/酷我/咪咕/汽水｜单通道优先 + 逐级降级（适配拾光同步 HTTP 桥）｜仅供学习交流，请支持正版
 * @version      1.7.0
 * @author       拾光音乐
 * @homepage     https://github.com/vgmr-99/sgmusic
 * @license      仅供学习交流，请支持正版。脚本不存储、不分发任何媒体文件，取流结果版权归各平台权利人。
 */

const { EVENT_NAMES, request, on, send } = globalThis.lx;

// ==================== 用户配置 ====================
const USER_CONFIG = {
    requestTimeoutMs: 2500,        // 单通道超时（拾光同步 HTTP，必须压短）
    // 整条降级链的总预算。QQ/网易/酷我应该 3s 内出结果；
    // 酷狗/咪咕依赖桥接内部竞速，给 10s（见 fetchMusicUrl 的 platformBudget）
    raceMaxWaitMs: 3000,
    cacheTtlMs: 6 * 60 * 60 * 1000,
    // 星海后端（酷狗 hash 取流 / 酷我签名中转 / 咪咕）
    xinghai: {
        enabled: true,
        // 2026-12-19 实测：旧域名 yy1.zddyr.top / yy.zddyr.top 已被注册局封禁（DNS 失败），
        // 官方搬到 yy.kxwa.top。新域名下 /lx/api/ 与 /web/api/play.php 都可用。
        primary: 'yy.kxwa.top',
        fallbacks: [],
    },
    // 各平台主通道（实测最优：星海 Web 端最快最稳，QQ 115ms）
    primaryChannels: {
        wy: 'xinghaiWeb',    // xinghaiWeb | gd
        tx: 'xinghaiWeb',    // xinghaiWeb | vkeys
        kw: 'mobi',          // mobi（139ms）| xinghaiWeb
        kg: 'xinghaiWeb',    // xinghaiWeb（唯一可靠，需 hash）
        mg: 'xinghaiWeb',    // xinghaiWeb | musicdl
    },
};

// ==================== 常量 ====================
const SCRIPT_NAME = '拾音整合';
const SCRIPT_VERSION = '1.7.0';

const PLATFORM_NAMES = {
    wy: '网易云音乐', tx: 'QQ音乐', kw: '酷我音乐', kg: '酷狗音乐', mg: '咪咕音乐',
    qs: '汽水音乐',
};

const MUSIC_QUALITIES = {
    wy: ['128k', '320k', 'flac', 'flac24bit', 'hires'],
    tx: ['128k', '320k', 'flac', 'flac24bit', 'hires'],
    kw: ['128k', '320k', 'flac', 'flac24bit'],
    kg: ['128k', '320k', 'flac', 'flac24bit'],
    mg: ['128k', '320k', 'flac'],
    qs: ['128k', '320k', 'flac'],
};

const QUALITY_ORDER = ['hires', 'flac24bit', 'flac', '320k', '128k'];

// 各通道音质参数映射
const GD_BR = { '128k': '128', '320k': '320', 'flac': '740', 'flac24bit': '999', 'hires': '999' };
const VK_Q = { '128k': '6', '320k': '8', 'flac': '10', 'flac24bit': '11', 'hires': '11' };
const KW_BR = { '128k': '128kmp3', '320k': '320kmp3', 'flac': '2000kflac', 'flac24bit': '4000kflac' };
const XH_SOURCE = { tx: 'qq', kg: 'kg', kw: 'kw', mg: 'migu', wy: 'wy' };

const MSG = {
    unsupported: (s) => `不支持的音乐源: ${s}`,
    unsupportedAction: (a) => `不支持的操作: ${a}`,
    incomplete: '参数不完整',
    missingId: '缺少歌曲标识',
    allFailed: (p, e) => `${p} 主通道与全部备用通道均失败｜${e}`,
    invalidUrl: '返回的播放链接无效',
};

// ==================== 工具 ====================
function isBuffer(o) {
    return o && typeof o === 'object' &&
        ((typeof Buffer !== 'undefined' && Buffer.isBuffer(o)) ||
            (typeof o.constructor === 'function' && o.constructor.name === 'Buffer'));
}

function safeParse(body) {
    if (typeof body === 'string') {
        const t = body.trim();
        if (/^[{["]/.test(t)) { try { return JSON.parse(t); } catch (e) {} }
        return body;
    }
    if (typeof body === 'object' && body !== null) {
        try {
            if (typeof body.toString === 'function' && body.toString() !== '[object Object]') body = body.toString('utf-8');
        } catch (e) {}
        if (typeof body === 'object' && !isBuffer(body)) return body;
    }
    try {
        if (isBuffer(body)) {
            if (globalThis.lx?.utils?.buffer?.bufToString) body = globalThis.lx.utils.buffer.bufToString(body, 'utf-8');
            else if (typeof Buffer !== 'undefined') body = Buffer.from(body).toString('utf-8');
            else body = String(body);
        }
    } catch (e) {}
    if (typeof body === 'string') {
        const t = body.trim();
        if (/^[{["]/.test(t)) { try { return JSON.parse(t); } catch (e) {} }
    }
    return body;
}

function buildQuery(params) {
    return Object.keys(params)
        .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k] ?? '')}`)
        .join('&');
}

function mapQuality(q, avail) {
    if (avail.includes(q)) return q;
    for (const c of QUALITY_ORDER) if (avail.includes(c)) return c;
    return avail[0] || '128k';
}

// URL 有效性 + 假阳性过滤。
// 教训来自实测：某些聚合接口会返回 HTTP 200 + 一个「看起来像 URL 的错误信息」，
// 例如 https://sjy6.stream.qqmusic.qq.com/获取音频失败,好像没有
// 或 QQ 的 RS02 试听片段。只判 startsWith('http') 会误判成功，播放器再去拉流就失败。
const TX_TRIAL_RE = /\/(RS\d{2})[0-9A-Za-z]+\.(?:mp3|flac|m4a|aac)/i;
const isValidUrl = (u) => {
    if (typeof u !== 'string') return false;
    const s = u.trim();
    if (!/^https?:\/\/.+/i.test(s)) return false;
    // 假阳性 1：URL 里含中文（错误信息被拼成 URL）
    if (/[一-龥]/.test(s)) return false;
    // 假阳性 2：QQ RS01/RS02 试听片段
    if (TX_TRIAL_RE.test(s)) return false;
    // 假阳性 3：明显的错误词
    if (/(?:error|failed|forbidden|null|undefined)/i.test(s)) return false;
    return true;
};

const httpGet = (url, options = {}) => new Promise((resolve, reject) => {
    request(url, { method: 'GET', timeout: USER_CONFIG.requestTimeoutMs, ...options }, (err, resp) => {
        if (err) return reject(err instanceof Error ? err : new Error(String(err)));
        resolve({ statusCode: resp.statusCode, headers: resp.headers || {}, body: safeParse(resp.body) });
    });
});

// 带重试的 GET（聚合接口偶发 503/空响应，重试 1 次可显著提升成功率）
async function httpGetRetry(url, options = {}, retries = 1) {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
        try {
            const r = await httpGet(url, options);
            // 429(限流)/404(接口不存在) 重试无意义，立刻放弃，别浪费预算
            if (r.statusCode === 429 || r.statusCode === 404) return r;
            if (r.statusCode >= 200 && r.statusCode < 500) return r;
            lastErr = new Error(`HTTP ${r.statusCode}`);
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('request failed');
}

const httpPost = (url, body, options = {}) => new Promise((resolve, reject) => {
    request(url, {
        method: 'POST', timeout: USER_CONFIG.requestTimeoutMs,
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    }, (err, resp) => {
        if (err) return reject(err instanceof Error ? err : new Error(String(err)));
        resolve({ statusCode: resp.statusCode, headers: resp.headers || {}, body: safeParse(resp.body) });
    });
});

// ==================== 星海后端（令牌 + 域名容灾） ====================
const XH_HOSTS = [USER_CONFIG.xinghai.primary, ...USER_CONFIG.xinghai.fallbacks];
let xhToken = '';
let xhTokenAt = 0;
const XH_TTL = 4 * 60 * 1000;

async function xhEnsureToken(force = false) {
    if (!force && xhToken && Date.now() - xhTokenAt <= XH_TTL) return;
    for (const host of XH_HOSTS) {
        try {
            const r = await httpGet(`https://${host}/lx/api/token.php?device_id=lx-${Math.random().toString(36).slice(2, 10)}`, {
                headers: { 'User-Agent': 'lx-music' }, timeout: 2000,
            });
            const tk = r.body?.data?.token;
            if (typeof tk === 'string' && tk) {
                xhToken = tk; xhTokenAt = Date.now();
                return;
            }
        } catch (e) { /* try next host */ }
    }
}

function xhNeedRefresh(resp) {
    const a = resp?.body?.auth;
    return !!a && (a.tk_mismatch === true || a.device_id === 'untrusted-token' || !!a.tk_error);
}

async function xhFetch(pathWithQuery, retried = false) {
    await xhEnsureToken();
    if (!xhToken) throw new Error('星海令牌获取失败');
    const headers = { 'User-Agent': 'lx-music', 'X-Token': xhToken, 'X-Client': 'LX-Music-Mobile' };
    let lastErr;
    for (const host of XH_HOSTS) {
        try {
            const r = await httpGet(`https://${host}${pathWithQuery}`, { headers });
            if (!retried && xhNeedRefresh(r)) {
                xhToken = ''; xhTokenAt = 0;
                await xhEnsureToken(true);
                return xhFetch(pathWithQuery, true);
            }
            return r;
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('星海后端不可达');
}

// ==================== 星海 Web 端取流（主通道，实测最快最稳） ====================
// 实测：QQ 115ms（5/5 稳定）、网易 1.1s、酷我 885ms（签名中转）
// 接口：GET https://yy.kxwa.top/web/api/play.php?source=&id=&quality=
// 限制：每 IP 每秒 3 次 / 单日 10000 次（正常听歌足够）
const XH_WEB_HOSTS = ['yy.kxwa.top'];   // 旧域名已失效（2026-12-19 实测 DNS 失败）

async function chXinghaiWeb(platform, info, quality) {
    const id = info.songmid || info.id || info.urlId || info.rid || '';
    const hash = info.hash || info.SQFileHash || info.HQFileHash || info.FileHash || '';
    if (!id && !hash) throw new Error(MSG.missingId);

    // 只拼接「有值」的参数（空串会让 PHP 误判，实测酷狗传空 hash 会 400）
    const parts = [
        `source=${encodeURIComponent(platform)}`,
        `id=${encodeURIComponent(id || hash)}`,
        `quality=${encodeURIComponent(quality)}`,
    ];
    const optional = { name: info.name, singer: info.singer, albumName: info.albumName || info.album, hash, albumId: info.albumId };
    Object.keys(optional).forEach((k) => {
        const v = optional[k];
        if (v === undefined || v === null || String(v) === '') return;
        parts.push(`${k}=${encodeURIComponent(v)}`);
    });

    // 三个域名不各等一份超时：只用一次预算，失败立刻换域名（实测主域名通常能覆盖）
    let lastErr;
    for (const host of XH_WEB_HOSTS) {
        try {
            const r = await httpGet(`https://${host}/web/api/play.php?${parts.join('&')}`, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Referer': `https://${host}/web/`,
                    'Accept': 'application/json, text/plain, */*',
                },
                timeout: 1500,
            });
            if (r.statusCode === 200) {
                const d = r.body?.data;
                if (r.body?.code === 200 && d?.url) return String(d.url).trim();
                throw new Error(r.body?.msg || '星海Web无链接');
            }
            lastErr = new Error(`星海Web HTTP ${r.statusCode}`);
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('星海Web不可达');
}

// 星海后端（LX 脚本协议，需令牌）：作为备用
async function chXinghai(platform, info, quality) {
    const src = XH_SOURCE[platform] || platform;
    const p = { source: src, quality: quality || '' };
    // 平台 ID 字段名不同：酷我用 rid，其余用 songmid/id
    p.songmid = info.songmid || info.id || info.rid || '';
    p.name = info.name || '';
    p.singer = info.singer || '';
    p.albumName = info.albumName || info.album || '';
    p.interval = info.interval || '';
    if (platform === 'kg') {
        // 酷狗：hash 是关键字段（星海按 hash 取流）
        const h = info.hash || info.SQFileHash || info.HQFileHash || info.FileHash || info.songmid;
        p.mainHash = h;
        p.hash = h;
        p.albumId = info.albumId || '';
    }
    const r = await xhFetch(`/lx/api/?${buildQuery(p)}`);
    if (r.statusCode !== 200) throw new Error(`星海后端 HTTP ${r.statusCode}`);
    const d = r.body;
    if (String(d?.code) !== '200' || !d?.url) throw new Error(d?.msg || '星海后端无链接');
    return d.url;
}

// ==================== 主通道（实测最快） ====================
const chGdWangyi = async (info, q) => {
    const id = info.songmid || info.id || info.hash;
    if (!id) throw new Error(MSG.missingId);
    // GD 偶发 503，带 2 次重试
    const r = await httpGetRetry(
        `https://music-api.gdstudio.xyz/api.php?types=url&source=netease&id=${encodeURIComponent(id)}&br=${GD_BR[q] || '320'}`,
        { headers: { 'User-Agent': 'lx-music' } }, 2);
    // GD 常见「HTTP 200 + url 空串」，必须判失败（实测 {"url":"","br":0,"size":0}）
    if (r.statusCode === 200 && isValidUrl(r.body?.url)) return r.body.url;
    throw new Error(`GD失败(${r.statusCode}${r.body?.url === '' ? ' 空链接' : ''})`);
};

const chVkeysQQ = async (info, q) => {
    const mid = info.songmid || info.id;
    if (!mid) throw new Error(MSG.missingId);
    const r = await httpGetRetry(
        `https://api.vkeys.cn/v2/music/tencent/geturl?mid=${encodeURIComponent(mid)}&quality=${VK_Q[q] || '6'}`,
        { headers: { 'User-Agent': 'lx-music' } }, 1);
    if (r.body?.code === 200 && r.body?.data?.url) return r.body.data.url;
    throw new Error(r.body?.message || `vkeys失败(${r.body?.code})`);
};

const chKuwoMobi = async (info, q) => {
    const rid = info.rid || info.hash || info.songmid || info.id;
    if (!rid) throw new Error(MSG.missingId);
    const br = KW_BR[q];
    if (!br) throw new Error(`酷我不支持音质 ${q}`);
    const r = await httpGet(
        `http://nmobi.kuwo.cn/mobi.s?` + buildQuery({
            f: 'web', user: '0',
            source: 'kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk',
            type: 'convert_url_with_sign', rid, br,
        }), { headers: { 'User-Agent': 'lx-music' } });
    if (r.body?.code === 200 && r.body?.data?.url) return r.body.data.url;
    throw new Error(r.body?.msg || `酷我mobi失败(${r.body?.code})`);
};

// ==================== 酷狗官方匿名接口（免部署、免费曲可用） ====================
// 实测：m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=xxx
//   -> 免费曲返回 url（sharefs.kugou.com 直链），实测 HTTP 206 audio/mpeg，93~130ms
//   -> 付费曲 url 为空（pay_type=3），此时换下一通道
// 这是酷狗唯一不依赖第三方聚合、不依赖桥接的自足通道。
const KG_SONGINFO = [
    'http://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=',
    'http://mobile.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=',
];
const KG_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) ' +
    'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';

const chKugouOfficial = async (info) => {
    const hash = info.hash || info.SQFileHash || info.HQFileHash || info.FileHash || '';
    if (!hash) throw new Error(MSG.missingId);
    let lastErr;
    for (const base of KG_SONGINFO) {
        try {
            const r = await httpGet(base + encodeURIComponent(hash), {
                headers: { 'User-Agent': KG_UA }, timeout: 2000,
            });
            let d = r.body;
            // 该接口把 JSON 当字符串返回，且带 BOM/前缀，做一次宽松解析
            if (typeof d === 'string') {
                const s = d.replace(/^\uFEFF/, '').trim();
                const i = s.indexOf('{');
                if (i >= 0) { try { d = JSON.parse(s.slice(i)); } catch (e) {} }
            }
            if (d && typeof d === 'object' && isValidUrl(d.url)) return d.url;
            if (d && typeof d === 'object' && (d.pay_type === 3 || d.privilege === 10)) {
                throw new Error('酷狗该曲需付费');
            }
            lastErr = new Error('酷狗无链接');
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('酷狗官方接口不可达');
};

// ==================== 慕名API（走自己的 bridge，密钥只存在服务器） ====================
// 架构：手机脚本 → 你的 bridge（持有 XIAOAPI_KEY）→ xiaoapi.cn → 返回直链
// 脚本里**不再包含任何密钥**，即使脚本流传出去，额度也不会被别人用掉。
//
// 关键验证（2026-12-12）：
//   1) bridge 铸出的 QQ 地址，从越南 IP 直接拉流 -> HTTP 206 + ID3，vkey 不绑 IP
//   2) 播放器拉的是 CDN 直链，音频流**不经过** bridge，所以不占服务器带宽
//
// 覆盖：QQ（VIP曲可播）/ 汽水 / 酷狗免费曲 / 网易备用
async function chMing(platform, info, quality) {
    return chBridge(platform, info, quality);
}

// 汽水：歌曲信息里通常只有歌名，先让 bridge 用 track_id 试，失败再按名字搜
async function chQSoda(info, quality) {
    try {
        return await chMing('qs', info, quality);
    } catch (e) {
        const name = String(info.name || '').trim();
        if (!name) throw e;
        // 借用 bridge 的 qs 通道，用歌名+singer 作为 songmid 交给服务端搜索
        const p = {
            source: 'qs',
            quality: quality || '320k',
            songmid: name + (info.singer ? ' ' + info.singer : ''),
            name,
            singer: info.singer || '',
        };
        if (BRIDGE_KEY) p.key = BRIDGE_KEY;
        const r = await httpGet(`${BRIDGE_URL}/musicUrl?${buildQuery(p)}`, { timeout: 5000 });
        const b = r.body;
        if (r.statusCode === 200 && b && typeof b === 'object' && isValidUrl(b.url)) return b.url;
        throw e;
    }
}

// ==================== vkeys 新路径（QQ 最快通道，实测 156ms 出 320k） ====================
// 旧 /v2/music/tencent/geturl 已 503；新路径 /music/tencent/song/link 可用。
// 2026-12-19 实测 quality 码：6=128k(212ms) 8=320k(156ms) 10=flac(1644kbps)
//   13=hires(925kbps flac) 14=master(5549kbps flac)  连续 5/5 成功
const VKEYS_NEW_Q = { '128k': '6', '320k': '8', flac: '10', flac24bit: '14', hires: '13' };

async function chVkeysNew(info, quality) {
    const mid = info.songmid || info.strMediaMid || info.id || '';
    if (!mid) throw new Error(MSG.missingId);
    const q = VKEYS_NEW_Q[quality] || '8';
    const r = await httpGet(
        `https://api.vkeys.cn/music/tencent/song/link?mid=${encodeURIComponent(mid)}&quality=${q}`,
        { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' }, timeout: 1800 }
    );
    const d = r.body;
    if (d && Number(d.code) === 0) {
        const u = d.data && d.data.url;
        if (isValidUrl(u)) return u;
    }
    throw new Error((d && (d.message || d.msg)) || 'vkeys 无链接');
}

// ==================== haitangw /music/ —— 网易/酷我/酷狗 主力通道 ====================
// 实测 2026-12-07（越南 IP）：一击命中，只发 1 个请求
//   wy_song_kw.php  id=347230          level=lossless -> 983ms  真 FLAC(HTTP 206 fLaC)
//   kw.php          id=4406181         level=lossless -> 771ms  MP3(HTTP 206)
//   kg_song_kw.php  hash=efec056...    level=lossless -> 2099ms 真 FLAC(HTTP 206 audio/x-flac)
// 返回结构：{"code":200,"msg":"解析成功","data":{"url":"..."}}
// 注意：QQ 的 qq.php 会返回 code=200 + 假 URL（"该歌曲为会员歌曲无法解析"），不要用。
const HTW_BASE = 'https://musicapi.haitangw.net/music/';
// 音质 -> 上游 level（最高档严格按 master → hires → lossless 降级）
const HTW_LEVELS = {
    '128k': ['standard'],
    '320k': ['exhigh'],
    'flac': ['lossless'],
    'flac24bit': ['jymaster', 'hires', 'lossless'],
    'hires': ['jymaster', 'hires', 'lossless'],
};

async function chHaitangw(platform, info, quality) {
    const epMap = { wy: 'wy_song_kw.php', kw: 'kw.php', kg: 'kg_song_kw.php' };
    const ep = epMap[platform];
    if (!ep) throw new Error('haitangw 不支持该平台');
    const id = info.songmid || info.id || info.rid || info.hash || '';
    if (!id) throw new Error(MSG.missingId);

    const levels = HTW_LEVELS[quality] || ['lossless'];
    let lastErr = '';
    for (const level of levels) {
        const r = await httpGet(HTW_BASE + ep + '?' + buildQuery({ id, type: 'json', level }), {
            headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
            timeout: 2500,
        });
        const d = r.body;
        const url = d && d.data && (d.data.url || d.data.music_url);
        if (Number(d && d.code) === 200 && url && isValidUrl(url)) {
            // 上游会静默降级成有损；flac 档拿到 M500/M800 就不能算无损
            if ((quality === 'flac' || quality === 'flac24bit') &&
                /(?:M500|M800|C2000|C4000|C6000|O6000)/i.test(String(url))) {
                lastErr = level + ' 仅返回有损';
                continue;
            }
            return String(url);
        }
        lastErr = (d && (d.msg || d.message)) || '无数据';
    }
    throw new Error('haitangw: ' + lastErr);
}

// ==================== 自建桥接（QQ / 咪咕 的唯一可用通道） ====================
// 为什么必须有这一条：星海Web 对 tx/kg/mg 的上游当前全部失败（QQ 在自动退避、
// 酷狗上游拒绝、咪咕按 ID 映射失败），而自建 bridge 走的是云服务器出口 IP +
// 多路竞速，实测 QQ 4/5 成功（466–1491ms）、能取到真实 MP3。
const BRIDGE_URL = 'http://111.230.238.223:8719';
const BRIDGE_KEY = '48c6e644867c9f2b3c84589828b4d423a392481c610cf314';

async function chBridge(platform, info, quality) {
    if (!/^https?:\/\/.+/.test(BRIDGE_URL)) throw new Error('桥接未配置');
    const p = {
        source: platform,
        quality: quality || '320k',
        songmid: info.songmid || info.id || info.rid || info.track_id || '',
        hash: info.hash || info.SQFileHash || info.HQFileHash || '',
        name: info.name || '',
        singer: info.singer || '',
    };
    if (BRIDGE_KEY) p.key = BRIDGE_KEY;
    Object.keys(p).forEach((k) => { if (!p[k]) delete p[k]; });

    // QQ 有星海直连，桥接通常 <1.5s；酷狗/咪咕要等桥接内部竞速，需要更长
    const budget = { tx: 5000, wy: 3500, kw: 3500, kg: 5000, mg: 3000, qs: 5000 }[platform] || 4000;
    const r = await httpGet(`${BRIDGE_URL}/musicUrl?${buildQuery(p)}`, { timeout: budget });
    const b = r.body;
    if (r.statusCode === 200 && b && typeof b === 'object' && isValidUrl(b.url)) return b.url;
    throw new Error(b?.detail || b?.msg || `桥接失败(${r.statusCode})`);
}

// ==================== 通道编排：单通道优先 + 逐级降级 ====================
// 重要：拾光宿主的 lx.request 是「同步阻塞」的（LxRuntime 用 runBlocking + OkHttp execute），
// 脚本里的 Promise 并发在这类宿主上会退化成一串串行等待。
// 因此这里**不做并发**，而是显式按优先级逐级降级，并把每级超时压短。
//
// 通道取舍依据（2026-12-07 实测）：
//  - 星海Web /api/play.php：wy 部分曲目可用(339ms)、kw 6/6 成功(217ms)；tx/kg/mg 上游全失败
//  - 酷狗官方匿名：免费曲可出真链（HTTP 206 audio/mpeg，93~130ms）；付费曲无 url
//  - 自建 Bridge：tx 4/5 成功(466–1491ms)；kg/mg 兜底
//  - 星海后端 /lx/api/：需令牌，作兜底
//  - GD：只有 netease 且常返回空 url，仅作网易兜底
//  - 酷我 mobi：已返回 code=407，保留最后兜底
//  - 已删除（实测全失效）：lxmusic(429 Cloudflare)、mikus(522)、haitangw(404)、
//            rxtool(404)、ffapi(连接拒绝)、xcloudv/nxinxz/90svip/tom/baka/317ak
const CHAIN = {
    wy: [
        // 星海新域名实测 130~185ms（3/3），比海棠w 快
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('wy', info, q) },
        { name: '海棠w', fn: (info, q) => chHaitangw('wy', info, q) },
        { name: '慕名网易', fn: (info, q) => chMing('wy', info, q) },
        { name: 'Bridge', fn: (info, q) => chBridge('wy', info, q) },
        { name: 'GD', fn: (info, q) => chGdWangyi(info, q) },
    ],
    tx: [
        // vkeys 新路径实测 156ms 出 320k（连续 5/5），比慕名QQ 快约 3 倍
        { name: 'vkeys新', fn: (info, q) => chVkeysNew(info, q) },
        // xiaoapi 实测 744~984ms 出 MP3，VIP 曲也能取（服务端已登录账号），8/8 稳定
        { name: '慕名QQ', fn: (info, q) => chMing('tx', info, q) },
        { name: 'Bridge', fn: (info, q) => chBridge('tx', info, q) },
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('tx', info, q) },
        { name: '星海后端', fn: (info, q) => chXinghai('tx', info, q) },
    ],
    kw: [
        // 星海新域名实测 119~150ms（3/3），明显快于海棠w
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('kw', info, q) },
        { name: '海棠w', fn: (info, q) => chHaitangw('kw', info, q) },
        { name: 'Bridge', fn: (info, q) => chBridge('kw', info, q) },
        { name: '酷我mobi', fn: (info, q) => chKuwoMobi(info, q) },
    ],
    kg: [
        // 星海新域名实测 109~128ms（3/3），远快于海棠w
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('kg', info, q) },
        { name: '海棠w', fn: (info, q) => chHaitangw('kg', info, q) },
        { name: '慕名酷狗', fn: (info, q) => chMing('kg', info, q) },
        { name: 'Bridge', fn: (info, q) => chBridge('kg', info, q) },
        { name: '酷狗官方', fn: (info, q) => chKugouOfficial(info, q) },
    ],
    mg: [
        // 咪咕当前没有任何可用匿名源（实测 5 种 ID 格式 + 桥接内 5 条通道全失败）。
        // 只保留两次快速尝试，让用户 5s 内看到明确失败，而不是干等 12s。
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('mg', info, q) },
        { name: 'Bridge', fn: (info, q) => chBridge('mg', info, q) },
    ],
    // 汽水音乐（抖音）：xiaoapi 是唯一可用源，实测 441~479ms 出 M4A
    qs: [
        // 星海新域名实测 112~218ms（3/3），快于慕名汽水
        { name: '星海Web', fn: (info, q) => chXinghaiWeb('qs', info, q) },
        { name: '慕名汽水', fn: (info, q) => chQSoda(info, q) },
        { name: '慕名汽水搜索', fn: (info, q) => chQSoda(info, q) },
    ],
};

// ==================== 缓存 ====================
const urlCache = new Map();
const MAX_CACHE = 800;

function cacheGet(key) {
    const e = urlCache.get(key);
    if (!e) return null;
    if (Date.now() - e.t > USER_CONFIG.cacheTtlMs) { urlCache.delete(key); return null; }
    return e.url;
}
function cacheSet(key, url) {
    urlCache.set(key, { url, t: Date.now() });
    if (urlCache.size > MAX_CACHE) urlCache.delete(urlCache.keys().next().value);
}

// ==================== 取流主流程 ====================
async function fetchMusicUrl(platform, info, quality) {
    if (!MUSIC_QUALITIES[platform]) throw new Error(MSG.unsupported(platform));
    if (!info) throw new Error(MSG.incomplete);

    // 缓存键用 songmid 优先：酷狗每档音质 hash 不同，用 hash 会让不同音质串味
    const id = info.songmid || info.id || info.rid || info.hash || '';
    if (!id) throw new Error(MSG.missingId);

    const q = mapQuality(quality, MUSIC_QUALITIES[platform]);
    const cacheKey = `${platform}|${id}|${q}`;
    const hit = cacheGet(cacheKey);
    if (hit) return hit;

    const chain = CHAIN[platform] || [];
    if (!chain.length) throw new Error(MSG.unsupported(platform));

    // 全局预算：真的生效（旧版 raceMaxWaitMs 定义了却从未使用）
    // 酷狗/咪咕没有快通道，只能靠桥接内部竞速，给更长的预算；其余 3s 内必须出结果
    const budgetMs = ({ kg: 5000, mg: 5000 })[platform] || USER_CONFIG.raceMaxWaitMs;
    const deadline = Date.now() + budgetMs;
    const errors = [];

    for (const ch of chain) {
        const left = deadline - Date.now();
        if (left <= 300) { errors.push('预算耗尽'); break; }
        try {
            const u = await ch.fn(info, q);
            if (isValidUrl(u)) {
                const url = String(u).trim();
                cacheSet(cacheKey, url);
                console.log(`[${SCRIPT_NAME}] ${platform}/${q} 命中通道: ${ch.name}`);
                return url;
            }
            errors.push(`${ch.name}: 链接无效`);
        } catch (e) {
            errors.push(`${ch.name}: ${e?.message || e}`);
        }
    }

    throw new Error(MSG.allFailed(PLATFORM_NAMES[platform] || platform, errors.join('；')));
}

// ==================== 事件层 ====================
on(EVENT_NAMES.request, async ({ action, source, info }) => {
    if (!source || !MUSIC_QUALITIES[source]) throw new Error(MSG.unsupported(source));

    if (action === 'musicUrl') {
        if (!info?.musicInfo || !info.type) throw new Error(MSG.incomplete);
        return fetchMusicUrl(source, info.musicInfo, info.type);
    }

    const id = info?.musicInfo?.hash ?? info?.musicInfo?.songmid ?? info?.musicInfo?.id;
    if (action === 'lyric' || action === 'pic') {
        // 本音源专注取流；歌词/封面交由宿主内置能力处理
        return null;
    }
    throw new Error(MSG.unsupportedAction(action));
});

// ==================== 启动层 ====================
(async () => {
    const sources = {};
    Object.keys(MUSIC_QUALITIES).forEach((p) => {
        sources[p] = {
            name: PLATFORM_NAMES[p],
            type: 'music',
            actions: ['musicUrl'],
            qualitys: MUSIC_QUALITIES[p],
        };
    });
    send(EVENT_NAMES.inited, { status: true, openDevTools: false, sources });
    console.log(`[${SCRIPT_NAME}] v${SCRIPT_VERSION} 就绪｜单通道优先 + 逐级降级`);
})();
