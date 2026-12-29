// 百度 / 115 / 天翼 网盘分享解析 (自己实现, 走各家官方网页接口)
// 统一返回:
//   list: { ok, msg, files: [{ id, name, size, isDir, extra }] }  (根目录 + 一层子文件夹展开)
//   play: { ok, msg, url, header }
// cfg 为 store.js getPanConfig() 的 panConfig 对象, 凭据字段:
//   baidu_cookie / y115_cookie / tianyi_cookie (配置中心扫码保存的 cookie 串)
// 无 cookie: list 尽量列公开分享; play 直接提示去配置中心扫码 (不尝试匿名取链)。
// 实测 (2026-12-29, 无账号): 百度 verify+分享页+share/list 匿名可列;
//   115 share/snap 匿名可列, share/downurl 匿名回 990001 登录超时;
//   天翼 getShareInfoByCodeV2/checkAccessCode 匿名可用, listShareDir 匿名回
//   InvalidArgument (疑似需登录态), 带 cookie 分支待真机验证。
import { createHash } from 'crypto';
import { UA_PC } from './panhttp.js';

const UA_BAIDU_DL = 'netdisk;7.0.3.2;PC;PC-Windows;10.0.19045;WindowsBaiduYunGuanJia';

// ---------- 通用 HTTP (手动重定向 + cookie jar, panhttp.request 不回 set-cookie) ----------
function parseCookieStr(s, jar = {}) {
    for (const part of String(s || '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0) jar[part.slice(0, i).trim()] = part.slice(i + 1).trim();
    }
    return jar;
}
const jarStr = (jar) =>
    Object.entries(jar || {}).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');

async function req(url, { method = 'GET', form, headers = {}, jar, follow = false, timeout = 20000 } = {}) {
    let cur = url;
    let m = method;
    let data = form;
    for (let hop = 0; hop < 6; hop++) {
        const h = { 'User-Agent': UA_PC, Accept: '*/*', ...headers };
        if (jar && jarStr(jar)) h.Cookie = jarStr(jar);
        let body;
        if (data !== undefined && m !== 'GET') {
            h['Content-Type'] = 'application/x-www-form-urlencoded';
            body = new URLSearchParams(
                Object.entries(data).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])
            );
        }
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeout);
        let res, text;
        try {
            res = await fetch(cur, { method: m, headers: h, body, redirect: 'manual', signal: ctrl.signal });
            if (jar) {
                const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
                for (const line of list) {
                    const pair = String(line).split(';')[0];
                    const i = pair.indexOf('=');
                    if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
                }
            }
            text = await res.text();
        } catch (e) {
            return { status: 0, text: '', json: null, loc: '', url: cur, error: e.message };
        } finally {
            clearTimeout(timer);
        }
        const loc = res.headers.get('location') || '';
        if (follow && [301, 302, 303, 307, 308].includes(res.status) && loc) {
            cur = new URL(loc, cur).href;
            m = 'GET';
            data = undefined;
            continue;
        }
        let json = null;
        try { json = JSON.parse(text); } catch (e) { /* 非 JSON */ }
        return { status: res.status, text, json, loc, url: cur };
    }
    return { status: 0, text: '', json: null, loc: '', url: cur, error: '重定向次数过多' };
}

const fail = (msg) => ({ ok: false, msg, files: [] });
const failPlay = (msg) => ({ ok: false, msg, url: '', header: {} });
const netFail = (label, r) => `${label}请求失败${r && r.error ? '（' + r.error + '）' : r && r.status ? '（HTTP ' + r.status + '）' : ''}，请稍后重试`;

// 从分享文案/链接里提取访问码: ?pwd= / ?password= / #xxxx / （访问码：xxxx）/ 提取码：xxxx
function extractCode(url, paramNames) {
    const s = String(url || '');
    for (const name of paramNames) {
        const m = s.match(new RegExp('[?&]' + name + '=([A-Za-z0-9]{4,8})'));
        if (m) return m[1];
    }
    const m = s.match(/(?:访问码|提取码|密码|口令)\s*[:：]?\s*([A-Za-z0-9]{4,8})/);
    return m ? m[1] : '';
}
function firstUrl(url) {
    const m = String(url || '').match(/https?:\/\/[^\s"'<>）)]+/);
    return m ? m[0] : String(url || '').trim();
}

// =====================================================================
// 百度网盘
// 流程: GET 分享页(种 cookie) -> POST /share/verify 验提取码拿 randsk(BDCLND)
//       -> GET 分享页解析 locals-data(shareid/share_uk/file_list/bdstoken)
//       -> GET /share/list 列目录 (root=1 根, dir=路径 子目录)
// 播放: 有 sign/timestamp 时 POST /api/sharedownload 取 dlink;
//       否则转存到自己网盘(/share/transfer)后 /api/download 取 dlink。
//       dlink 需 netdisk UA, 否则限速/403。
// =====================================================================
function parseBaiduShare(shareUrl) {
    const s = String(shareUrl || '');
    let surl = '';
    let m = s.match(/pan\.baidu\.com\/s\/([A-Za-z0-9_-]+)/);
    if (m) surl = m[1].startsWith('1') ? m[1].slice(1) : m[1];
    if (!surl) {
        m = s.match(/[?&]surl=([A-Za-z0-9_-]+)/);
        if (m) surl = m[1];
    }
    if (!surl) return null;
    let pwd = extractCode(s, ['pwd']);
    if (!pwd) {
        const h = s.match(/#([A-Za-z0-9]{4})(?:\s|$)/);
        if (h) pwd = h[1];
    }
    return { surl, pwd, pageUrl: `https://pan.baidu.com/s/1${surl}` };
}

async function baiduSession(shareUrl, cfg) {
    const share = parseBaiduShare(shareUrl);
    if (!share) return { error: '不是有效的百度网盘分享链接' };
    const cookie = (cfg && cfg.baidu_cookie) || '';
    const jar = parseCookieStr(cookie);
    const referer = share.pageUrl + (share.pwd ? `?pwd=${share.pwd}` : '');
    // 1) 先打开分享页种 cookie, 否则 verify 可能不下发 BDCLND
    let page = await req(referer, { jar, follow: true, headers: { Referer: 'https://pan.baidu.com/' } });
    if (page.status === 0) return { error: netFail('百度网盘', page) };
    let locals = parseBaiduLocals(page.text);
    // 2) 需要提取码且尚未解锁时验码
    const title = (page.text.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
    const locked = !locals || !locals.shareid || /请输入提取码/.test(title) ||
        !(locals.file_list && locals.file_list.length);
    if (locked && share.pwd) {
        const v = await req(
            `https://pan.baidu.com/share/verify?surl=${encodeURIComponent(share.surl)}&t=${Date.now()}` +
                '&channel=chunlei&web=1&app_id=250528&bdstoken=&clienttype=0',
            { method: 'POST', jar, headers: { Referer: referer }, form: { pwd: share.pwd, vcode: '', vcode_str: '' } }
        );
        if (v.status === 0) return { error: netFail('百度提取码验证', v) };
        const errno = v.json && v.json.errno;
        if (errno !== 0) {
            if (errno === -62 || errno === 9019) return { error: '百度分享需要输入验证码，请在浏览器打开链接验证后再试' };
            return { error: `百度提取码错误或分享已失效（errno=${errno}）` };
        }
        var randsk = (v.json && v.json.randsk) || jar.BDCLND || '';
        page = await req(referer, { jar, follow: true, headers: { Referer: 'https://pan.baidu.com/' } });
        locals = parseBaiduLocals(page.text) || locals;
    } else if (locked && !share.pwd) {
        // 无提取码的公开分享页面应直接带 file_list; 带不到说明需要提取码或已失效
        return { error: '百度分享需要提取码（链接未带 pwd），或分享已失效' };
    }
    if (!locals || !locals.shareid) {
        if (/分享的文件已经被取消|链接已失效|分享已过期|已被删除/.test(page.text))
            return { error: '百度分享已失效（被取消或已过期）' };
        return { error: '百度分享打开失败：未取到分享信息，可能需要提取码或分享已失效' };
    }
    if (locals.expiredType && Number(locals.expiredType) !== 0)
        return { error: '百度分享已过期' };
    return {
        share, jar, cookie, locals,
        randsk: typeof randsk !== 'undefined' ? randsk : jar.BDCLND || '',
        shareid: String(locals.shareid),
        uk: String(locals.share_uk || ''),
    };
}

function parseBaiduLocals(html) {
    const text = String(html || '');
    // 新版分享页: <script id="locals-data" type="application/json">{...}</script>
    let m = text.match(/id="locals-data"[^>]*>([\s\S]*?)<\/script>/);
    if (m) {
        try { return JSON.parse(m[1].trim()); } catch (e) { /* 继续兜底 */ }
    }
    // 旧版: locals.mset({...}) + window.yunData={...share_uk,shareid}
    m = text.match(/locals\.mset\((\{[\s\S]*?\})\);/);
    let o = null;
    if (m) { try { o = JSON.parse(m[1]); } catch (e) { /* ignore */ } }
    const yd = text.match(/window\.yunData\s*=\s*\{([^}]*)\}/);
    if (yd) {
        o = o || {};
        const sid = yd[1].match(/shareid:\s*"?(\d+)/);
        const suk = yd[1].match(/share_uk:\s*"?(\d+)/);
        if (sid && !o.shareid) o.shareid = sid[1];
        if (suk && !o.share_uk) o.share_uk = suk[1];
    }
    if (!o) {
        const sid = text.match(/"shareid":\s*"?(\d+)/);
        const suk = text.match(/"share_uk":\s*"?(\d+)/);
        if (sid) o = { shareid: sid[1], share_uk: suk ? suk[1] : '' };
    }
    return o;
}

async function baiduListDir(sess, dir, root) {
    const out = [];
    for (let page = 1; page <= 5; page++) {
        const q = new URLSearchParams({
            uk: sess.uk, shareid: sess.shareid, order: 'other', desc: '1', showempty: '0', web: '1',
            page: String(page), num: '100', dir, t: String(Math.floor(Date.now() / 1000)),
            channel: 'chunlei', app_id: '250528', bdstoken: '', clienttype: '0',
            ...(root ? { root: '1' } : {}),
        });
        const r = await req(`https://pan.baidu.com/share/list?${q}`, {
            jar: sess.jar, headers: { Referer: sess.share.pageUrl },
        });
        if (r.status === 0) return { error: netFail('百度文件列表', r) };
        const j = r.json || {};
        if (j.errno !== 0) {
            if (j.errno === -9) return { error: '百度提取码验证失败，请确认提取码后重试' };
            if (j.errno === -7) return { error: '百度分享已失效（链接出错）' };
            return { error: `百度文件列表失败（errno=${j.errno}${j.show_msg ? '：' + j.show_msg : ''}）` };
        }
        const list = Array.isArray(j.list) ? j.list : [];
        out.push(...list);
        if (list.length < 100) break;
    }
    return { list: out };
}

function baiduFile(item, parentName) {
    return {
        id: String(item.fs_id),
        name: item.server_filename || '',
        size: Number(item.size) || 0,
        isDir: String(item.isdir) === '1',
        extra: {
            path: item.path || '',
            ...(parentName ? { parent: parentName } : {}),
        },
    };
}

export async function listBaidu(shareUrl, cfg) {
    try {
        const sess = await baiduSession(shareUrl, cfg || {});
        if (sess.error) return fail(sess.error);
        let rootItems;
        const root = await baiduListDir(sess, '/', true);
        if (root.error) {
            // 列表接口失败时用分享页内嵌 file_list 兜底
            const fl = sess.locals.file_list;
            if (!Array.isArray(fl) || !fl.length) return fail(root.error);
            rootItems = fl;
        } else rootItems = root.list;
        const files = [];
        let expanded = 0;
        for (const item of rootItems) {
            const f = baiduFile(item);
            files.push(f);
            if (f.isDir && expanded < 20 && files.length < 500) {
                expanded++;
                const sub = await baiduListDir(sess, item.path || '/' + f.name, false);
                if (!sub.error) for (const s of sub.list) files.push(baiduFile(s, f.name));
            }
            if (files.length >= 500) break;
        }
        if (!files.length) return fail('百度分享里没有文件（可能已失效）');
        return { ok: true, msg: '', files };
    } catch (e) {
        return fail('百度分享解析异常：' + e.message);
    }
}

async function baiduBdstoken(sess) {
    if (sess.locals && sess.locals.bdstoken) return sess.locals.bdstoken;
    const fields = encodeURIComponent(JSON.stringify(['bdstoken', 'token', 'uk', 'isdocuser', 'servertime']));
    const r = await req(`https://pan.baidu.com/api/gettemplatevariable?fields=${fields}`, {
        jar: sess.jar, headers: { Referer: 'https://pan.baidu.com/disk/home' },
    });
    return (r.json && r.json.result && r.json.result.bdstoken) || '';
}

export async function playBaidu(shareUrl, cfg, file) {
    try {
        cfg = cfg || {};
        if (!file || !file.id) return failPlay('未指定要播放的百度文件');
        if (file.isDir) return failPlay('百度分享里选中的是文件夹，请选具体文件播放');
        const sess = await baiduSession(shareUrl, cfg);
        if (sess.error) return failPlay(sess.error);
        if (!cfg.baidu_cookie)
            return failPlay('百度网盘播放需要登录：请到配置中心扫码登录百度网盘后再播放');
        const header = {
            'User-Agent': UA_BAIDU_DL,
            Cookie: jarStr(sess.jar),
            Referer: 'https://pan.baidu.com/',
        };
        const bdstoken = await baiduBdstoken(sess);
        // 路线一: sharedownload (分享页带 sign/timestamp 时)
        const sign = sess.locals.sign || sess.locals.sign1 || '';
        const timestamp = sess.locals.timestamp || sess.locals.servertime || '';
        if (sign && timestamp) {
            let sekey = sess.randsk || '';
            try { sekey = decodeURIComponent(sekey); } catch (e) { /* 原样 */ }
            const r = await req(
                `https://pan.baidu.com/api/sharedownload?sign=${encodeURIComponent(sign)}` +
                    `&timestamp=${encodeURIComponent(timestamp)}&bdstoken=${encodeURIComponent(bdstoken)}` +
                    '&channel=chunlei&web=1&app_id=250528&clienttype=0',
                {
                    method: 'POST', jar: sess.jar, headers: { Referer: sess.share.pageUrl },
                    form: {
                        encrypt: '0', product: 'share', uk: sess.uk, primaryid: sess.shareid,
                        fid_list: JSON.stringify([Number(file.id)]),
                        extra: JSON.stringify({ sekey }),
                    },
                }
            );
            const dlink = r.json && Array.isArray(r.json.list) && r.json.list[0] && r.json.list[0].dlink;
            if (dlink) return { ok: true, msg: '', url: dlink, header };
        }
        // 路线二: 转存到自己网盘根目录, 再取自己文件的 dlink
        if (!bdstoken)
            return failPlay('百度登录态已失效（未取到 bdstoken）：请到配置中心重新扫码登录百度网盘');
        const tr = await req(
            `https://pan.baidu.com/share/transfer?shareid=${sess.shareid}&from=${sess.uk}` +
                `&ondup=newcopy&async=1&channel=chunlei&web=1&app_id=250528&bdstoken=${encodeURIComponent(bdstoken)}&clienttype=0`,
            {
                method: 'POST', jar: sess.jar, headers: { Referer: sess.share.pageUrl },
                form: { fsidlist: JSON.stringify([Number(file.id)]), path: '/' },
            }
        );
        if (tr.status === 0) return failPlay(netFail('百度转存', tr));
        const tj = tr.json || {};
        if (tj.errno !== 0) {
            if (tj.errno === -6 || tj.errno === 9019)
                return failPlay('百度登录态已失效：请到配置中心重新扫码登录百度网盘');
            return failPlay(`百度转存失败（errno=${tj.errno}${tj.show_msg ? '：' + tj.show_msg : ''}），无法播放`);
        }
        // 转存结果里找新 fs_id; 没有则按文件名在根目录列表里找
        let newId = '';
        const extraList = tj.extra && Array.isArray(tj.extra.list) ? tj.extra.list : [];
        if (extraList[0]) newId = String(extraList[0].to_fs_id || extraList[0].fs_id || '');
        if (!newId) {
            const q = new URLSearchParams({
                dir: '/', order: 'time', desc: '1', showempty: '0', web: '1', page: '1', num: '100',
                channel: 'chunlei', app_id: '250528', bdstoken, clienttype: '0',
            });
            const lr = await req(`https://pan.baidu.com/api/list?${q}`, {
                jar: sess.jar, headers: { Referer: 'https://pan.baidu.com/disk/home' },
            });
            const list = (lr.json && lr.json.list) || [];
            const hit = list.find((x) => x.server_filename === file.name) || list[0];
            if (hit) newId = String(hit.fs_id);
        }
        if (!newId) return failPlay('百度转存成功但未找到转存后的文件，请稍后重试');
        const dr = await req(
            `https://pan.baidu.com/api/download?channel=chunlei&web=1&app_id=250528&bdstoken=${encodeURIComponent(bdstoken)}&clienttype=0`,
            {
                method: 'POST', jar: sess.jar, headers: { Referer: 'https://pan.baidu.com/disk/home' },
                form: { fidlist: JSON.stringify([Number(newId)]), type: 'dlink' },
            }
        );
        const dj = dr.json || {};
        const dlink = (Array.isArray(dj.dlink) && dj.dlink[0] && dj.dlink[0].dlink) ||
            (Array.isArray(dj.list) && dj.list[0] && dj.list[0].dlink) || '';
        if (!dlink)
            return failPlay(`百度取直链失败（errno=${dj.errno !== undefined ? dj.errno : dr.status}），请稍后重试`);
        return { ok: true, msg: '已转存到你的百度网盘根目录', url: dlink, header };
    } catch (e) {
        return failPlay('百度播放解析异常：' + e.message);
    }
}

// =====================================================================
// 115 网盘
// 流程: GET webapi.115.com/share/snap?share_code=&receive_code=&cid= 列目录
//       (匿名可列); POST webapi.115.com/share/downurl 取直链 (需登录 cookie)
// =====================================================================
function parse115Share(shareUrl) {
    const s = String(shareUrl || '');
    const m = s.match(/(?:115\.com|115cdn\.com|anxia\.com|share\.115\.com)\/s\/([A-Za-z0-9]+)/) ||
        s.match(/share\.115\.com\/([A-Za-z0-9]+)/);
    if (!m) return null;
    return { shareCode: m[1], password: extractCode(s, ['password', 'pwd']) };
}

async function snap115(share, cfg, cid, offset) {
    const jar = parseCookieStr((cfg && cfg.y115_cookie) || '');
    const q = new URLSearchParams({
        share_code: share.shareCode, receive_code: share.password || '',
        offset: String(offset || 0), limit: '100', cid: String(cid || 0),
    });
    const r = await req(`https://webapi.115.com/share/snap?${q}`, {
        jar, headers: { Referer: `https://115.com/s/${share.shareCode}` },
    });
    if (r.status === 0) return { error: netFail('115分享列表', r) };
    const j = r.json || {};
    if (!j.state) {
        if (j.errno === 4100008) return { error: share.password ? '115访问码错误' : '115分享需要访问码（链接未带 password）' };
        if (j.errno === 990001) return { error: '115登录已失效：请到配置中心重新扫码登录115网盘' };
        if (j.errno === 990002) return { error: '115分享已失效或链接不正确' };
        return { error: `115分享打开失败${j.error ? '：' + j.error : ''}（errno=${j.errno}）` };
    }
    const data = j.data || {};
    const info = data.shareinfo || {};
    if (info.share_state !== undefined && Number(info.share_state) !== 1)
        return { error: '115分享已取消或已失效' };
    return { data, info };
}

function file115(item, parentName) {
    const isDir = !item.fid;
    return {
        id: String(item.fid || item.cid || ''),
        name: item.n || '',
        size: Number(item.s) || 0,
        isDir,
        extra: {
            cid: String(item.cid || ''),
            ...(parentName ? { parent: parentName } : {}),
        },
    };
}

export async function list115(shareUrl, cfg) {
    try {
        cfg = cfg || {};
        const share = parse115Share(shareUrl);
        if (!share) return fail('不是有效的115网盘分享链接');
        const root = await snap115(share, cfg, 0, 0);
        if (root.error) return fail(root.error);
        let items = Array.isArray(root.data.list) ? root.data.list.slice() : [];
        // 根目录分页
        for (let offset = items.length; items.length && offset % 100 === 0 && offset < 500; offset += 100) {
            const more = await snap115(share, cfg, 0, offset);
            if (more.error || !Array.isArray(more.data.list) || !more.data.list.length) break;
            items.push(...more.data.list);
            if (more.data.list.length < 100) break;
        }
        if (!items.length) {
            // 单文件分享有时 list 为空, 用 shareinfo 兜底展示 (id 用 snap_id, 播放时再校验)
            if (root.info.share_title)
                return {
                    ok: true, msg: '',
                    files: [{
                        id: String(root.info.snap_id || ''), name: root.info.share_title,
                        size: Number(root.info.file_size) || 0, isDir: false, extra: { single: true },
                    }],
                };
            return fail('115分享里没有文件（可能已失效）');
        }
        const files = [];
        let expanded = 0;
        for (const item of items) {
            const f = file115(item);
            files.push(f);
            if (f.isDir && expanded < 20 && files.length < 500) {
                expanded++;
                const sub = await snap115(share, cfg, item.cid, 0);
                if (!sub.error && Array.isArray(sub.data.list))
                    for (const s of sub.data.list) files.push(file115(s, f.name));
            }
            if (files.length >= 500) break;
        }
        return { ok: true, msg: '', files };
    } catch (e) {
        return fail('115分享解析异常：' + e.message);
    }
}

export async function play115(shareUrl, cfg, file) {
    try {
        cfg = cfg || {};
        const share = parse115Share(shareUrl);
        if (!share) return failPlay('不是有效的115网盘分享链接');
        if (!file || !file.id) return failPlay('未指定要播放的115文件');
        if (file.isDir) return failPlay('115分享里选中的是文件夹，请选具体文件播放');
        // 先验分享本身, 错误具体化; 再查凭据
        const probe = await snap115(share, cfg, 0, 0);
        if (probe.error) return failPlay(probe.error);
        if (!cfg.y115_cookie)
            return failPlay('115网盘播放需要登录：请到配置中心扫码登录115网盘后再播放');
        const jar = parseCookieStr(cfg.y115_cookie);
        const referer = `https://115.com/s/${share.shareCode}` +
            (share.password ? `?password=${share.password}` : '');
        let r = await req('https://webapi.115.com/share/downurl', {
            method: 'POST', jar, headers: { Referer: referer },
            form: { share_code: share.shareCode, receive_code: share.password || '', file_id: file.id },
        });
        let j = r.json || {};
        let url = pick115Url(j);
        if (!url && r.status !== 0) {
            const q = new URLSearchParams({
                share_code: share.shareCode, receive_code: share.password || '', file_id: file.id,
            });
            r = await req(`https://webapi.115.com/share/down?${q}`, { jar, headers: { Referer: referer } });
            j = r.json || {};
            url = pick115Url(j);
        }
        if (!url) {
            if (r.status === 0) return failPlay(netFail('115取直链', r));
            if (j.errno === 990001 || j.errNo === 990001)
                return failPlay('115登录已失效：请到配置中心重新扫码登录115网盘');
            if (j.errno === 4100008) return failPlay('115访问码错误');
            return failPlay(`115取直链失败${j.error ? '：' + j.error : ''}（errno=${j.errno || j.errNo || r.status}）`);
        }
        return {
            ok: true, msg: '', url,
            header: { 'User-Agent': UA_PC, Cookie: cfg.y115_cookie, Referer: referer },
        };
    } catch (e) {
        return failPlay('115播放解析异常：' + e.message);
    }
}
function pick115Url(j) {
    const d = (j && j.data) || {};
    if (typeof d.url === 'string') return d.url;
    if (d.url && typeof d.url.url === 'string') return d.url.url;
    if (typeof j.url === 'string') return j.url;
    return '';
}

// =====================================================================
// 天翼云盘
// 流程: GET /api/open/share/getShareInfoByCodeV2.action?shareCode= 分享信息
//       GET /api/open/share/checkAccessCode.action?shareCode=&accessCode= 验访问码(回 shareId)
//       GET /api/open/share/listShareDir.action 列目录 (匿名实测 InvalidArgument,
//           带登录 cookie 走 cloud.189.cn 域; 单文件分享可直接用分享信息列出)
//       GET /api/open/file/getFileDownloadUrl.action?fileId=&shareId=&dt=1 取直链(需登录)
// 请求带官方网页签名头四件套 (Sign-Type/Signature/Timestamp/AppKey,
// Signature=MD5(AppKey=..&Operate=..&RequestURI=..&Timestamp=..)) + JSON Accept。
// =====================================================================
const TY_APP_KEY = '600100422';
function tyHeaders(uri, shareCode) {
    const ts = String(Date.now());
    const sig = createHash('md5')
        .update(`AppKey=${TY_APP_KEY}&Operate=GET&RequestURI=${uri}&Timestamp=${ts}`)
        .digest('hex');
    return {
        Accept: 'application/json;charset=UTF-8',
        'Sign-Type': '1', Signature: sig, Timestamp: ts, AppKey: TY_APP_KEY,
        Referer: `https://cloud.189.cn/web/share?code=${shareCode}`,
    };
}

function parseTianyiShare(shareUrl) {
    const s = String(shareUrl || '');
    let code = '';
    let m = s.match(/cloud\.189\.cn\/t\/([A-Za-z0-9]+)/) || s.match(/h5\.cloud\.189\.cn\/[^?]*[?&]code=([A-Za-z0-9]+)/);
    if (m) code = m[1];
    if (!code) {
        m = s.match(/cloud\.189\.cn\/web\/share\?[^#]*\bcode=([A-Za-z0-9]+)/) ||
            s.match(/[?&]shareCode=([A-Za-z0-9]+)/);
        if (m) code = m[1];
    }
    if (!code) return null;
    // 注意: /web/share?code= 是分享码不是访问码; 访问码只认 accessCode/pwd 参数或文案
    const accessCode = extractCode(s, ['accessCode', 'pwd']);
    return { shareCode: code, accessCode };
}

// 天翼接口 JSON/XML 双格式: 统一成对象 (XML 只取一层标签文本, id 按字符串防精度丢失)
function parseTyBody(r) {
    if (r.json) return r.json;
    const text = String(r.text || '');
    if (!text.includes('<')) return null;
    const o = {};
    for (const m of text.matchAll(/<([A-Za-z]+)>([^<]*)<\/\1>/g)) {
        if (!(m[1] in o)) o[m[1]] = m[2];
    }
    if (o.code && o.message && text.includes('<error>')) o._errorCode = o.code;
    return o;
}
function tyError(r, body, what) {
    const code = (body && (body._errorCode || body.errorCode || body.res_code)) || '';
    const msg = (body && (body.errorMsg || body.res_message || body.message)) || '';
    if (code === 'ShareInfoNotFound' || code === 'ShareNotFound') return '天翼分享已失效或链接不正确';
    if (code === 'ShareAuditNotPass') return '天翼分享审核未通过，无法打开';
    if (code === 'InvalidSessionKey') return '天翼登录已失效：请到配置中心重新扫码登录天翼云盘';
    return `天翼${what}失败${msg ? '：' + msg : ''}${code ? '（' + code + '）' : '（HTTP ' + r.status + '）'}`;
}

async function tianyiSession(shareUrl, cfg) {
    const share = parseTianyiShare(shareUrl);
    if (!share) return { error: '不是有效的天翼云盘分享链接' };
    const cookie = (cfg && cfg.tianyi_cookie) || '';
    const jar = parseCookieStr(cookie);
    const uri = '/api/open/share/getShareInfoByCodeV2.action';
    const r = await req(`https://cloud.189.cn${uri}?shareCode=${encodeURIComponent(share.shareCode)}`, {
        jar, headers: tyHeaders(uri, share.shareCode),
    });
    if (r.status === 0) return { error: netFail('天翼分享信息', r) };
    const info = parseTyBody(r);
    if (!info || info._errorCode || (info.res_code !== undefined && Number(info.res_code) !== 0))
        return { error: tyError(r, info, '分享信息') };
    const needCode = String(info.needAccessCode) === '1';
    let shareId = info.shareId ? String(info.shareId) : '';
    if (needCode) {
        if (!share.accessCode)
            return { error: '天翼分享需要访问码（链接未带访问码）' };
        const curi = '/api/open/share/checkAccessCode.action';
        const cr = await req(
            `https://cloud.189.cn${curi}?shareCode=${encodeURIComponent(share.shareCode)}` +
                `&accessCode=${encodeURIComponent(share.accessCode)}`,
            { jar, headers: tyHeaders(curi, share.shareCode) }
        );
        if (cr.status === 0) return { error: netFail('天翼访问码验证', cr) };
        const cb = parseTyBody(cr);
        const okCode = cr.status === 200 && (!cb || (cb.success !== 'false' && cb.success !== false)) &&
            !(cb && cb.res_code !== undefined && Number(cb.res_code) !== 0);
        if (!okCode) return { error: '天翼访问码错误' };
        if (cb && cb.shareId) shareId = String(cb.shareId);
    }
    if (!shareId && info.fileId) shareId = String(info.fileId);
    return { share, jar, cookie, info, shareId };
}

async function tianyiListDir(sess, dirFileId) {
    const uri = '/api/open/share/listShareDir.action';
    const files = [];
    for (let pageNum = 1; pageNum <= 5; pageNum++) {
        const q = new URLSearchParams({
            pageNum: String(pageNum), pageSize: '60',
            fileId: String(dirFileId), shareDirFileId: String(dirFileId),
            shareId: sess.shareId, shareMode: String(sess.info.shareMode || 1),
            orderBy: 'lastOpTime', order: 'desc', iconOption: '5',
            ...(sess.share.accessCode ? { accessCode: sess.share.accessCode } : {}),
        });
        const r = await req(`https://cloud.189.cn${uri}?${q}`, {
            jar: sess.jar, headers: tyHeaders(uri, sess.share.shareCode),
        });
        if (r.status === 0) return { error: netFail('天翼文件列表', r) };
        const body = parseTyBody(r);
        const ao = body && body.fileListAO;
        if (!ao) {
            const code = (body && (body._errorCode || body.errorCode || body.res_code)) || '';
            if (code === 'InvalidArgument' || code === 'InvalidSessionKey') {
                return {
                    error: sess.cookie
                        ? '天翼登录已失效或无权查看该分享：请到配置中心重新扫码登录天翼云盘'
                        : '天翼分享列表需要登录：请到配置中心扫码登录天翼云盘后再打开',
                };
            }
            return { error: tyError(r, body, '文件列表') };
        }
        for (const f of ao.folderList || []) {
            files.push({
                id: String(f.id || f.folderId || ''), name: f.name || f.folderName || '',
                size: 0, isDir: true, extra: {},
            });
        }
        for (const f of ao.fileList || []) {
            files.push({
                id: String(f.id || f.fileId || ''), name: f.name || f.fileName || '',
                size: Number(f.size || f.fileSize) || 0, isDir: false, extra: {},
            });
        }
        const count = Number(ao.count) || files.length;
        if (files.length >= count || ((ao.fileList || []).length + (ao.folderList || []).length) < 60) break;
    }
    return { files };
}

export async function listTianyi(shareUrl, cfg) {
    try {
        cfg = cfg || {};
        const sess = await tianyiSession(shareUrl, cfg);
        if (sess.error) return fail(sess.error);
        const info = sess.info;
        const isFolder = info.isFolder === true || info.isFolder === 'true';
        if (!isFolder) {
            // 单文件分享: 分享信息即文件本身, 匿名可列
            return {
                ok: true, msg: '',
                files: [{
                    id: String(info.fileId || ''), name: info.fileName || '',
                    size: Number(info.fileSize) || 0, isDir: false,
                    extra: { shareId: sess.shareId, shareMode: info.shareMode },
                }],
            };
        }
        const root = await tianyiListDir(sess, info.fileId);
        if (root.error) return fail(root.error);
        const files = [];
        let expanded = 0;
        for (const f of root.files) {
            f.extra = { ...f.extra, shareId: sess.shareId, shareMode: info.shareMode };
            files.push(f);
            if (f.isDir && expanded < 20 && files.length < 500) {
                expanded++;
                const sub = await tianyiListDir(sess, f.id);
                if (!sub.error)
                    for (const s of sub.files) {
                        s.extra = { ...s.extra, shareId: sess.shareId, shareMode: info.shareMode, parent: f.name };
                        files.push(s);
                    }
            }
            if (files.length >= 500) break;
        }
        if (!files.length) return fail('天翼分享里没有文件（可能已失效）');
        return { ok: true, msg: '', files };
    } catch (e) {
        return fail('天翼分享解析异常：' + e.message);
    }
}

export async function playTianyi(shareUrl, cfg, file) {
    try {
        cfg = cfg || {};
        if (!file || !file.id) return failPlay('未指定要播放的天翼文件');
        if (file.isDir) return failPlay('天翼分享里选中的是文件夹，请选具体文件播放');
        const sess = await tianyiSession(shareUrl, cfg);
        if (sess.error) return failPlay(sess.error);
        if (!cfg.tianyi_cookie)
            return failPlay('天翼云盘播放需要登录：请到配置中心扫码登录天翼云盘后再播放');
        const uri = '/api/open/file/getFileDownloadUrl.action';
        const q = new URLSearchParams({
            fileId: String(file.id), shareId: sess.shareId, dt: '1',
            shareMode: String(sess.info.shareMode || 1),
        });
        const r = await req(`https://cloud.189.cn${uri}?${q}`, {
            jar: sess.jar, headers: tyHeaders(uri, sess.share.shareCode),
        });
        if (r.status === 0) return failPlay(netFail('天翼取直链', r));
        const body = parseTyBody(r) || {};
        const url = body.fileDownloadUrl || body.fileDownloadURL || body.downloadUrl || '';
        if (!url) return failPlay(tyError(r, body, '取直链'));
        return {
            ok: true, msg: '', url,
            header: {
                'User-Agent': UA_PC,
                Cookie: cfg.tianyi_cookie,
                Referer: `https://cloud.189.cn/web/share?code=${sess.share.shareCode}`,
            },
        };
    } catch (e) {
        return failPlay('天翼播放解析异常：' + e.message);
    }
}
