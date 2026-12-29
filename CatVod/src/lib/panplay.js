// 统一网盘分享解析层 (自己实现)
// detail: 把分享链接展开为文件集 (每集一个文件), 集 id 编码分享链接+文件信息
// play: 用配置中心凭据把分享文件解析成可播放直链 (parse:0 + header)
import { getPanConfig } from './store.js';
import { recordPlayDiag } from './diag.js';
import { panTypeOf, PAN_DEFS } from './panhttp.js';
import { listQuark, playQuark, listUc, playUc } from './panres-quark.js';
import { listAli, playAli, list123, play123, listPikpak, playPikpak, listXunlei, playXunlei } from './panres-ali.js';
import { listBaidu, playBaidu, list115, play115, listTianyi, playTianyi } from './panres-baidu.js';

export const PAN_RESOLVERS = {
    quark: { list: listQuark, play: playQuark, credKeys: ['quark_cookie'] },
    uc: { list: listUc, play: playUc, credKeys: ['uc_cookie', 'uc_token'] },
    ali: { list: listAli, play: playAli, credKeys: ['ali_token'] },
    '123': { list: list123, play: play123, credKeys: ['pan123_token', 'pan123_cookie'] },
    pikpak: { list: listPikpak, play: playPikpak, credKeys: ['pikpak_cookie'] },
    xunlei: { list: listXunlei, play: playXunlei, credKeys: ['xunlei_cookie'] },
    baidu: { list: listBaidu, play: playBaidu, credKeys: ['baidu_cookie'] },
    '115': { list: list115, play: play115, credKeys: ['y115_cookie'] },
    tianyi: { list: listTianyi, play: playTianyi, credKeys: ['tianyi_cookie'] },
};

const VIDEO_RE = /\.(mp4|mkv|avi|mov|wmv|flv|webm|m4v|ts|m2ts|rmvb|rm|mpg|mpeg|3gp|iso)(\?|$)/i;
export const isVideoName = (name) => VIDEO_RE.test(String(name || ''));

function b64encode(s) {
    return Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64decode(s) {
    return Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

// 集 id: panplay://<base64url(json {t:type,u:shareUrl,f:file})>
export function encodePanEp(type, shareUrl, file) {
    return 'panplay://' + b64encode(JSON.stringify({ t: type, u: shareUrl, f: file || null }));
}
export function decodePanEp(id) {
    const s = String(id || '');
    if (!s.startsWith('panplay://')) return null;
    try {
        return JSON.parse(b64decode(s.slice('panplay://'.length)));
    } catch (e) {
        return null;
    }
}

function cleanEpName(name, fallback) {
    const n = String(name || '')
        .replace(/[$#]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return (n || fallback).slice(0, 80);
}

const listCache = new Map(); // shareUrl -> {at, result}
async function listShare(type, shareUrl, cfg) {
    const hit = listCache.get(shareUrl);
    if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.result;
    const resolver = PAN_RESOLVERS[type];
    let result;
    try {
        result = await Promise.race([
            resolver.list(shareUrl, cfg),
            new Promise((res) => setTimeout(() => res({ ok: false, msg: '解析超时', files: [] }), 20000)),
        ]);
    } catch (e) {
        result = { ok: false, msg: e.message, files: [] };
    }
    if (result && result.ok) listCache.set(shareUrl, { at: Date.now(), result });
    return result || { ok: false, msg: '解析失败', files: [] };
}

// detail 展开: links [{type,label,url}] -> vod_play_from/vod_play_url
// 能列出文件时每集一个视频文件; 列不出/无解析器时保留单集分享链接 (play 时再解析/提示)
export async function expandPanPlayFields(links) {
    const cfg = await getPanConfig().catch(() => ({}));
    const groups = new Map();
    for (const l of links || []) {
        if (!groups.has(l.label)) groups.set(l.label, []);
        groups.get(l.label).push(l);
    }
    const from = [];
    const urls = [];
    for (const [label, arr] of groups) {
        const eps = [];
        for (const l of arr) {
            const resolver = PAN_RESOLVERS[l.type];
            let expanded = false;
            if (resolver) {
                const r = await listShare(l.type, l.url, cfg);
                if (r.ok && r.files && r.files.length) {
                    const videos = r.files.filter((f) => !f.isDir && isVideoName(f.name));
                    const use = videos.length ? videos : r.files.filter((f) => !f.isDir);
                    if (use.length) {
                        expanded = true;
                        use.slice(0, 200).forEach((f, i) => {
                            const epName =
                                use.length > 1 || arr.length > 1
                                    ? cleanEpName(f.name.replace(/\.[^.]+$/, ''), '第' + (i + 1) + '集')
                                    : cleanEpName(f.name.replace(/\.[^.]+$/, ''), '播放');
                            eps.push(`${epName}$${encodePanEp(l.type, l.url, f)}`);
                        });
                    }
                }
            }
            if (!expanded) eps.push(`${arr.length > 1 ? '链接' + (eps.length + 1) : '打开链接'}$${l.url}`);
        }
        from.push(label);
        urls.push(eps.join('#'));
    }
    return { vod_play_from: from.join('$$$'), vod_play_url: urls.join('$$$') };
}

// play 入口: 集 id 为 panplay:// 或原始分享链接
export async function resolvePanPlay(flag, id) {
    const t0 = Date.now();
    const raw = String(id || '').trim();
    if (/\.m3u8(\?|$)/i.test(raw) || /\.mp4(\?|$)/i.test(raw)) return { parse: 0, url: raw };
    const ep = decodePanEp(raw);
    const shareUrl = ep ? ep.u : raw;
    const type = ep ? ep.t : panTypeOf(shareUrl).type;
    const resolver = PAN_RESOLVERS[type];
    const label = (PAN_DEFS.find((d) => d.type === type) || {}).label || '网盘';
    const fileName = ep?.f?.name || '';
    const fileSize = ep?.f?.size || 0;
    // 失败也要把原因带回去: App 对 msg 的支持不一, 多字段冗余 + 诊断落盘
    const fail = async (msg, steps) => {
        await recordPlayDiag({
            pan: label, file: fileName, size: fileSize, ok: false,
            ms: Date.now() - t0, msg, steps: steps || [],
        });
        return { parse: 0, url: '', msg, message: msg, error: msg, err: msg };
    };
    if (!resolver) return { parse: 1, url: shareUrl };
    const cfg = await getPanConfig().catch(() => ({}));
    const hasCred = resolver.credKeys.some((k) => cfg[k]);
    if (!hasCred) {
        return fail(`${label}未配置凭据: 请到配置中心「网盘登录」扫码登录${label}后再播放`, ['无凭据']);
    }
    try {
        let file = ep ? ep.f : null;
        if (!file) {
            const r = await listShare(type, shareUrl, cfg);
            if (!r.ok || !r.files || !r.files.length)
                return fail(`${label}分享解析失败: ${r.msg || '无文件'}`, ['list失败']);
            const videos = r.files.filter((f) => !f.isDir && isVideoName(f.name));
            file = (videos.length ? videos : r.files.filter((f) => !f.isDir))[0];
            if (!file) return fail(`${label}分享里没有可播放文件`, ['list无视频文件']);
        }
        const p = await Promise.race([
            resolver.play(shareUrl, cfg, file),
            new Promise((res) =>
                setTimeout(() => res({ ok: false, msg: '解析超时(60s), 请重试', diag: ['总超时60s'] }), 60000)
            ),
        ]);
        if (p && p.ok && p.url) {
            await recordPlayDiag({
                pan: label, file: file.name || fileName, size: file.size || fileSize,
                ok: true, ms: Date.now() - t0, msg: p.msg || 'ok', steps: p.diag || [],
            });
            return { parse: 0, url: p.url, header: p.header || {} };
        }
        return fail(`${label}播放解析失败: ${(p && p.msg) || '未知错误'}`, (p && p.diag) || []);
    } catch (e) {
        return fail(`${label}播放解析失败: ${e.message}`, ['异常:' + e.message]);
    }
}
