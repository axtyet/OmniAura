// 阿里云盘 / 123云盘 / PikPak / 迅雷云盘 分享解析 (自己实现, 走各家官方网页/客户端接口)
// list: 尽量无凭据列公开分享; play: 必须有配置中心凭据, 无凭据直接提示扫码。
// 统一返回 list {ok,msg,files:[{id,name,size,isDir,extra}]} / play {ok,msg,url,header}
// extra 只放文件定位信息 (不放任何 token, 集 id 会编码 extra)。
import { randomUUID } from 'crypto';
import { request, UA_PC } from './panhttp.js';
import { setPanField } from './store.js';

// ---------------- 通用工具 ----------------
async function apiJson(url, { method, data, headers = {}, timeout = 15000 } = {}) {
    const r = await request(url, {
        method: method || (data !== undefined ? 'POST' : 'GET'),
        data,
        timeout,
        headers: { Accept: 'application/json, text/plain, */*', ...headers },
    });
    let json = null;
    try {
        json = JSON.parse(r.text);
    } catch (e) {
        /* 非 JSON (如 HTML 错误页) */
    }
    return { code: r.code, json, text: r.text, url: r.url, error: r.error };
}
const jsonHeaders = (extra = {}) => ({ 'Content-Type': 'application/json', ...extra });
const fail = (msg) => ({ ok: false, msg, files: [] });
const playFail = (msg) => ({ ok: false, msg, url: '', header: {} });

// 从分享链接 (可能混有「提取码:xxxx」文本) 提取 id 与提取码
function parseShare(shareUrl, idRe) {
    const raw = String(shareUrl || '').trim();
    const m = raw.match(idRe);
    if (!m) return null;
    let pwd = '';
    try {
        // id 正则不含 query, 从匹配位置往后取 ?... 部分拼回 URL 解析
        const tail = raw.slice(m.index + m[0].length);
        const qm0 = tail.match(/^\?[^\s"'<>#]*/);
        const query = qm0 ? qm0[0] : m[0].endsWith('?') ? '?' + (tail.match(/^[^\s"'<>#]*/) || [''])[0] : '';
        const u = new URL('https://' + m[0].replace(/^https?:\/\//, '').replace(/\?$/, '') + query);
        for (const k of ['pwd', 'code', 'share_pwd', 'pass_code', 'password', '提取码']) {
            if (u.searchParams.get(k)) {
                pwd = u.searchParams.get(k);
                break;
            }
        }
        // 形如 ?提取码:xxxx (冒号在 query 里)
        if (!pwd) {
            const q = decodeURIComponent(u.search || '');
            const qm = q.match(/提取码[:：]?\s*([A-Za-z0-9]{3,})/);
            if (qm) pwd = qm[1];
        }
    } catch (e) {
        /* 忽略, 走文本提取 */
    }
    if (!pwd) {
        const tm = raw.match(/提取码[:：]?\s*([A-Za-z0-9]{3,})/);
        if (tm) pwd = tm[1];
    }
    return { id: m[1], pwd: pwd || '', url: m[0], folderId: m[2] || '' };
}

// 文件夹展开: BFS 向下最多 3 层, 文件夹请求预算与文件总数封顶, 防大分享拖死 detail
async function expandFolders(rootFiles, listChildren) {
    const out = [...rootFiles];
    const queue = rootFiles.filter((f) => f.isDir).map((f) => ({ dir: f, depth: 1 }));
    let budget = 25;
    while (queue.length && budget > 0 && out.length < 500) {
        const { dir, depth } = queue.shift();
        budget--;
        let children = [];
        try {
            children = (await listChildren(dir)) || [];
        } catch (e) {
            children = [];
        }
        for (const c of children) {
            out.push(c);
            if (c.isDir && depth < 3) queue.push({ dir: c, depth: depth + 1 });
            if (out.length >= 500) break;
        }
    }
    return out;
}

async function writeBack(key, value, cfg) {
    if (!value) return;
    if (cfg) cfg[key] = value;
    try {
        await setPanField(key, value);
    } catch (e) {
        /* 回写失败不阻断播放 (如本地测试无 db 时走内存) */
    }
}

// ============================================================
// 阿里云盘 alipan.com / aliyundrive.com
// 流程: get_share_token(share_id+share_pwd) -> adrive/v3/file/list (X-Share-Token)
// play: refresh_token 换 access_token -> share 视频预览 m3u8 -> share 下载直链
//       -> 转存到自己云盘后预览/下载直链 (兜底)
// ============================================================
const ALI_API = 'https://api.aliyundrive.com';
const ALI_REFERER = 'https://www.alipan.com/';
let aliTokenCache = { refresh: '', access: '', exp: 0, driveId: '' };

async function aliAccess(cfg) {
    const refresh = String((cfg && cfg.ali_token) || '').trim();
    if (!refresh) return { error: '阿里云盘未配置凭据: 请到配置中心「网盘登录」扫码登录阿里云盘后再播放' };
    if (aliTokenCache.refresh === refresh && aliTokenCache.access && aliTokenCache.exp > Date.now() + 60000) {
        return { access: aliTokenCache.access, driveId: aliTokenCache.driveId };
    }
    let lastErr = '';
    for (const url of ['https://auth.aliyundrive.com/v2/account/token', `${ALI_API}/v2/account/token`]) {
        const r = await apiJson(url, {
            data: { refresh_token: refresh, grant_type: 'refresh_token' },
            headers: jsonHeaders({ Referer: ALI_REFERER }),
        });
        const j = r.json || {};
        if (j.access_token) {
            if (j.refresh_token && j.refresh_token !== refresh) await writeBack('ali_token', j.refresh_token, cfg);
            aliTokenCache = {
                refresh: j.refresh_token || refresh,
                access: j.access_token,
                exp: Date.now() + (Number(j.expires_in) || 7200) * 1000,
                driveId: j.default_drive_id || '',
            };
            return { access: j.access_token, driveId: aliTokenCache.driveId };
        }
        lastErr = j.code || j.message || (r.error ? `网络错误 ${r.error}` : `HTTP ${r.code}`);
        if (r.code === 400) break; // refresh_token 本身无效, 换域名也没用
    }
    return { error: `阿里云盘凭据失效(${lastErr}): 请到配置中心重新扫码登录阿里云盘` };
}

async function aliShareToken(shareId, pwd, access) {
    const headers = jsonHeaders({ Referer: ALI_REFERER });
    if (access) headers.Authorization = `Bearer ${access}`;
    const r = await apiJson(`${ALI_API}/v2/share_link/get_share_token`, {
        data: { share_id: shareId, share_pwd: pwd || '' },
        headers,
    });
    const j = r.json || {};
    if (j.share_token) return { shareToken: j.share_token };
    if (j.code === 'InvalidResource.SharePwd')
        return { error: pwd ? '阿里云盘提取码错误' : '阿里云盘该分享需要提取码, 链接里未带提取码' };
    if (j.code === 'NotFound.ShareLink') return { error: '阿里云盘分享不存在或已失效' };
    return { error: `阿里云盘分享校验失败: ${j.code || j.message || (r.error ? `网络错误 ${r.error}` : `HTTP ${r.code}`)}` };
}

async function aliListPage(shareId, parentId, shareToken, access) {
    const headers = jsonHeaders({ Referer: ALI_REFERER, 'X-Share-Token': shareToken });
    if (access) headers.Authorization = `Bearer ${access}`;
    const files = [];
    let marker = '';
    for (let page = 0; page < 5; page++) {
        const r = await apiJson(`${ALI_API}/adrive/v3/file/list`, {
            data: {
                share_id: shareId,
                parent_file_id: parentId || 'root',
                limit: 100,
                order_by: 'name',
                order_direction: 'ASC',
                ...(marker ? { marker } : {}),
            },
            headers,
        });
        const j = r.json || {};
        if (!Array.isArray(j.items)) {
            if (page === 0) throw new Error(j.code || j.message || `HTTP ${r.code}`);
            break;
        }
        for (const it of j.items) {
            files.push({
                id: it.file_id,
                name: it.name || '',
                size: Number(it.size) || 0,
                isDir: it.type === 'folder',
                extra: { shareId, parentId: it.parent_file_id || parentId || 'root', category: it.category || '', mime: it.mime_type || '' },
            });
        }
        marker = j.next_marker || '';
        if (!marker) break;
    }
    return files;
}

export async function listAli(shareUrl, cfg) {
    const s = parseShare(shareUrl, /(?:alipan\.com|aliyundrive\.com)\/s\/([A-Za-z0-9]+)(?:\/folder\/([A-Za-z0-9]+))?/);
    if (!s) return fail('不是阿里云盘分享链接');
    // 有凭据带上 access (部分分享需登录可见), 刷新失败不阻断公开列表
    let access = '';
    if (cfg && cfg.ali_token) access = (await aliAccess(cfg).catch(() => ({}))).access || '';
    const st = await aliShareToken(s.id, s.pwd, access);
    if (st.error) return fail(st.error);
    try {
        const root = await aliListPage(s.id, s.folderId || 'root', st.shareToken, access);
        const files = await expandFolders(root, (dir) => aliListPage(s.id, dir.id, st.shareToken, access));
        if (!files.length) return fail('阿里云盘分享里没有文件(可能已失效或被和谐)');
        return { ok: true, msg: '', files };
    } catch (e) {
        return fail(`阿里云盘文件列表获取失败: ${e.message}`);
    }
}

// 预览接口返回的转码列表里挑最高画质 m3u8
function pickAliPreviewUrl(j) {
    const list =
        (j && j.video_preview_play_info && j.video_preview_play_info.live_transcoding_task_list) ||
        (j && j.live_transcoding_task_list) ||
        [];
    const ok = list.filter((t) => t && t.url && t.status !== 'failed');
    if (!ok.length) return '';
    const rank = (t) => {
        const id = String(t.template_id || '');
        const num = parseInt(id, 10);
        if (!Number.isNaN(num)) return num;
        if (/FHD|1080/i.test(id)) return 1080;
        if (/HD|720/i.test(id)) return 720;
        if (/SD|480/i.test(id)) return 480;
        if (/LD|360/i.test(id)) return 360;
        return 0;
    };
    ok.sort((a, b) => rank(b) - rank(a));
    return ok[0].url;
}

export async function playAli(shareUrl, cfg, file) {
    if (!cfg || !cfg.ali_token)
        return playFail('阿里云盘未配置凭据: 请到配置中心「网盘登录」扫码登录阿里云盘后再播放');
    const s = parseShare(shareUrl, /(?:alipan\.com|aliyundrive\.com)\/s\/([A-Za-z0-9]+)(?:\/folder\/([A-Za-z0-9]+))?/);
    if (!s) return playFail('不是阿里云盘分享链接');
    if (!file || !file.id) return playFail('阿里云盘未指定要播放的文件');
    const acc = await aliAccess(cfg);
    if (acc.error) return playFail(acc.error);
    const st = await aliShareToken(s.id, s.pwd, acc.access);
    if (st.error) return playFail(st.error);
    const header = { Referer: ALI_REFERER, 'User-Agent': UA_PC };
    const authH = jsonHeaders({ Referer: ALI_REFERER, Authorization: `Bearer ${acc.access}`, 'X-Share-Token': st.shareToken });
    const errors = [];

    // 1) 分享视频预览 (m3u8 转码, 优先)
    let r = await apiJson(`${ALI_API}/v2/file/get_share_link_video_preview_play_info`, {
        data: { share_id: s.id, file_id: file.id, category: 'live_transcoding', template_id: '', get_subtitle_info: true, url_expire_sec: 14400 },
        headers: authH,
    });
    let url = pickAliPreviewUrl(r.json);
    if (url) return { ok: true, msg: '', url, header };
    errors.push(`预览:${(r.json && (r.json.code || r.json.message)) || `HTTP ${r.code}`}`);

    // 2) 分享下载直链 (原文件)
    r = await apiJson(`${ALI_API}/v2/file/get_share_link_download_url`, {
        data: { share_id: s.id, file_id: file.id, expire_sec: 14400 },
        headers: authH,
    });
    url = (r.json && (r.json.download_url || r.json.url)) || '';
    if (url) return { ok: true, msg: '', url, header };
    errors.push(`下载:${(r.json && (r.json.code || r.json.message)) || `HTTP ${r.code}`}`);

    // 3) 兜底: 转存到自己云盘根目录, 再取预览/下载直链
    try {
        let driveId = acc.driveId;
        if (!driveId) {
            const u = await apiJson(`${ALI_API}/v2/user/get`, { data: {}, headers: authH });
            driveId = (u.json && (u.json.default_drive_id || u.json.drive_id)) || '';
        }
        if (!driveId) throw new Error('取不到默认云盘 drive_id');
        const cp = await apiJson(`${ALI_API}/v2/file/copy`, {
            data: { share_id: s.id, file_id: file.id, to_parent_file_id: 'root', to_drive_id: driveId, auto_rename: true },
            headers: authH,
        });
        const newId = cp.json && (cp.json.file_id || (cp.json.data && cp.json.data.file_id));
        if (!newId) throw new Error(`转存失败 ${(cp.json && (cp.json.code || cp.json.message)) || `HTTP ${cp.code}`}`);
        const ownH = jsonHeaders({ Referer: ALI_REFERER, Authorization: `Bearer ${acc.access}` });
        r = await apiJson(`${ALI_API}/v2/file/get_video_preview_play_info`, {
            data: { drive_id: driveId, file_id: newId, category: 'live_transcoding', template_id: '', get_subtitle_info: true, url_expire_sec: 14400 },
            headers: ownH,
        });
        url = pickAliPreviewUrl(r.json);
        if (url) return { ok: true, msg: '', url, header };
        r = await apiJson(`${ALI_API}/v2/file/get_download_url`, {
            data: { drive_id: driveId, file_id: newId, expire_sec: 14400 },
            headers: ownH,
        });
        url = (r.json && (r.json.url || r.json.download_url)) || '';
        if (url) return { ok: true, msg: '', url, header };
        errors.push(`转存后取链:${(r.json && (r.json.code || r.json.message)) || `HTTP ${r.code}`}`);
    } catch (e) {
        errors.push(`转存:${e.message}`);
    }
    return playFail(`阿里云盘取直链失败(${errors.join('; ')}), 凭据可能失效或文件不支持分享播放, 请到配置中心重新扫码后再试`);
}

// ============================================================
// 123云盘 123pan.com / 123684.com / 123865.com / 123912.com / 123pan.cn
// 流程: GET /api/share/get (shareKey+SharePwd+ParentFileId) 列文件
// play: POST /api/share/download/info (Etag/FileID/S3keyFlag/ShareKey/Size) 带 token/cookie
// ============================================================
const P123_HOSTS = ['www.123pan.com', 'www.123684.com', 'www.123865.com', 'www.123912.com', 'www.123pan.cn', '123pan.com', '123684.com', '123865.com', '123912.com', '123pan.cn'];

function p123Bases(shareUrl) {
    let origin = 'https://www.123684.com';
    try {
        const u = new URL(String(shareUrl).match(/https?:\/\/[^\s"'<>]+/)[0]);
        if (P123_HOSTS.includes(u.hostname) || /\.share\.123pan\.cn$/.test(u.hostname)) origin = u.origin;
    } catch (e) {
        /* 用默认域名 */
    }
    // 主域名 www.123pan.com 的 /api 实测会回 HTML, 镜像域名可用; 依次兜底
    return [...new Set([origin, 'https://www.123684.com', 'https://www.123865.com'])];
}

function p123AuthHeaders(cfg) {
    const h = { platform: 'web' };
    const token = String((cfg && cfg.pan123_token) || '').trim().replace(/^Bearer\s+/i, '');
    const cookie = String((cfg && cfg.pan123_cookie) || '').trim();
    if (token) h.Authorization = `Bearer ${token}`;
    if (cookie) {
        if (cookie.includes('=')) h.Cookie = cookie;
        else if (!token) h.Authorization = `Bearer ${cookie.replace(/^Bearer\s+/i, '')}`;
    }
    return h;
}

async function p123ListPage(bases, shareKey, pwd, parentId, cfg) {
    let lastErr = '无响应';
    for (const base of bases) {
        let next = '0';
        const files = [];
        let okBase = false;
        for (let page = 1; page <= 5; page++) {
            const q = new URLSearchParams({
                limit: '100', next, orderBy: 'share_id', orderDirection: 'desc',
                shareKey, SharePwd: pwd || '', ParentFileId: String(parentId || 0), Page: String(page),
            });
            const r = await apiJson(`${base}/api/share/get?${q}`, {
                headers: { Referer: `${base}/s/${shareKey}`, ...p123AuthHeaders(cfg) },
            });
            const j = r.json;
            if (!j || typeof j.code !== 'number') {
                lastErr = r.error ? `网络错误 ${r.error}` : `HTTP ${r.code}`;
                break; // 该域名不通, 换下一个
            }
            okBase = true;
            if (j.code === 5103) throw new Error(pwd ? '123云盘提取码错误' : '123云盘该分享需要提取码, 链接里未带提取码');
            if (j.code !== 0) throw new Error(`123云盘分享解析失败: ${j.message || `code ${j.code}`}`);
            const d = j.data || {};
            if (d.Expired) throw new Error('123云盘分享已过期');
            for (const it of d.InfoList || []) {
                files.push({
                    id: String(it.FileId),
                    name: it.FileName || '',
                    size: Number(it.Size) || 0,
                    isDir: it.Type === 1,
                    extra: {
                        shareKey, parentId: String(it.ParentFileId ?? parentId ?? 0),
                        etag: it.Etag || '', s3KeyFlag: it.S3KeyFlag || '',
                        downloadUrl: it.DownloadUrl || '',
                    },
                });
            }
            next = String(d.Next ?? '-1');
            if (next === '-1' || !(d.InfoList || []).length) break;
        }
        if (okBase) return files;
    }
    throw new Error(`123云盘文件列表获取失败: ${lastErr}`);
}

export async function list123(shareUrl, cfg) {
    const s = parseShare(shareUrl, /(?:123pan\.com|123684\.com|123865\.com|123912\.com|123pan\.cn|share\.123pan\.cn)\/s\/([A-Za-z0-9_-]+?)(?:\.html)?(?:[/?#\s"'<>]|$)/);
    if (!s) return fail('不是123云盘分享链接');
    const bases = p123Bases(shareUrl);
    try {
        const root = await p123ListPage(bases, s.id, s.pwd, 0, cfg);
        const files = await expandFolders(root, (dir) => p123ListPage(bases, s.id, s.pwd, dir.id, cfg));
        if (!files.length) return fail('123云盘分享里没有文件(可能已失效)');
        return { ok: true, msg: '', files };
    } catch (e) {
        return fail(e.message);
    }
}

export async function play123(shareUrl, cfg, file) {
    if (!cfg || (!cfg.pan123_token && !cfg.pan123_cookie))
        return playFail('123云盘未配置凭据: 请到配置中心「网盘登录」扫码登录123云盘后再播放');
    const s = parseShare(shareUrl, /(?:123pan\.com|123684\.com|123865\.com|123912\.com|123pan\.cn|share\.123pan\.cn)\/s\/([A-Za-z0-9_-]+?)(?:\.html)?(?:[/?#\s"'<>]|$)/);
    if (!s) return playFail('不是123云盘分享链接');
    if (!file || !file.id) return playFail('123云盘未指定要播放的文件');
    if (file.extra && file.extra.downloadUrl)
        return { ok: true, msg: '', url: file.extra.downloadUrl, header: { Referer: 'https://www.123684.com/', 'User-Agent': UA_PC } };
    // extra 缺 etag 时重新列一遍定位文件
    let target = file;
    if (!file.extra || !file.extra.etag) {
        const listed = await list123(shareUrl, cfg);
        const found = listed.ok && listed.files.find((f) => String(f.id) === String(file.id) && !f.isDir);
        if (found) target = found;
    }
    const bases = p123Bases(shareUrl);
    let lastErr = '无响应';
    for (const base of bases) {
        const r = await apiJson(`${base}/api/share/download/info`, {
            data: {
                Etag: (target.extra && target.extra.etag) || '',
                FileID: Number(target.id),
                S3keyFlag: (target.extra && target.extra.s3KeyFlag) || '',
                ShareKey: s.id,
                Size: Number(target.size) || 0,
            },
            headers: jsonHeaders({ Referer: `${base}/s/${s.id}`, Origin: base, ...p123AuthHeaders(cfg) }),
        });
        const j = r.json;
        if (!j || typeof j.code !== 'number') {
            lastErr = r.error ? `网络错误 ${r.error}` : `HTTP ${r.code}`;
            continue;
        }
        if (j.code === 0) {
            const d = j.data || {};
            const url = d.DownloadURL || d.DownloadUrl || d.downloadUrl || d.url || '';
            if (url) return { ok: true, msg: '', url, header: { Referer: `${base}/`, 'User-Agent': UA_PC } };
            lastErr = '接口未返回下载地址';
            continue;
        }
        if (j.code === 5112)
            return playFail('123云盘凭据失效或账号无下载流量(需登录/付费下载): 请到配置中心重新扫码登录123云盘, 或确认账号有下载流量后再试');
        return playFail(`123云盘取直链失败: ${j.message || `code ${j.code}`}`);
    }
    return playFail(`123云盘取直链失败: ${lastErr}`);
}

// ============================================================
// PikPak / 迅雷云盘 (同系 drive 接口)
// 流程: GET {api}/drive/v1/share 列分享 (需 x-captcha-token, 由 shield/captcha/init 发放)
// play: refresh_token 换 access_token -> 取 pass_code_token -> share/restore 转存
//       -> 自己云盘文件详情 web_content_link / medias 直链
// PikPak 分享页有 SSR 数据, 无凭据列表优先走 SSR (官方分享页), API 作兜底。
// ============================================================
const DRIVE = {
    pikpak: {
        label: 'PikPak',
        api: 'https://api-drive.mypikpak.com',
        user: 'https://user.mypikpak.com',
        clientId: 'YUMx5nI8ZU8Ap8pm',
        origin: 'https://mypikpak.com',
        credField: 'pikpak_cookie',
        refreshField: 'pikpak_refresh_token',
        re: /mypikpak\.(?:com|net)\/s\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9_-]+))?/,
    },
    xunlei: {
        label: '迅雷云盘',
        api: 'https://api-pan.xunlei.com',
        user: 'https://xluser-ssl.xunlei.com',
        clientId: 'XW5SkOhLDjnOZP7J',
        origin: 'https://pan.xunlei.com',
        credField: 'xunlei_cookie',
        refreshField: 'xunlei_refresh_token',
        re: /pan\.xunlei\.com\/s\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9_-]+))?/,
    },
};
const deviceId = randomUUID().replace(/-/g, '');
const driveTokenCache = {}; // type -> {access, exp, userId}
const captchaCache = {}; // type+action -> {token, exp}

function jwtSub(token) {
    try {
        const p = JSON.parse(Buffer.from(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
        return p.sub || p.user_id || '';
    } catch (e) {
        return '';
    }
}

async function driveRefresh(type, cfg) {
    const conf = DRIVE[type];
    const refresh = String((cfg && cfg[conf.refreshField]) || '').trim();
    if (!refresh) return { error: `${conf.label}无 refresh_token, access_token 过期后需到配置中心重新扫码` };
    const r = await apiJson(`${conf.user}/v1/auth/token`, {
        data: { client_id: conf.clientId, grant_type: 'refresh_token', refresh_token: refresh },
        headers: jsonHeaders({ Referer: `${conf.origin}/` }),
    });
    const j = r.json || {};
    if (!j.access_token)
        return { error: `${conf.label}凭据刷新失败(${j.error_description || j.error || `HTTP ${r.code}`}): 请到配置中心重新扫码登录${conf.label}` };
    await writeBack(conf.credField, j.access_token, cfg);
    if (j.refresh_token && j.refresh_token !== refresh) await writeBack(conf.refreshField, j.refresh_token, cfg);
    driveTokenCache[type] = {
        access: j.access_token,
        exp: Date.now() + (Number(j.expires_in) || 7200) * 1000,
        userId: j.sub || jwtSub(j.access_token),
    };
    return { access: j.access_token, userId: driveTokenCache[type].userId };
}

// 取 access_token: 有 refresh_token 优先刷新 (保证新鲜), 刷新失败退回已存 access_token
async function driveAccess(type, cfg, { forceRefresh = false } = {}) {
    const conf = DRIVE[type];
    const cached = driveTokenCache[type];
    if (!forceRefresh && cached && cached.exp > Date.now() + 60000) return cached;
    if (cfg && cfg[conf.refreshField]) {
        const r = await driveRefresh(type, cfg);
        if (r.access) return driveTokenCache[type];
        if (forceRefresh) return r;
    }
    const access = String((cfg && cfg[conf.credField]) || '').trim().replace(/^Bearer\s+/i, '');
    if (!access) return { error: `${conf.label}未配置凭据: 请到配置中心「网盘登录」扫码登录${conf.label}后再播放` };
    driveTokenCache[type] = { access, exp: Date.now() + 10 * 60 * 1000, userId: jwtSub(access) };
    return driveTokenCache[type];
}

async function captchaToken(type, action, userId) {
    const conf = DRIVE[type];
    const key = `${type}:${action}`;
    const hit = captchaCache[key];
    if (hit && hit.exp > Date.now() + 30000) return hit.token;
    const r = await apiJson(`${conf.user}/v1/shield/captcha/init?client_id=${conf.clientId}`, {
        data: {
            action, captcha_token: '', client_id: conf.clientId, device_id: deviceId,
            meta: { user_id: userId || '' }, redirect_uri: `${conf.origin}/`,
        },
        headers: jsonHeaders({ Referer: `${conf.origin}/` }),
    });
    const token = (r.json && r.json.captcha_token) || '';
    if (token) captchaCache[key] = { token, exp: Date.now() + ((r.json && r.json.expires_in) || 300) * 1000 };
    return token;
}

async function driveReq(type, method, path, { access, userId, body } = {}) {
    const conf = DRIVE[type];
    const action = `${method}:${path.split('?')[0]}`;
    const ct = await captchaToken(type, action, userId).catch(() => '');
    const headers = {
        Referer: `${conf.origin}/`, Origin: conf.origin,
        'x-device-id': deviceId, 'x-client-id': conf.clientId,
    };
    if (ct) headers['x-captcha-token'] = ct;
    if (access) headers.Authorization = `Bearer ${access}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return apiJson(`${conf.api}${path}`, { method, data: body, headers });
}

function driveErrText(conf, r) {
    const j = (r && r.json) || {};
    const detail =
        (Array.isArray(j.details) && j.details[0] && j.details[0].detail) ||
        (Array.isArray(j.error_details) && j.error_details[0] && j.error_details[0].detail) ||
        '';
    if (j.error === 'captcha_invalid')
        return `${conf.label}接口验证码校验未通过(captcha_invalid${detail ? `: ${detail}` : ''}), 该接口需要客户端签名, 当前环境无法通过`;
    if (j.error === 'unauthenticated' || r.code === 401)
        return `${conf.label}凭据失效(unauthenticated): 请到配置中心重新扫码登录${conf.label}`;
    return `${conf.label}接口失败: ${j.error_description || j.error || (r.error ? `网络错误 ${r.error}` : `HTTP ${r.code}`)}`;
}

function mapDriveFile(it, ancestorIds) {
    return {
        id: it.id,
        name: it.name || '',
        size: Number(it.size) || 0,
        isDir: it.kind === 'drive#folder',
        extra: {
            parentId: it.parent_id || '',
            ancestorIds: ancestorIds || [],
            hash: it.hash || '',
            mime: it.mime_type || '',
        },
    };
}

// API 列分享一层; 返回 {files, passCodeToken} 或 {error}
async function driveShareList(type, shareId, pwd, parentId, ancestorIds, auth) {
    const conf = DRIVE[type];
    const files = [];
    let passCodeToken = '';
    let pageToken = '';
    for (let page = 0; page < 5; page++) {
        const q = new URLSearchParams({
            share_id: shareId, pass_code: pwd || '', limit: '100',
            parent_id: parentId || '', thumbnail_size: 'SIZE_LARGE', with_audit: 'true',
            ...(pageToken ? { page_token: pageToken } : {}),
        });
        const r = await driveReq(type, 'GET', `/drive/v1/share?${q}`, auth || {});
        const j = r.json || {};
        if (!Array.isArray(j.files)) {
            if (page === 0) return { error: driveErrText(conf, r), raw: j };
            break;
        }
        if (j.share_status && j.share_status !== 'OK')
            return { error: `${conf.label}分享状态异常: ${j.share_status}${j.share_status_text ? `(${j.share_status_text})` : ''}` };
        passCodeToken = j.pass_code_token || passCodeToken;
        for (const it of j.files) files.push(mapDriveFile(it, ancestorIds));
        pageToken = j.next_page_token || '';
        if (!pageToken) break;
    }
    return { files, passCodeToken };
}

// ---- PikPak 分享页 SSR (Nuxt payload) 解析 ----
function reviveNuxtPayload(arr) {
    const seen = new Map();
    const rev = (i) => {
        if (typeof i !== 'number') return i;
        if (seen.has(i)) return seen.get(i);
        const v = arr[i];
        if (Array.isArray(v)) {
            if (v.length && typeof v[0] === 'string' && ['ShallowReactive', 'Reactive', 'Ref', 'ShallowRef'].includes(v[0])) {
                const o = rev(v[1]);
                seen.set(i, o);
                return o;
            }
            const o = [];
            seen.set(i, o);
            for (const x of v) o.push(rev(x));
            return o;
        }
        if (v && typeof v === 'object') {
            const o = {};
            seen.set(i, o);
            for (const [k, x] of Object.entries(v)) o[k] = rev(x);
            return o;
        }
        seen.set(i, v);
        return v;
    };
    return rev(0);
}

async function pikpakSsrShare(shareId, pwd, folderId) {
    const url = `https://mypikpak.com/s/${shareId}${folderId ? `/${folderId}` : ''}${pwd ? `?pwd=${encodeURIComponent(pwd)}` : ''}`;
    const r = await request(url, { headers: { Referer: 'https://mypikpak.com/' }, timeout: 20000 });
    const m = String(r.text || '').match(/<script type="application\/json" data-nuxt-data="nuxt-app"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) return { error: `PikPak分享页解析失败(HTTP ${r.code}${r.error ? `, ${r.error}` : ''})` };
    let root;
    try {
        root = reviveNuxtPayload(JSON.parse(m[1]));
    } catch (e) {
        return { error: 'PikPak分享页数据解析失败' };
    }
    const shares = [];
    const visited = new Set();
    (function walk(o, depth) {
        if (!o || typeof o !== 'object' || depth > 8 || visited.has(o)) return;
        visited.add(o);
        if (typeof o.share_status === 'string' && Array.isArray(o.files)) shares.push(o);
        for (const v of Object.values(o)) walk(v, depth + 1);
    })(root, 0);
    if (!shares.length) return { error: 'PikPak分享页未返回文件数据(分享可能已失效或当前地区不可用)' };
    const okShares = shares.filter((s) => s.share_status === 'OK');
    if (!okShares.length) {
        const st = shares[0].share_status;
        if (/PASS_CODE|PASSWORD/i.test(st))
            return { error: pwd ? 'PikPak提取码错误' : 'PikPak该分享需要提取码, 链接里未带提取码' };
        if (/REGION/i.test(st)) return { error: 'PikPak分享在当前地区不可用' };
        return { error: `PikPak分享状态异常: ${st} (可能已失效/被删除)` };
    }
    // 取文件最多且带 kind 的一份 (列表响应), pass_code_token 取任意一份
    okShares.sort((a, b) => b.files.length - a.files.length);
    const best = okShares.find((s) => s.files.some((f) => f && f.kind)) || okShares[0];
    const passCodeToken = (okShares.find((s) => s.pass_code_token) || {}).pass_code_token || '';
    return { files: best.files.filter((f) => f && f.id && f.name), passCodeToken };
}

export async function listPikpak(shareUrl, cfg) {
    const s = parseShare(shareUrl, DRIVE.pikpak.re);
    if (!s) return fail('不是PikPak分享链接');
    // 优先 SSR (无凭据可列公开分享), 失败再走 API (带凭据时)
    const ssr = await pikpakSsrShare(s.id, s.pwd, s.folderId).catch((e) => ({ error: e.message }));
    if (!ssr.error && ssr.files.length) {
        const root = ssr.files.map((it) => mapDriveFile(it, []));
        const files = await expandFolders(root, async (dir) => {
            const sub = await pikpakSsrShare(s.id, s.pwd, dir.id).catch(() => null);
            if (!sub || sub.error || !sub.files.length) return [];
            // SSR 子目录页若回的还是根目录文件 (parent 不匹配) 则放弃该层
            const children = sub.files.filter((it) => it.parent_id === dir.id);
            return children.map((it) => mapDriveFile(it, [...(dir.extra.ancestorIds || []), dir.id]));
        });
        return { ok: true, msg: '', files };
    }
    const auth = cfg && cfg[DRIVE.pikpak.credField] ? await driveAccess('pikpak', cfg).catch(() => ({})) : {};
    const api = await driveShareList('pikpak', s.id, s.pwd, s.folderId || '', [], auth.access ? auth : {});
    if (api.error) return fail(ssr.error && !auth.access ? ssr.error : api.error);
    const files = await expandFolders(api.files, async (dir) => {
        const sub = await driveShareList('pikpak', s.id, s.pwd, dir.id, [...(dir.extra.ancestorIds || []), dir.id], auth.access ? auth : {});
        return sub.files || [];
    });
    if (!files.length) return fail('PikPak分享里没有文件(可能已失效)');
    return { ok: true, msg: '', files };
}

export async function listXunlei(shareUrl, cfg) {
    const s = parseShare(shareUrl, DRIVE.xunlei.re);
    if (!s) return fail('不是迅雷云盘分享链接');
    const auth = cfg && cfg[DRIVE.xunlei.credField] ? await driveAccess('xunlei', cfg).catch(() => ({})) : {};
    const api = await driveShareList('xunlei', s.id, s.pwd, s.folderId || '', [], auth.access ? auth : {});
    if (api.error) {
        const hint = auth.access ? '' : '; 请到配置中心扫码登录迅雷云盘后再试';
        return fail(api.error + hint);
    }
    const files = await expandFolders(api.files, async (dir) => {
        const sub = await driveShareList('xunlei', s.id, s.pwd, dir.id, [...(dir.extra.ancestorIds || []), dir.id], auth.access ? auth : {});
        return sub.files || [];
    });
    if (!files.length) return fail('迅雷云盘分享里没有文件(可能已失效)');
    return { ok: true, msg: '', files };
}

// PikPak/迅雷 play 共用: 转存后取自己云盘直链
async function playDrive(type, shareUrl, cfg, file) {
    const conf = DRIVE[type];
    if (!cfg || !cfg[conf.credField])
        return playFail(`${conf.label}未配置凭据: 请到配置中心「网盘登录」扫码登录${conf.label}后再播放`);
    const s = parseShare(shareUrl, conf.re);
    if (!s) return playFail(`不是${conf.label}分享链接`);
    if (!file || !file.id) return playFail(`${conf.label}未指定要播放的文件`);
    let auth = await driveAccess(type, cfg);
    if (auth.error) return playFail(auth.error);

    // 取 pass_code_token (转存必需): PikPak 走 SSR, 迅雷走分享 API
    let passCodeToken = '';
    if (type === 'pikpak') {
        const ssr = await pikpakSsrShare(s.id, s.pwd, '').catch(() => null);
        if (ssr && !ssr.error) passCodeToken = ssr.passCodeToken || '';
    }
    if (!passCodeToken) {
        const listed = await driveShareList(type, s.id, s.pwd, '', [], auth);
        if (listed.passCodeToken) passCodeToken = listed.passCodeToken;
        else if (listed.error && type === 'xunlei') return playFail(listed.error);
    }

    const restoreBody = {
        share_id: s.id,
        pass_code_token: passCodeToken,
        ancestor_ids: (file.extra && file.extra.ancestorIds) || [],
        file_ids: [file.id],
        parent_id: '',
        specify_parent_id: false,
    };
    let r = await driveReq(type, 'POST', '/drive/v1/share/restore', { ...auth, body: restoreBody });
    if (r.code === 401 && cfg[conf.refreshField]) {
        auth = await driveAccess(type, cfg, { forceRefresh: true });
        if (auth.error) return playFail(auth.error);
        r = await driveReq(type, 'POST', '/drive/v1/share/restore', { ...auth, body: restoreBody });
    }
    const j = r.json || {};
    if (r.code >= 400 || j.error) return playFail(`${conf.label}转存失败: ${driveErrText(conf, r)}`);

    // 转存结果里找新文件 id, 找不到就列自己云盘根目录按 hash/文件名匹配
    const candidateIds = [];
    (function collect(o, depth) {
        if (!o || typeof o !== 'object' || depth > 4) return;
        for (const [k, v] of Object.entries(o)) {
            if ((k === 'file_id' || k === 'new_id') && typeof v === 'string' && v) candidateIds.push(v);
            else if (k === 'new_ids' && Array.isArray(v)) candidateIds.push(...v.filter((x) => typeof x === 'string'));
            else collect(v, depth + 1);
        }
    })(j, 0);

    const header = { Referer: `${conf.origin}/`, 'User-Agent': UA_PC };
    const linkOf = (f) => {
        if (!f) return '';
        if (f.web_content_link) return f.web_content_link;
        const medias = Array.isArray(f.medias) ? f.medias.filter((m) => m && m.link && m.link.url) : [];
        if (!medias.length) return '';
        const def = medias.find((m) => m.is_default) || medias[medias.length - 1];
        return def.link.url;
    };
    for (const id of [...new Set(candidateIds)]) {
        const fr = await driveReq(type, 'GET', `/drive/v1/files/${encodeURIComponent(id)}?thumbnail_size=SIZE_LARGE&with_audit=true`, auth);
        const url = linkOf(fr.json);
        if (url) return { ok: true, msg: '', url, header };
    }
    const filters = encodeURIComponent(JSON.stringify({ trashed: { eq: false } }));
    const lr = await driveReq(
        type, 'GET',
        `/drive/v1/files?limit=100&parent_id=&thumbnail_size=SIZE_LARGE&with_audit=true&filters=${filters}`,
        auth
    );
    const mine = (lr.json && lr.json.files) || [];
    const hash = file.extra && file.extra.hash;
    const found =
        (hash && mine.find((f) => f.hash === hash)) ||
        mine.filter((f) => f.name === file.name).sort((a, b) => String(b.modified_time || '').localeCompare(String(a.modified_time || '')))[0];
    if (found) {
        const fr = await driveReq(type, 'GET', `/drive/v1/files/${encodeURIComponent(found.id)}?thumbnail_size=SIZE_LARGE&with_audit=true`, auth);
        const url = linkOf(fr.json) || linkOf(found);
        if (url) return { ok: true, msg: '', url, header };
        return playFail(`${conf.label}已转存但取不到直链: ${driveErrText(conf, fr)}`);
    }
    return playFail(`${conf.label}转存后未在自己云盘找到文件(可能转存异步未完成), 请稍后重试`);
}

export async function playPikpak(shareUrl, cfg, file) {
    return playDrive('pikpak', shareUrl, cfg, file);
}
export async function playXunlei(shareUrl, cfg, file) {
    return playDrive('xunlei', shareUrl, cfg, file);
}
