// 夸克 / UC 网盘分享解析 (自己实现, 走两家 PC 网页端官方接口, 同系同构)
// 流程: share/sharepage/token 换 stoken -> share/sharepage/detail 列目录(递归展开文件夹)
//       -> 播放: 带 cookie 先 file/download 分享直取, 失败再 sharepage/save 转存到自己盘
//          轮询 task 拿新 fid 后 file/download, 最后兜底 file/v2/play 转码流。
//
// cookie 说明 (重要):
// - 配置中心扫码保存的 quark_cookie/uc_cookie 来自 pan.quark.cn / drive.uc.cn 的
//   /account/info?st= 响应 Set-Cookie, 可能不含 __puus。__puus 是 drive-pc/pc-api
//   接口响应里轮换下发的字段, 下载直链的 CDN 请求通常要带它。
// - 因此本模块不用 panhttp.request (它不回 Set-Cookie), 改用全局 fetch 并逐响应
//   收集 Set-Cookie 合并进 jar: 后续接口请求与最终播放 header 都用合并后的 cookie,
//   并 best-effort 回写配置中心, 让轮换后的 __puus 留下来。扫码 cookie 本身够不够
//   用取决于它是否含有效的登录态字段 (如 __kp 等); 只要登录态有效, 第一次调
//   drive-pc/pc-api 接口的响应就会补上/轮换 __puus。
// - uc_token 是扫码 CAS 的 service ticket, 本是一次性票据; uc_cookie 为空而它还在时,
//   尝试用它换一次 cookie (同 qrlogin 的 exchange), 换不到就提示重新扫码。
//
// 无 cookie: list 可匿名列公开分享; play 直接返回 ok:false 提示去配置中心扫码,
// 不尝试游客直链 (游客有单文件大小限制, 且直链不稳定)。
import { UA_PC } from './panhttp.js';
import { setPanField } from './store.js';

// file/download 对 UA 分档: 网页 UA 被当游客档, 大文件回 code 23018;
// 夸克 PC 客户端 UA 才是登录档。取链请求与播放 header 必须用同一个 UA。
const UA_QUARK_CLIENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
    'quark-cloud-drive/3.20.0 Chrome/112.0.5615.165 Safari/537.36 Channel/pckk_other_ch';
// UC PC 客户端 UA 未实测, 仅在网页 UA 触发 23018 时重试用 (真机待验)
const UA_UC_CLIENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
    'Chrome/126.0.0.0 Safari/537.36 UCBrowser/7.0.0.0';

const PROVIDERS = {
    quark: {
        label: '夸克网盘',
        api: 'https://drive-pc.quark.cn',
        dlApi: 'https://drive.quark.cn',
        pr: 'ucpro',
        referer: 'https://pan.quark.cn/',
        cookieField: 'quark_cookie',
        clientUa: UA_QUARK_CLIENT,
        shareRe: /(?:pan\.quark\.cn|drive\.quark\.cn)\/s\/([A-Za-z0-9]+)/,
    },
    uc: {
        label: 'UC网盘',
        api: 'https://pc-api.uc.cn',
        dlApi: 'https://pc-api.uc.cn',
        pr: 'UCBrowser',
        referer: 'https://drive.uc.cn/',
        cookieField: 'uc_cookie',
        clientUa: UA_UC_CLIENT,
        shareRe: /(?:drive\.uc\.cn|fast\.uc\.cn)\/s\/([A-Za-z0-9]+)/,
    },
};

const MAX_DEPTH = 3; // 文件夹递归深度 (根目录为 0)
const MAX_FILES = 500;
const MAX_DIRS = 50;
const PAGE_SIZE = 50;
const MAX_PAGES = 20;

// ---------- cookie jar ----------
function parseCookie(str) {
    const jar = {};
    let s = String(str || '').trim().replace(/^cookie\s*:\s*/i, '');
    if (!s) return jar;
    if (!s.includes('=')) {
        // 只粘了单个值时按 __puus 处理
        jar.__puus = s;
        return jar;
    }
    for (const part of s.split(';')) {
        const i = part.indexOf('=');
        if (i > 0) jar[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return jar;
}
const jarStr = (jar) =>
    Object.entries(jar || {})
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');

function collectCookies(res, jar) {
    let list = [];
    if (typeof res.headers.getSetCookie === 'function') list = res.headers.getSetCookie();
    else {
        const h = res.headers.get('set-cookie');
        if (h) list = h.split(/,(?=\s*[^;,=]+=[^;,]*)/);
    }
    for (const line of list) {
        const pair = String(line).split(';')[0];
        const i = pair.indexOf('=');
        if (i > 0) {
            const k = pair.slice(0, i).trim();
            const v = pair.slice(i + 1).trim();
            if (v) jar[k] = v;
            else delete jar[k];
        }
    }
    return jar;
}

// ---------- HTTP ----------
async function apiReq(p, jar, path, { method = 'GET', body, query = {}, ua, host, minimal = false, timeout = 15000 } = {}) {
    // minimal: 只带 pr/fr (+调用方 query)。大文件 file/download 带 __dt/__t/uc_param_str
    // 会被服务端重新判成游客档回 23018, 取链必须用 minimal 口径。
    const q = new URLSearchParams(
        minimal
            ? { pr: p.pr, fr: 'pc', ...query }
            : {
                  pr: p.pr,
                  fr: 'pc',
                  uc_param_str: '',
                  ...query,
                  __dt: String(Math.floor(100 + Math.random() * 900)),
                  __t: String(Date.now()),
              }
    );
    const headers = {
        'User-Agent': ua || UA_PC,
        Accept: 'application/json, text/plain, */*',
        Referer: p.referer,
    };
    if (jarStr(jar)) headers.Cookie = jarStr(jar);
    let payload;
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
        const res = await fetch(`${host || p.api}/1/clouddrive/${path}?${q}`, {
            method,
            headers,
            body: payload,
            signal: ctrl.signal,
        });
        collectCookies(res, jar); // __puus 等轮换字段
        const text = await res.text();
        let json = null;
        try {
            json = JSON.parse(text);
        } catch (e) {
            /* 非 JSON */
        }
        return { http: res.status, json, code: json?.code, message: json?.message || '', data: json?.data };
    } catch (e) {
        return { http: 0, json: null, code: -1, message: e.name === 'AbortError' ? '请求超时' : e.message, data: null };
    } finally {
        clearTimeout(timer);
    }
}

// ---------- 分享链接解析 ----------
function parseShare(p, input) {
    const text = String(input || '').trim();
    const m = text.match(p.shareRe);
    if (!m) return null;
    const pwdId = m[1];
    let passcode = '';
    // URL 参数: ?pwd= / ?passcode= / ?code=
    const urlPart = text.slice(m.index).split(/\s/)[0];
    const qm = urlPart.match(/[?&](?:pwd|passcode|code)=([A-Za-z0-9]+)/i);
    if (qm) passcode = qm[1];
    if (!passcode) {
        // 链接后文本: 提取码：xxxx / 访问码 xxxx / 密码:xxxx
        const rest = text.replace(urlPart, ' ');
        const tm = rest.match(/(?:提取码|访问码|密码|passcode|pwd)\s*[:：]?\s*([A-Za-z0-9]{4,8})/i);
        if (tm) passcode = tm[1];
    }
    return { pwdId, passcode };
}

// 业务错误码 -> 中文说明 (41006/41007/41008 已无账号实测; 其余按同系口径)
function shareError(p, r, passcode) {
    const code = r.code;
    const msg = r.message || '';
    if (code === 41008 || /需要提取码|请输入提取码/.test(msg))
        return passcode
            ? `${p.label}提取码错误，请核对分享链接后的提取码`
            : `${p.label}该分享需要提取码，链接中未带提取码`;
    if (code === 41007 || /提取码错误|密码错误/.test(msg))
        return `${p.label}提取码错误，请核对分享链接后的提取码`;
    if (code === 41006 || /分享不存在|已被.*删除/.test(msg))
        return `${p.label}分享不存在或已失效（可能已被分享者删除）`;
    if (code === 41012 || /取消分享|停止分享/.test(msg))
        return `${p.label}分享已被分享者取消`;
    if ([41001, 41002, 41003, 41004, 41005, 41009, 41010, 41011].includes(code) || /失效|过期/.test(msg))
        return `${p.label}分享已失效${msg ? `：${msg}` : ''}`;
    if (r.http === 401 || r.code === 31001 || /未登录|登录失效|请先登录|require login/.test(msg))
        return `${p.label}需要登录，请到配置中心扫码登录后重试`;
    if (r.http === 0) return `${p.label}请求失败：${msg || '网络错误'}`;
    return `${p.label}打开分享失败${msg ? `：${msg}` : ''}${code !== undefined ? `（code ${code}）` : ''}`;
}

function authError(p, r) {
    // 只认明确的登录失效信号。http403 多为业务校验拒绝 (如 41020
    // 转存文件token校验异常), 不能误报登录失效, 更不能因此截断后续路线。
    if (!r) return '';
    if (r.code === 41020) return '';
    if (r.http === 401 || r.code === 31001 || /未登录|登录失效|请先登录|require login/i.test(r.message || ''))
        return `${p.label}登录已失效，请到配置中心重新扫码登录`;
    return '';
}

// ---------- token + detail ----------
async function getStoken(p, jar, pwdId, passcode) {
    const r = await apiReq(p, jar, 'share/sharepage/token', {
        method: 'POST',
        body: { pwd_id: pwdId, passcode: passcode || '' },
    });
    if (r.code === 0 && r.data?.stoken) return { ok: true, stoken: r.data.stoken, title: r.data.title || '' };
    return { ok: false, msg: shareError(p, r, passcode), raw: r };
}

async function listDir(p, jar, pwdId, stoken, pdirFid) {
    const out = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
        const r = await apiReq(p, jar, 'share/sharepage/detail', {
            query: {
                pwd_id: pwdId,
                stoken,
                pdir_fid: pdirFid,
                force: '0',
                _page: String(page),
                _size: String(PAGE_SIZE),
                _fetch_banner: '1',
                _fetch_share: page === 1 && pdirFid === '0' ? '1' : '0',
                _fetch_total: '1',
                _sort: 'file_type:asc,file_name:asc',
            },
        });
        if (r.code !== 0) return { ok: false, msg: shareError(p, r, ''), raw: r };
        const list = Array.isArray(r.data?.list) ? r.data.list : [];
        out.push(...list);
        if (list.length < PAGE_SIZE) break;
    }
    return { ok: true, list: out };
}

function toFile(pwdId, stoken, passcode, f, parentFid, path) {
    return {
        id: f.fid,
        name: f.file_name || '',
        size: Number(f.size) || 0,
        isDir: !!f.dir,
        extra: {
            pwd_id: pwdId,
            stoken,
            passcode: passcode || '',
            share_fid_token: f.share_fid_token || '',
            parent_fid: parentFid,
            path,
            category: f.category,
            duration: f.duration || 0,
            format_type: f.format_type || '',
        },
    };
}

async function listShare(kind, shareUrl, cfg) {
    const p = PROVIDERS[kind];
    const share = parseShare(p, shareUrl);
    if (!share) return { ok: false, msg: `未识别到${p.label}分享链接`, files: [] };
    const jar = parseCookie(cfg?.[p.cookieField]);
    const tok = await getStoken(p, jar, share.pwdId, share.passcode);
    if (!tok.ok) return { ok: false, msg: tok.msg, files: [] };

    const files = [];
    let dirs = 0;
    // 顺序递归展开文件夹 (请求克制, 不并发), 深度/数量封顶
    async function walk(pdirFid, depth, prefix) {
        const r = await listDir(p, jar, share.pwdId, tok.stoken, pdirFid);
        if (!r.ok) return r;
        for (const f of r.list) {
            if (files.length >= MAX_FILES) break;
            const path = prefix ? `${prefix}/${f.file_name}` : f.file_name || '';
            files.push(toFile(share.pwdId, tok.stoken, share.passcode, f, pdirFid, path));
            if (f.dir && depth < MAX_DEPTH && dirs < MAX_DIRS) {
                dirs++;
                const sub = await walk(f.fid, depth + 1, path);
                if (!sub.ok) return sub;
            }
        }
        return { ok: true };
    }
    const r = await walk('0', 0, '');
    if (!r.ok) return { ok: false, msg: r.msg, files: [] };
    const playable = files.filter((f) => !f.isDir).length;
    return {
        ok: true,
        msg: tok.title ? `${tok.title}（共 ${playable} 个文件）` : `共 ${playable} 个文件`,
        files,
    };
}

// ---------- 播放 ----------
async function ensureCookie(kind, p, cfg) {
    const jar = parseCookie(cfg?.[p.cookieField]);
    if (jarStr(jar)) return jar;
    // UC: cookie 为空但留了扫码 service ticket 时尝试换 cookie
    if (kind === 'uc' && cfg?.uc_token) {
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 15000);
            const res = await fetch(`https://drive.uc.cn/account/info?st=${encodeURIComponent(cfg.uc_token)}`, {
                headers: { 'User-Agent': UA_PC, Referer: p.referer },
                signal: ctrl.signal,
            });
            clearTimeout(timer);
            const text = await res.text().catch(() => '');
            let info = null;
            try {
                info = JSON.parse(text);
            } catch (e) {
                /* 非 JSON 按换取失败 */
            }
            // 票据无效时接口也会下发匿名 cookie, 必须以 success 为准
            if (info?.success) collectCookies(res, jar);
        } catch (e) {
            /* 换不到走下面提示 */
        }
        if (jarStr(jar)) return jar;
    }
    return null;
}

async function persistRotated(p, cfg, jar) {
    // __puus 轮换后回写配置中心; 失败不影响播放
    try {
        const next = jarStr(jar);
        if (next && jar.__puus && next !== String(cfg?.[p.cookieField] || '').trim())
            await setPanField(p.cookieField, next);
    } catch (e) {
        /* ignore */
    }
}

function playHeader(p, jar, ua, puusOnly = false) {
    // 夸克 CDN 直链只认刚轮换的 __puus, 带完整账号 cookie 反而可能 412;
    // 转码流(m3u8)则保留完整 cookie。
    const cookie = puusOnly && jar.__puus ? `__puus=${jar.__puus}` : jarStr(jar);
    return { Cookie: cookie, Referer: p.referer, 'User-Agent': ua };
}

const cookieNames = (jar) => Object.keys(jar || {}).sort().join(',') || '(空)';

// 扫码保存的 cookie 可能只有 account/info 下发的字段, 缺 __puus/__pus。
// 播放前用现有登录态调 auth/pc/flush + config 补全/轮换, 合并回 jar。
async function flushCookie(p, jar, steps) {
    if (jar.__puus && jar.__pus) {
        steps.push(`cookie字段:${cookieNames(jar)}`);
        return;
    }
    steps.push(`cookie字段(补全前):${cookieNames(jar)}`);
    for (const path of ['auth/pc/flush', 'config']) {
        const r = await apiReq(p, jar, path, { minimal: true, ua: p.clientUa, timeout: 10000 });
        steps.push(`${path}:http${r.http} code${r.code ?? '-'}${r.message ? ' ' + r.message : ''}`);
        if (jar.__puus && jar.__pus) break;
    }
    steps.push(`cookie字段(补全后):${cookieNames(jar)}`);
}

async function tryDownload(p, jar, body, ua, steps, tag) {
    // 大文件取链口径: drive 域名 + 只带 pr/fr/entry, 不带 __dt/__t/uc_param_str;
    // 失败再换 drive-pc / 去 entry 逐个试, 每条结果记诊断。
    const variants =
        p.dlApi === p.api
            ? [{ host: p.api, query: { entry: 'ft' }, label: 'api+entry' }]
            : [
                  { host: p.dlApi, query: { entry: 'ft' }, label: 'drive+entry' },
                  { host: p.api, query: { entry: 'ft' }, label: 'drive-pc+entry' },
                  { host: p.dlApi, query: {}, label: 'drive' },
              ];
    let last = null;
    for (const v of variants) {
        const r = await apiReq(p, jar, 'file/download', {
            method: 'POST',
            body,
            query: v.query,
            ua,
            host: v.host,
            minimal: true,
            timeout: 12000,
        });
        const item = Array.isArray(r.data) ? r.data[0] : null;
        steps.push(
            `${tag}[${v.label}]:http${r.http} code${r.code ?? '-'}${r.message ? ' ' + r.message : ''}${item?.download_url ? ' 有直链' : ''}`
        );
        if (r.code === 0 && item?.download_url) return { ok: true, url: item.download_url };
        last = { ok: false, raw: r };
        // 登录失效 / token校验异常换域名也无用, 不必逐个 variant 重试
        if (authError(p, r) || r.code === 41020 || r.code === 14001) break;
    }
    return last || { ok: false, raw: null };
}

async function saveToDrive(p, jar, share, stoken, file, steps) {
    const r = await apiReq(p, jar, 'share/sharepage/save', {
        method: 'POST',
        ua: p.clientUa,
        body: {
            fid_list: [file.id],
            fid_token_list: [file.extra?.share_fid_token || ''],
            to_pdir_fid: '0',
            pwd_id: share.pwdId,
            stoken,
            pdir_fid: file.extra?.parent_fid || '0',
            scene: 'link',
        },
    });
    steps.push(`转存save:http${r.http} code${r.code ?? '-'}${r.message ? ' ' + r.message : ''}${r.data?.task_id ? ' 有task' : ''}`);
    if (r.code !== 0 || !r.data?.task_id) return { ok: false, raw: r };
    const taskId = r.data.task_id;
    for (let i = 0; i < 15; i++) {
        await new Promise((res) => setTimeout(res, 800));
        const t = await apiReq(p, jar, 'task', {
            query: { task_id: taskId, retry_index: '0' },
            ua: p.clientUa,
        });
        const status = t.data?.status;
        if (status === 2) {
            const fid = t.data?.save_as?.save_as_top_fids?.[0];
            steps.push(`转存task:status2${fid ? ' 有新fid' : ' 无新fid'}`);
            if (fid) return { ok: true, fid };
            return { ok: false, raw: t };
        }
        if (status !== undefined && status !== 0 && status !== 1) {
            steps.push(`转存task:status${status} code${t.code ?? '-'}${t.message ? ' ' + t.message : ''}`);
            return { ok: false, raw: t };
        }
        if (i === 14) steps.push(`转存task:超时 status${status ?? '-'}`);
    }
    return { ok: false, raw: r, msg: '转存超时' };
}

async function tryPlayStream(p, jar, fid, steps) {
    // 转码播放流兜底: 优先完整音视频的 normal_video_info, 再 video_info
    for (const path of ['file/v2/play', 'file/v2/play/project']) {
        const r = await apiReq(p, jar, path, {
            method: 'POST',
            ua: p.clientUa,
            body: { fid, resolutions: 'normal,low,high,super,2k,4k', supports: 'fmp4_av,m3u8' },
        });
        const list = r.data?.video_list;
        steps.push(
            `转码${path}:http${r.http} code${r.code ?? '-'}${r.message ? ' ' + r.message : ''} list${Array.isArray(list) ? list.length : 0}`
        );
        if (r.code === 0 && Array.isArray(list) && list.length) {
            const rank = { '4k': 6, '2k': 5, super: 4, high: 3, normal: 2, low: 1 };
            const sorted = [...list].sort(
                (a, b) => (rank[b.resolution] || 0) - (rank[a.resolution] || 0)
            );
            for (const v of sorted) {
                const url = v.normal_video_info?.url || v.video_info?.url;
                if (url) return { ok: true, url, resolution: v.resolution || '' };
            }
        }
    }
    return { ok: false };
}

async function playShare(kind, shareUrl, cfg, file) {
    const p = PROVIDERS[kind];
    const steps = [];
    const fail = (msg) => ({ ok: false, msg, url: '', header: {}, diag: steps });
    const share = parseShare(p, shareUrl);
    if (!share) return fail(`未识别到${p.label}分享链接`);

    const jar = await ensureCookie(kind, p, cfg);
    if (!jar) {
        steps.push('无cookie');
        return fail(`${p.label}播放需要登录，请到配置中心扫码登录${p.label}后重试`);
    }

    // file 可为 list 返回的元素, 也可为 fid 字符串 (此时重新列目录定位)
    let target = null;
    if (file && typeof file === 'object' && file.id) target = file;
    else {
        const listed = await listShare(kind, shareUrl, cfg);
        if (!listed.ok) return fail(listed.msg);
        const want = typeof file === 'string' ? file : '';
        target =
            listed.files.find((f) => !f.isDir && f.id === want) ||
            listed.files.find((f) => !f.isDir);
        if (!target) return fail(`${p.label}分享中没有可播放的文件`);
    }
    if (target.isDir) return fail('该条目是文件夹，请选择其中的文件播放');
    steps.push(`文件:${target.name || ''} size${target.size || 0} shareToken${target.extra?.share_fid_token ? '有' : '无'}`);

    // 扫码 cookie 补全 __puus/__pus (缺失时), 并回写配置中心
    await flushCookie(p, jar, steps);
    await persistRotated(p, cfg, jar);

    // 关键: share_fid_token 与列目录时用的 stoken 会话绑定。播放时现换一个
    // 新 stoken 再配旧 token, 服务端必回 41020 转存文件token校验异常
    // (本地公开分享实测: 列目录 stoken 直取 code0, 新 stoken 同 token 41020)。
    // 因此直取/转存必须用 target.extra.stoken (列目录会话); 缺失或 41020 时
    // 重新列目录, 用新列表项自带的 stoken+token 成对使用, 不再单独换 stoken。
    const passcode = share.passcode || target.extra?.passcode || '';
    if (!target.extra?.stoken || !target.extra?.share_fid_token) {
        steps.push('集id缺stoken/token, 重新列目录成对刷新');
        const listed = await listShare(kind, shareUrl, cfg);
        const fresh = listed.ok
            ? listed.files.find((f) => !f.isDir && (f.id === target.id || f.name === target.name))
            : null;
        if (fresh) target = fresh;
        else steps.push('重新列目录失败:' + (listed.msg || '未找到文件'));
    }
    steps.push(`stoken:${target.extra?.stoken ? '列目录会话' : '无'}`);

    const directBody = () => ({
        fids: [target.id],
        fids_token: [target.extra?.share_fid_token || ''],
        pwd_id: share.pwdId,
        stoken: target.extra?.stoken || '',
    });

    // 路线 1: 分享上下文直取 (fids + fids_token + pwd_id + 列目录 stoken), 不转存
    let dl = await tryDownload(p, jar, directBody(), p.clientUa, steps, '直取');
    if (dl.ok) {
        await persistRotated(p, cfg, jar);
        return { ok: true, msg: 'ok', url: dl.url, header: playHeader(p, jar, p.clientUa, true), diag: steps };
    }
    if (dl.raw?.code === 41020 || dl.raw?.code === 14001) {
        // token 与会话不配对/过期: 重新列目录拿成对的 stoken+share_fid_token 再直取
        steps.push(`直取${dl.raw.code}, 重新列目录成对刷新stoken+token重试`);
        const listed = await listShare(kind, shareUrl, cfg);
        const fresh = listed.ok
            ? listed.files.find((f) => !f.isDir && (f.id === target.id || f.name === target.name))
            : null;
        if (fresh) {
            target = fresh;
            dl = await tryDownload(p, jar, directBody(), p.clientUa, steps, '直取(成对刷新)');
            if (dl.ok) {
                await persistRotated(p, cfg, jar);
                return { ok: true, msg: 'ok', url: dl.url, header: playHeader(p, jar, p.clientUa, true), diag: steps };
            }
        } else {
            steps.push('成对刷新:重新列目录失败');
        }
    }
    // 不因单条路线失败提前返回: 转存/转码路线必须串行兜底并记录诊断

    // 路线 2: 转存到自己网盘根目录 -> 用新 fid 取 download_url
    // 转存同样用列目录会话 stoken 与 fid_token 成对提交
    let savedFid = '';
    let saved = await saveToDrive(p, jar, share, target.extra?.stoken || '', target, steps);
    if (!saved.ok && (saved.raw?.code === 41020 || saved.raw?.code === 14001)) {
        steps.push(`转存${saved.raw.code}, 重新列目录成对刷新后重试转存`);
        const listed = await listShare(kind, shareUrl, cfg);
        const fresh = listed.ok
            ? listed.files.find((f) => !f.isDir && (f.id === target.id || f.name === target.name))
            : null;
        if (fresh) {
            target = fresh;
            saved = await saveToDrive(p, jar, share, target.extra?.stoken || '', target, steps);
        } else {
            steps.push('转存成对刷新:重新列目录失败');
        }
    }
    if (saved.ok) {
        savedFid = saved.fid;
        dl = await tryDownload(p, jar, { fids: [savedFid] }, p.clientUa, steps, '转存取链');
        if (!dl.ok && kind === 'uc') {
            dl = await tryDownload(p, jar, { fids: [savedFid] }, UA_PC, steps, '转存取链(网页UA)');
            if (dl.ok) {
                await persistRotated(p, cfg, jar);
                return { ok: true, msg: 'ok（已转存到网盘根目录）', url: dl.url, header: playHeader(p, jar, UA_PC, true), diag: steps };
            }
        }
        if (dl.ok) {
            await persistRotated(p, cfg, jar);
            return { ok: true, msg: 'ok（已转存到网盘根目录）', url: dl.url, header: playHeader(p, jar, p.clientUa, true), diag: steps };
        }
    }
    // 转存失败不提前返回, 继续转码路线兜底

    // 路线 3: 转码播放流 (转存后的 fid 优先, 否则分享 fid)
    const stream = await tryPlayStream(p, jar, savedFid || target.id, steps);
    if (stream.ok) {
        await persistRotated(p, cfg, jar);
        return {
            ok: true,
            msg: `ok（转码流${stream.resolution ? ' ' + stream.resolution : ''}）`,
            url: stream.url,
            header: playHeader(p, jar, p.clientUa),
            diag: steps,
        };
    }

    const big = steps.some((e) => e.includes('23018'));
    const tokenBad = steps.some((e) => e.includes('41020'));
    const authMsg = authError(p, dl.raw || {}) || authError(p, saved.raw || {});
    return fail(
        big
            ? `${p.label}文件过大被限（code 23018）：账号档位/会员或客户端口径受限，请确认扫码账号可下载该文件；详情见配置中心综合设置「最近播放诊断」`
            : tokenBad
              ? `${p.label}分享文件token校验异常（code 41020）：请退出详情重新打开该条目刷新文件列表后再播放；详情见配置中心综合设置「最近播放诊断」`
              : authMsg ||
                `${p.label}取播放直链失败，详情见配置中心综合设置「最近播放诊断」`
    );
}

export async function listQuark(shareUrl, cfg) {
    return listShare('quark', shareUrl, cfg || {});
}
export async function playQuark(shareUrl, cfg, file) {
    return playShare('quark', shareUrl, cfg || {}, file);
}
export async function listUc(shareUrl, cfg) {
    return listShare('uc', shareUrl, cfg || {});
}
export async function playUc(shareUrl, cfg, file) {
    return playShare('uc', shareUrl, cfg || {}, file);
}
