// ⚙️ 配置中心: 在 App 内填写各网盘 cookie/token, 持久化到本地 db.json
// 填写方式:
//  1) 打开本源 -> 点任意配置项 -> 播放「打开配置网页」在表单里填
//  2) 在本源搜索框输入  字段名=值  保存, 如 quark_cookie=xxxx ; 清除输入 clear 字段名
// 数据只保存在 App 本地, 不上传、不进仓库。
import { PAN_FIELDS, getPanConfig, setPanField, maskValue } from '../lib/store.js';
import { vod, pageResult } from '../util/native.js';

export const meta = {
    key: 'baseset',
    name: '⚙️ 配置中心',
    type: 3,
    searchable: 1,
    filterable: 0,
    quickSearch: 0,
};

const ALIASES = {
    阿里: 'ali_token',
    阿里云盘: 'ali_token',
    ali: 'ali_token',
    夸克: 'quark_cookie',
    quark: 'quark_cookie',
    uc: 'uc_cookie',
    UC: 'uc_cookie',
    '115': 'y115_cookie',
    百度: 'baidu_cookie',
    baidu: 'baidu_cookie',
    天翼: 'tianyi_cookie',
    '123': 'pan123_cookie',
    pikpak: 'pikpak_cookie',
    迅雷: 'xunlei_cookie',
};

async function fieldItems() {
    const cfg = await getPanConfig();
    return PAN_FIELDS.map((f) =>
        vod(f.key, f.label, '', maskValue(cfg[f.key]), {
            vod_content: `字段名: ${f.key}\n用途: ${f.hint}\n状态: ${maskValue(cfg[f.key])}\n填写: 点播放「打开配置网页」在表单填写; 或在本源搜索框输入 ${f.key}=你的值 保存; 清除输入 clear ${f.key}`,
        })
    );
}

export const impl = {
    async home() {
        return {
            class: [
                { type_id: 'pan', type_name: '网盘Cookie' },
                { type_id: 'help', type_name: '使用说明' },
            ],
            list: await fieldItems(),
        };
    },
    async category(id, page = 1) {
        if (id === 'help') {
            return pageResult(
                [
                    vod(
                        'help',
                        '配置中心使用说明',
                        '',
                        '点开看',
                        {
                            vod_content:
                                '网盘站（玩偶/蜗牛/盘搜/TG搜/123社区/我的网盘/网盘合集等）转存和播放需要对应网盘的 cookie/token。\n' +
                                '填写方法一: 打开任意配置项, 播放「打开配置网页」, 在网页表单里粘贴后保存。\n' +
                                '填写方法二: 在本源搜索框输入 字段名=值, 如 quark_cookie=xxxx, 回车即保存; 也可输入 夸克=xxxx。\n' +
                                '清除: 搜索框输入 clear 字段名。\n' +
                                '所有凭据只保存在本机 App 的 db.json, 不会上传到任何服务器。',
                        }
                    ),
                ],
                page,
                1,
                1
            );
        }
        const list = await fieldItems();
        return pageResult(list, page, 1, list.length);
    },
    async detail(id) {
        const cfg = await getPanConfig();
        const f = PAN_FIELDS.find((x) => x.key === id);
        if (!f) {
            return {
                list: [
                    vod('help', '配置中心使用说明', '', '', {
                        vod_content: '在搜索框输入 字段名=值 保存, 如 quark_cookie=xxxx; 或播放下方「打开配置网页」填写。',
                        vod_play_from: '配置',
                        vod_play_url: '打开配置网页$js2p://_WEB_/config-ui',
                    }),
                ],
            };
        }
        return {
            list: [
                vod(f.key, f.label, '', maskValue(cfg[f.key]), {
                    vod_content:
                        `字段名: ${f.key}\n用途: ${f.hint}\n当前状态: ${maskValue(cfg[f.key])}\n\n` +
                        `填写: 播放「打开配置网页」在表单粘贴保存; 或回本源搜索框输入 ${f.key}=你的值。\n` +
                        `清除: 搜索框输入 clear ${f.key}。凭据只存本机。`,
                    vod_play_from: '配置',
                    vod_play_url: '打开配置网页$js2p://_WEB_/config-ui',
                }),
            ],
        };
    },
    async search(wd) {
        const text = String(wd || '').trim();
        // clear 字段名
        const clearM = text.match(/^clear\s+(\S+)$/i);
        if (clearM) {
            const key = ALIASES[clearM[1]] || clearM[1];
            if (PAN_FIELDS.some((f) => f.key === key)) {
                await setPanField(key, '');
                return { list: [vod(key, `已清除 ${key}`, '', '完成')] };
            }
            return { list: [vod('err', `未知字段 ${clearM[1]}`, '', '请检查字段名')] };
        }
        // 字段名=值 / 别名=值
        const m = text.match(/^([A-Za-z0-9_一-龥]+)\s*=\s*(.+)$/s);
        if (m) {
            const key = ALIASES[m[1]] || m[1];
            const field = PAN_FIELDS.find((f) => f.key === key);
            if (!field) {
                return {
                    list: [
                        vod('err', `未知字段 ${m[1]}`, '', '可用字段见列表'),
                        ...(await fieldItems()),
                    ],
                };
            }
            await setPanField(key, m[2].trim());
            return {
                list: [
                    vod(key, `${field.label} 已保存`, '', maskValue(m[2].trim())),
                    ...(await fieldItems()),
                ],
            };
        }
        // 普通搜索: 按名称过滤字段
        const items = (await fieldItems()).filter(
            (v) => !text || v.vod_name.includes(text) || v.vod_id.includes(text)
        );
        return { list: items.length ? items : await fieldItems() };
    },
    async play(flag, id) {
        // 打开配置网页 (App 内 js2p://_WEB_ 会替换为本地服务地址)
        return { parse: 1, url: String(id || 'js2p://_WEB_/config-ui') };
    },
};
