// 网盘扫码登录: 服务端向各网盘官方二维码接口取码, 页面轮询, 成功后保存凭据
// 全部自己实现, 接口经 2026-12-29 无账号实测到「取码 + 轮询 waiting」;
// 成功分支按官方流程实现, 需真机扫码确认。会话只存内存, 成功/过期即销毁。
import { randomUUID } from 'crypto';
import { setPanField } from './store.js';
import { qrSvgDataUri } from './qrcode-svg.js';

const UA_PC =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export const QR_PANS = ['ali', 'quark', 'uc', '115', 'baidu', 'tianyi', '123', 'pikpak', 'xunlei'];
// 成功后允许保存的字段 (含 refresh_token 续期字段)
const SAVE_FIELDS = new Set([
    'ali_token', 'quark_cookie', 'uc_cookie', 'uc_token', 'y115_cookie', 'baidu_cookie',
    'tianyi_cookie', 'pan123_token', 'pikpak_cookie', 'pikpak_refresh_token',
    'xunlei_cookie', 'xunlei_refresh_token',
]);

// ---------- HTTP / cookie 工具 ----------
function collectCookies(res, jar = {}) {
    let list = [];
    if (typeof res.headers.getSetCookie === 'function') list = res.headers.getSetCookie();
    else {
        const h = res.headers.get('set-cookie');
        if (h) list = h.split(/,(?=\s*[^;,=]+=[^;,]*)/);
    }
    for (const line of list) {
        const pair = String(line).split(';')[0];
        const i = pair.indexOf('=');
        if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
    }
    return jar;
}
const jarStr = (jar) =>
    Object.entries(jar || {}).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join('; ');

async function req(url, { method = 'GET', jar, referer, form, json, headers = {}, timeout = 15000 } = {}) {
    const h = { 'User-Agent': UA_PC, ...headers };
    if (referer) h.Referer = referer;
    if (jar && jarStr(jar)) h.Cookie = jarStr(jar);
    let body;
    if (form) {
        h['Content-Type'] = 'application/x-www-form-urlencoded';
        body = new URLSearchParams(
            Object.entries(form).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)])
        );
    } else if (json !== undefined) {
        h['Content-Type'] = 'application/json';
        body = JSON.stringify(json);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
        const res = await fetch(url, { method, headers: h, body, redirect: 'manual', signal: ctrl.signal });
        if (jar) collectCookies(res, jar);
        const buf = Buffer.from(await res.arrayBuffer());
        const text = buf.toString('utf8');
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (e) { /* 非 JSON */ }
        return { status: res.status, headers: res.headers, buf, text, json: parsed };
    } finally {
        clearTimeout(timer);
    }
}
// 手动跟随重定向逐跳收集 cookie
async function reqFollow(url, opts = {}, jar = {}) {
    let cur = url;
    let method = opts.method || 'GET';
    let form = opts.form;
    let json = opts.json;
    for (let hop = 0; hop < 8; hop++) {
        const r = await req(cur, { ...opts, method, form, json, jar });
        const loc = r.headers.get('location');
        if ([301, 302, 303, 307, 308].includes(r.status) && loc) {
            cur = new URL(loc, cur).href;
            if (r.status !== 307 && r.status !== 308) { method = 'GET'; form = undefined; json = undefined; }
            continue;
        }
        return { ...r, finalUrl: cur, jar };
    }
    throw new Error('重定向次数过多');
}
async function retry(fn, n = 3) {
    for (let i = 0; ; i++) {
        try { return await fn(); }
        catch (e) {
            if (i >= n - 1) throw e;
            await new Promise((r) => setTimeout(r, 800));
        }
    }
}
const randHex = (n) =>
    [...crypto.getRandomValues(new Uint8Array(n / 2))]
        .map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();

// ---------- 夸克 / UC (同系 CAS) ----------
const CAS = {
    quark: {
        api: 'https://uop.quark.cn', clientId: 532, bizHost: 'https://pan.quark.cn',
        qrBase: 'https://su.quark.cn/4_eMHBJ',
        bizStr: 'S:custom|OPT:SAREA@0|OPT:IMMERSIVE@1|OPT:BACK_BTN_STYLE@0', field: 'quark_cookie',
    },
    uc: {
        api: 'https://api.open.uc.cn', clientId: 381, bizHost: 'https://drive.uc.cn',
        qrBase: 'https://su.uc.cn/1_n0ZCv?uc_param_str=dsdnfrpfbivesscpgimibtbmnijblauputogpintnwktprchmt',
        bizStr: 'S:custom|C:titlebar_fix', field: 'uc_cookie',
    },
};
async function casStart(pan) {
    const c = CAS[pan];
    const jar = {};
    const r = await req(`${c.api}/cas/ajax/getTokenForQrcodeLogin`, {
        method: 'POST', jar, referer: c.bizHost + '/',
        form: { client_id: c.clientId, v: '1.2', request_id: Date.now() },
    });
    const token = r.json?.data?.members?.token;
    if (r.json?.status !== 2000000 || !token) throw new Error('取二维码失败');
    const sep = c.qrBase.includes('?') ? '&' : '?';
    const qrContent = `${c.qrBase}${sep}token=${token}&client_id=${c.clientId}&ssb=weblogin` +
        (pan === 'quark' ? '&uc_param_str=' : '') +
        `&uc_biz_str=${encodeURIComponent(c.bizStr)}`;
    return { qrContent, session: { token, jar } };
}
async function casPoll(pan, s) {
    const c = CAS[pan];
    const jar = { ...(s.jar || {}) };
    const r = await req(`${c.api}/cas/ajax/getServiceTicketByQrcodeToken`, {
        method: 'POST', jar, referer: c.bizHost + '/',
        form: { client_id: c.clientId, v: '1.2', request_id: Date.now(), token: s.token },
    });
    const st = r.json?.status;
    if (st === 50004001) return { status: 'waiting' };
    if (st === 50004003) return { status: 'scanned' };
    if (st !== 2000000) return { status: 'expired', code: st };
    const ticket = r.json.data.members.service_ticket;
    const bizJar = {};
    const info = await req(`${c.bizHost}/account/info?st=${encodeURIComponent(ticket)}`,
        { jar: bizJar, referer: c.bizHost + '/' });
    // account/info 对游客也回 success:true + ctoken, 必须有登录态字段才算换票成功
    const loginKeys = ['__pus', '__puus', '__kp', '__kps', '__uid'];
    if (!info.json?.success || !loginKeys.some((k) => bizJar[k]))
        return { status: 'expired', code: 'exchange' };
    // 补全 cookie: account/info 下发的字段常缺 __puus/__pus, 再调 drive 接口
    // auth/pc/flush + config 合并全域 cookie, 否则播放取链会被判游客/登录失效
    if (pan === 'quark') {
        const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
            'quark-cloud-drive/3.20.0 Chrome/112.0.5615.165 Safari/537.36 Channel/pckk_other_ch';
        for (const path of ['auth/pc/flush', 'config']) {
            try {
                await req(`https://drive-pc.quark.cn/1/clouddrive/${path}?pr=ucpro&fr=pc`,
                    { jar: bizJar, referer: c.bizHost + '/', headers: { 'User-Agent': ua } });
            } catch (e) { /* 补全失败不阻塞保存, 播放时会再补 */ }
            if (bizJar.__puus && bizJar.__pus) break;
        }
    }
    const credentials = { [c.field]: jarStr(bizJar) };
    if (pan === 'uc') credentials.uc_token = ticket;
    return { status: 'success', credentials };
}

// ---------- 阿里云盘 ----------
async function aliStart() {
    const jar = {};
    const r = await req(
        'https://passport.aliyundrive.com/newlogin/qrcode/generate.do?appName=aliyun_drive&fromSite=52',
        { jar, referer: 'https://www.aliyundrive.com/' });
    const d = r.json?.content?.data;
    if (!d?.codeContent) throw new Error('取二维码失败');
    return { qrContent: d.codeContent, session: { t: d.t, ck: d.ck, jar } };
}
async function aliPoll(s) {
    const jar = { ...(s.jar || {}) };
    const r = await req(
        'https://passport.aliyundrive.com/newlogin/qrcode/query.do?appName=aliyun_drive&fromSite=52', {
            method: 'POST', jar, referer: 'https://www.aliyundrive.com/',
            form: {
                t: s.t, ck: s.ck, appName: 'aliyun_drive', appEntrance: 'web',
                isMobile: 'false', lang: 'zh_CN', returnUrl: '', fromSite: '52', bizParams: '',
            },
        });
    const d = r.json?.content?.data || {};
    if (d.qrCodeStatus === 'NEW') return { status: 'waiting' };
    if (d.qrCodeStatus === 'SCANED') return { status: 'scanned' };
    if (d.qrCodeStatus === 'CONFIRMED') {
        let refreshToken = '';
        try {
            const biz = JSON.parse(Buffer.from(d.bizExt, 'base64').toString('utf8'));
            refreshToken = biz?.pds_login_result?.refreshToken || biz?.refreshToken || '';
        } catch (e) { /* 解析失败走下面校验 */ }
        if (!refreshToken) return { status: 'expired', code: 'no-token' };
        return { status: 'success', credentials: { ali_token: refreshToken } };
    }
    return { status: 'expired', code: d.qrCodeStatus || '' };
}

// ---------- 百度网盘 (长轮询, 短超时) ----------
async function baiduStart() {
    return retry(async () => {
        const jar = {};
        const r = await req('https://passport.baidu.com/v2/api/getqrcode?lp=pc&qrloginfrom=pc',
            { jar, referer: 'https://pan.baidu.com/' });
        const d = r.json || {};
        if (d.errno !== 0 || !d.sign) throw new Error('取二维码失败');
        // 官方二维码图片经服务端同源代理转 data URI, 页面不直连外站
        const imgUrl = 'https://' + String(d.imgurl).replace(/^https?:\/\//, '');
        const img = await req(imgUrl, { jar, referer: 'https://pan.baidu.com/' });
        if (img.status !== 200 || !img.buf.length) throw new Error('二维码图片获取失败');
        const ct = img.headers.get('content-type') || 'image/png';
        return {
            qrImage: `data:${ct};base64,${img.buf.toString('base64')}`,
            session: { sign: d.sign, gid: randHex(32), jar },
        };
    });
}
async function baiduPoll(s) {
    const q = new URLSearchParams({
        channel_id: s.sign, tpl: 'netdisk', apiver: 'v3', tt: String(Date.now()), gid: s.gid,
    });
    let d;
    try {
        const r = await req(`https://passport.baidu.com/channel/unicast?${q}`,
            { jar: s.jar, referer: 'https://pan.baidu.com/', timeout: 9000 });
        d = r.json || {};
    } catch (e) {
        return { status: 'waiting' }; // 长轮询超时/断连按等待处理
    }
    if (d.errno === 1) return { status: 'waiting' };
    if (d.errno !== 0) return { status: 'expired', code: d.errno };
    let v = {};
    try { v = JSON.parse(d.channel_v || '{}'); } catch (e) { /* 按等待 */ }
    if (v.status === 0 && v.v) {
        const jar = { ...(s.jar || {}) };
        const eq = new URLSearchParams({
            bduss: v.v, u: 'https://pan.baidu.com/disk/home',
            loginVersion: 'v4', qrcode: '1', tpl: 'netdisk', apiver: 'v3',
        });
        await reqFollow(`https://passport.baidu.com/v2/api/qrbdusslogin?${eq}`,
            { referer: 'https://pan.baidu.com/' }, jar);
        if (!jar.BDUSS) return { status: 'expired', code: 'exchange' };
        return { status: 'success', credentials: { baidu_cookie: jarStr(jar) } };
    }
    if (v.status === 2) return { status: 'scanned' };
    if (v.status === 1 || v.status === undefined) return { status: 'waiting' };
    return { status: 'expired', code: v.status };
}

// ---------- 115网盘 (长轮询, 短超时) ----------
async function y115Start() {
    return retry(async () => {
        const jar = {};
        const r = await req('https://qrcodeapi.115.com/api/1.0/web/1.0/token/',
            { jar, referer: 'https://115.com/' });
        const d = r.json || {};
        if (d.state !== 1 || !d.data?.uid) throw new Error('取二维码失败');
        const { uid, time, sign, qrcode } = d.data;
        return {
            qrContent: qrcode || `https://115.com/scan/dg-${uid}`,
            session: { uid, time, sign, jar },
        };
    });
}
async function y115Poll(s) {
    const q = new URLSearchParams({
        uid: s.uid, time: String(s.time), sign: s.sign, _: String(Date.now()),
    });
    let d;
    try {
        const r = await req(`https://qrcodeapi.115.com/get/status/?${q}`,
            { jar: s.jar, referer: 'https://115.com/', timeout: 9000 });
        d = r.json || {};
    } catch (e) {
        return { status: 'waiting' };
    }
    const st = d.data?.status;
    if (st === undefined || st === null || st === 0) return { status: 'waiting' };
    if (st === 1) return { status: 'scanned' };
    if (st === 2) {
        const jar = { ...(s.jar || {}) };
        const r = await req('https://passportapi.115.com/app/1.0/web/1.0/login/qrcode', {
            method: 'POST', jar, referer: 'https://115.com/', form: { account: s.uid },
        });
        (function walk(o) {
            if (!o || typeof o !== 'object') return;
            for (const [k, val] of Object.entries(o)) {
                if (['UID', 'CID', 'SEID'].includes(k) && typeof val === 'string' && val) jar[k] = val;
                else walk(val);
            }
        })(r.json);
        if (!jar.UID) return { status: 'expired', code: 'exchange' };
        return { status: 'success', credentials: { y115_cookie: jarStr(jar) } };
    }
    return { status: 'expired', code: st };
}

// ---------- 天翼云盘 ----------
const TY_APP = '9317140619';
async function tianyiStart() {
    const jar = {};
    const u1 = `https://cloud.189.cn/api/portal/unifyLoginForPC.action?appId=${TY_APP}` +
        `&clientType=10020&returnURL=${encodeURIComponent('https://cloud.189.cn/web/redirect.html')}` +
        `&timeStamp=${Date.now()}`;
    const r1 = await req(u1, { jar });
    const loc1 = r1.headers.get('location');
    if (!loc1) throw new Error('取二维码失败');
    const r2 = await req(loc1, { jar });
    const loc2 = r2.headers.get('location');
    if (!loc2) throw new Error('取二维码失败');
    const u = new URL(loc2);
    const reqId = u.searchParams.get('reqId');
    const lt = u.searchParams.get('lt');
    const headers = { Referer: 'https://open.e.189.cn/', Reqid: reqId, lt };
    const conf = await req('https://open.e.189.cn/api/logbox/oauth2/appConf.do',
        { method: 'POST', jar, headers, form: { appId: TY_APP } });
    const uu = await req('https://open.e.189.cn/api/logbox/oauth2/getUUID.do',
        { method: 'POST', jar, headers, form: { appId: TY_APP } });
    if (!uu.json?.uuid) throw new Error('取二维码失败');
    return {
        qrContent: uu.json.uuid,
        session: {
            reqId, lt, jar,
            paramId: conf.json?.data?.paramId, returnUrl: conf.json?.data?.returnUrl,
            uuid: uu.json.uuid, encryuuid: uu.json.encryuuid,
        },
    };
}
async function tianyiPoll(s) {
    const r = await req('https://open.e.189.cn/api/logbox/oauth2/qrcodeLoginState.do', {
        method: 'POST', jar: s.jar,
        headers: { Referer: 'https://open.e.189.cn/', Reqid: s.reqId, lt: s.lt },
        form: {
            appId: TY_APP, clientType: '1', returnUrl: s.returnUrl, paramId: s.paramId,
            uuid: s.uuid, encryuuid: s.encryuuid, date: new Date().toISOString(),
            timeStamp: String(Date.now()), cb_SaveName: '3', isOauth2: 'false', state: '',
        },
    });
    const st = r.json?.status;
    if (st === -106) return { status: 'waiting' };
    if (st === 0 && r.json.redirectUrl) {
        const jar = { ...(s.jar || {}) };
        await reqFollow(r.json.redirectUrl, { referer: 'https://open.e.189.cn/' }, jar);
        if (!jarStr(jar)) return { status: 'expired', code: 'exchange' };
        return { status: 'success', credentials: { tianyi_cookie: jarStr(jar) } };
    }
    // 已扫码/过期状态码未实测: 未知状态先按等待处理并回传 code 便于排查, 会话总时长兜底过期
    return { status: 'waiting', code: st };
}

// ---------- 123云盘 ----------
const P123 = 'https://yun.123pan.com/a/api';
const P123H = { platform: 'web', Origin: 'https://yun.123pan.cn', Referer: 'https://yun.123pan.cn/login' };
async function pan123Start() {
    const r = await req(`${P123}/user/qr-code/generate`, { headers: P123H });
    const d = r.json?.data;
    if (!d?.uniID) throw new Error('取二维码失败');
    return {
        qrContent: `${d.url}?env=production&uniID=${d.uniID}&source=123pan&type=login`,
        session: { uniID: d.uniID },
    };
}
async function pan123Poll(s) {
    const r = await req(`${P123}/user/qr-code/result?uniID=${encodeURIComponent(s.uniID)}`,
        { headers: P123H });
    const j = r.json || {};
    if (j.code === 200) {
        const d = j.data || {};
        const token = d.token || d.accessToken || d.access_token || '';
        if (!token) return { status: 'expired', code: 'no-token' };
        return { status: 'success', credentials: { pan123_token: token } };
    }
    const map = { 0: 'waiting', 1: 'scanned', 2: 'expired', 3: 'scanned', 4: 'expired' };
    return { status: map[j.data?.loginStatus] || 'waiting', code: j.data?.loginStatus };
}

// ---------- PikPak / 迅雷 (OAuth device flow) ----------
function deviceFlow(host, clientId, field, refreshField) {
    return {
        async start() {
            const r = await req(`${host}/v1/auth/device/code`, { method: 'POST', json: { client_id: clientId } });
            if (!r.json?.device_code) throw new Error('取二维码失败');
            return {
                qrContent: r.json.verification_uri_complete,
                expiresIn: r.json.expires_in,
                session: { device_code: r.json.device_code },
            };
        },
        async poll(s) {
            const r = await req(`${host}/v1/auth/token`, {
                method: 'POST',
                json: {
                    client_id: clientId,
                    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
                    device_code: s.device_code,
                },
            });
            if (r.json?.access_token) {
                const credentials = { [field]: r.json.access_token };
                if (r.json.refresh_token) credentials[refreshField] = r.json.refresh_token;
                return { status: 'success', credentials };
            }
            const err = r.json?.error || '';
            if (err === 'authorization_pending' || err === 'slow_down') return { status: 'waiting' };
            if (/expired|denied/.test(err)) return { status: 'expired', code: err };
            return { status: 'waiting', code: err };
        },
    };
}
const pikpak = deviceFlow('https://user.mypikpak.com', 'YUMx5nI8ZU8Ap8pm', 'pikpak_cookie', 'pikpak_refresh_token');
const xunlei = deviceFlow('https://xluser-ssl.xunlei.com', 'XW5SkOhLDjnOZP7J', 'xunlei_cookie', 'xunlei_refresh_token');

const IMPL = {
    ali: { start: aliStart, poll: aliPoll },
    quark: { start: () => casStart('quark'), poll: (s) => casPoll('quark', s) },
    uc: { start: () => casStart('uc'), poll: (s) => casPoll('uc', s) },
    '115': { start: y115Start, poll: y115Poll },
    baidu: { start: baiduStart, poll: baiduPoll },
    tianyi: { start: tianyiStart, poll: tianyiPoll },
    '123': { start: pan123Start, poll: pan123Poll },
    pikpak, xunlei,
};

// ---------- 会话管理 (内存, 5 分钟过期) ----------
const sessions = new Map();
const SESSION_TTL = 5 * 60 * 1000;

export async function qrStart(pan) {
    const impl = IMPL[pan];
    if (!impl) throw new Error('该网盘不支持扫码登录');
    const { qrContent, qrImage, session, expiresIn } = await impl.start();
    const id = randomUUID();
    const ttl = Math.min((expiresIn || 300) * 1000, SESSION_TTL);
    sessions.set(id, { pan, session, expireAt: Date.now() + ttl });
    // 清理过期会话
    for (const [k, v] of sessions) if (v.expireAt < Date.now()) sessions.delete(k);
    return {
        ok: true,
        sessionId: id,
        qrImage: qrImage || qrSvgDataUri(qrContent),
        expiresIn: Math.floor(ttl / 1000),
    };
}

export async function qrPoll(sessionId) {
    const entry = sessions.get(sessionId);
    if (!entry) return { ok: true, status: 'expired' };
    if (entry.expireAt < Date.now()) {
        sessions.delete(sessionId);
        return { ok: true, status: 'expired' };
    }
    let r;
    try {
        r = await IMPL[entry.pan].poll(entry.session);
    } catch (e) {
        return { ok: true, status: 'waiting', code: 'net' };
    }
    if (r.status === 'success') {
        sessions.delete(sessionId);
        const saved = [];
        for (const [k, v] of Object.entries(r.credentials || {})) {
            if (SAVE_FIELDS.has(k) && typeof v === 'string' && v) {
                await setPanField(k, v);
                saved.push(k);
            }
        }
        if (!saved.length) return { ok: true, status: 'expired', code: 'no-credentials' };
        return { ok: true, status: 'success', saved };
    }
    if (r.status === 'expired') sessions.delete(sessionId);
    return { ok: true, status: r.status, ...(r.code !== undefined ? { code: r.code } : {}) };
}

export function qrCancel(sessionId) {
    sessions.delete(sessionId);
    return { ok: true };
}
