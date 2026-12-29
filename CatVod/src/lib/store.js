// 本地持久化存储 (App 内 JsonDB db.json) + 配置中心数据访问
// index.js 启动时注入 db; 本地测试时用内存 Map 兜底
let db = null;
const mem = new Map();

export function setDb(instance) {
    db = instance;
}
export function getDb() {
    return db;
}

export async function storeGet(key, def = null) {
    if (db) {
        try {
            const v = await db.getData('/' + key);
            return v === undefined ? def : v;
        } catch (e) {
            return def;
        }
    }
    return mem.has(key) ? mem.get(key) : def;
}

// 写串行化: 避免多个字段连续保存时读-改-写互相覆盖
let writeQueue = Promise.resolve();
export function storeSet(key, value) {
    const run = async () => {
        if (db) {
            await db.push('/' + key, value, true);
            if (typeof db.save === 'function') await db.save();
            return;
        }
        mem.set(key, value);
    };
    writeQueue = writeQueue.then(run, run);
    return writeQueue;
}

// 网盘凭据字段定义: 配置中心与各网盘站共用
export const PAN_FIELDS = [
    { key: 'ali_token', pan: 'ali', label: '阿里云盘 Token', hint: 'refresh_token' },
    { key: 'quark_cookie', pan: 'quark', label: '夸克网盘 Cookie', hint: '夸克网页版 Cookie' },
    { key: 'uc_cookie', pan: 'uc', label: 'UC网盘 Cookie', hint: 'UC网页版 Cookie' },
    { key: 'uc_token', pan: 'uc', label: 'UC网盘 Token', hint: 'UC token(可选)' },
    { key: 'y115_cookie', pan: '115', label: '115网盘 Cookie', hint: '115网页版 Cookie' },
    { key: 'baidu_cookie', pan: 'baidu', label: '百度网盘 Cookie', hint: '百度网盘网页版 Cookie' },
    { key: 'tianyi_cookie', pan: 'tianyi', label: '天翼云盘 Cookie', hint: '天翼云盘 Cookie' },
    { key: 'pan123_cookie', pan: '123', label: '123网盘 Cookie', hint: '123云盘 Cookie' },
    { key: 'pan123_token', pan: '123', label: '123网盘 Token', hint: '123云盘 Authorization(可选)' },
    { key: 'pikpak_cookie', pan: 'pikpak', label: 'PikPak Token', hint: 'PikPak access_token(可选)' },
    { key: 'xunlei_cookie', pan: 'xunlei', label: '迅雷云盘 Token', hint: '迅雷 access_token(扫码登录自动保存)' },
];

export async function getPanConfig() {
    return (await storeGet('panConfig', {})) || {};
}
export async function setPanField(key, value) {
    const cfg = await getPanConfig();
    if (value) cfg[key] = value;
    else delete cfg[key];
    await storeSet('panConfig', cfg);
    return cfg;
}
// 按网盘类型取 cookie/token: pan in ali/quark/uc/115/baidu/tianyi/123/pikpak/xunlei
export async function getPanCookie(pan) {
    const cfg = await getPanConfig();
    const field = PAN_FIELDS.find((f) => f.pan === pan && cfg[f.key]);
    return field ? cfg[field.key] : '';
}
export function maskValue(v) {
    if (!v) return '未填写';
    // 只显示长度, 不回显任何明文片段
    return `已填写(共${String(v).length}字符)`;
}
