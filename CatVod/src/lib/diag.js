// 最近播放诊断记录: 配置中心「综合设置」展示, 供真机截图定位
// 只记录网盘/路线/接口状态码/错误信息, 绝不记录 cookie、token、直链全文
import { storeGet, storeSet } from './store.js';

const KEY = 'playDiag';
const MAX = 10;

function sanitizeText(s, max = 300) {
    return String(s || '')
        .replace(/https?:\/\/[^\s"']+/g, (u) => {
            try {
                const x = new URL(u);
                return x.origin + x.pathname.slice(0, 40) + '…';
            } catch (e) {
                return '[url]';
            }
        })
        .replace(/(__puus|__pus|__kp|__kps|cookie|token|stoken|auth_key)\s*[=:]\s*[^\s;,&"']+/gi, '$1=[已隐藏]')
        .slice(0, max);
}

export async function recordPlayDiag(entry) {
    try {
        const list = (await storeGet(KEY, [])) || [];
        const item = {
            time: new Date().toISOString(),
            pan: sanitizeText(entry.pan, 30),
            file: sanitizeText(entry.file, 80),
            size: Number(entry.size) || 0,
            ok: !!entry.ok,
            ms: Number(entry.ms) || 0,
            msg: sanitizeText(entry.msg, 300),
            steps: (entry.steps || []).slice(0, 20).map((s) => sanitizeText(s, 220)),
        };
        list.unshift(item);
        await storeSet(KEY, list.slice(0, MAX));
        return item;
    } catch (e) {
        return null;
    }
}

export async function getPlayDiag() {
    const list = (await storeGet(KEY, [])) || [];
    return Array.isArray(list) ? list : [];
}

export async function clearPlayDiag() {
    await storeSet(KEY, []);
}
