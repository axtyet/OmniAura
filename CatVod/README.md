# CatVod 猫源

自写猫源（CatPawOpen 格式 bundle），76 个站点，App 本地 Node 运行时执行，无需服务器。不含成人源、壁纸源。

## 订阅链接

iOS 猫影视等支持猫源 bundle 的 App 用这个：

```
https://raw.githubusercontent.com/axtyet/OmniAura/main/CatVod/index.js.md5
```

## 目录结构

| 路径 | 说明 |
|---|---|
| `index.js` / `index.js.md5` | 构建好的猫源 bundle 及校验文件（订阅入口） |
| `index.config.js` / `index.config.js.md5` | bundle 配置（网盘 cookie/token 均为空占位）及校验文件 |
| `src/` | 源码工程：`src/sites/` 76 站 spider、`src/lib/` 公共引擎、`src/util/`、`src/catLib/`、`src/rules/`、`src/spider/`、`src/index.js`、`src/router.js`、`src/index.config.js` |
| `esbuild.js` / `esbuild-config.js` | 构建脚本（esbuild 打包 bundle 与配置） |
| `package.json` / `package-lock.json` | 依赖清单 |
| `sites-meta.json` | 站点元数据 |
| `scripts/` | 辅助脚本（单站测试等） |

## 构建方法

```bash
cd CatVod
npm install
npm run build
```

构建产物输出到 `dist/`（`index.js` + `index.config.js`）；发布时把产物复制到本目录根部，并重新计算各自的 `.md5` 文件（内容为对应文件的 md5 十六进制字符串）。

豆瓣|首页下一条是日期站（如 `261229|更新`），不是站源，只是订阅更新日期标识；每次 `npm run build` 时由 `scripts/gen-build-date.mjs` 按构建日（Asia/Shanghai，YYMMDD）自动生成 `src/build-date.js` 并更新该名称，无需手改。

## 站点概况

76 站：影视 59 + 音乐/听书 9 + 网盘 8。4K 站全部归入影视组，与片库|4K 相邻。全部站名采用「两字名|类别」格式（如 玩偶|4K、韩剧|秒播、漫剧|小猫、悦听类 小云|听书、虎牙|直播、蜻蜓|电台）。

站点顺序：相同类别相邻，按 4K → 影视 → 秒播 → 采集 → 网盘 → 动漫 → 漫剧 → 音乐 排列，未提到的类别放最后（配置|中心、豆瓣|首页、日期|更新 在最前）。App 按影视/音乐/网盘分组展示，组内顺序如下：

- 影视组（59）：配置|中心、豆瓣|首页、261229|更新（日期站，随构建日更新）、片库|4K、玩偶|4K、蜗牛|4K、观影|4K、原盘|4K、移动|4K、盘迷|4K、臻藏|4K、光鸭|4K、视界|4K、聚影|4K、哔哩|影视、摩哩|秒播、六维|秒播、毒舌|秒播、皮皮|秒播、四K|秒播、蘑菇|秒播、茶杯|秒播、看看|秒播、大全|秒播、凡客|秒播、追剧|秒播、可可|秒播、摩影|秒播、独播|秒播、八号|秒播、韩剧|秒播、瓜子|秒播、懂片|秒播、全网|采集、爱看|采集、天堂|采集、微微|动漫、西瓜|动漫、花子|动漫、魔都|动漫、樱花|漫剧、手动|推送、洛雪|聚合、短剧|聚合、短剧|好看、久久|短剧、兔兔|少儿、宝宝|少儿、贝瓦|少儿、梨园|戏曲、糖豆|舞蹈、轮回|舞曲、华视|直播、虎牙|直播、斗鱼|直播、点播|直播、看球|体育、咖啡|体育、WWE|体育
- 网盘组（8）：盘搜|网盘、TG搜|网盘、社区|网盘、合集|网盘、我的|网盘、Alist|网盘、TG|频道、测试|Alist
- 音乐组（9）：小酷|音乐、小狗|音乐、小秋|音乐、小易|音乐、喜马|听书、小云|听书、听友|听书、蜻蜓|电台、轮回|歌曲

个别站点因域名失效/接口加密/需登录暂时无数据（聚影、久久短剧、瓜子影视、懂片帝、听友听书等），保留占位待修复。

## 配置中心（网盘 cookie）

网盘站（玩偶/蜗牛/盘搜/TG搜/123社区/我的网盘/网盘合集等）转存播放需填对应网盘 cookie/token：

- 点配置中心齿轮打开配置网页（深色四标签页：网盘登录 / 站源设置 / 综合设置 / 备份数据），在「网盘登录」点对应网盘卡片，点「扫码登录」用对应网盘 App 扫码确认，凭据自动保存，徽标变「已配置」即成功（阿里/夸克/UC/115/百度/天翼/123/PikPak/迅雷 9 家均支持扫码）；也可手动粘贴 Cookie/Token 保存、清除、刷新状态；
- 「站源设置」可填 Alist 服务器地址、点播|直播订阅地址；「备份数据」可导出/导入全部配置（备份含凭据，切勿外传）；
- 或在配置中心搜索框输入 `字段名=值`（如 `quark_cookie=xxxx`），清除输入 `clear 字段名`。

字段：`ali_token`、`quark_cookie`、`uc_cookie`、`uc_token`、`y115_cookie`、`baidu_cookie`、`tianyi_cookie`、`pan123_cookie`、`pan123_token`、`pikpak_cookie`、`xunlei_cookie`。

凭据只保存在 App 本地 `db.json`，不上传；仓库内 `index.config.js` 与源码中均为空占位，不含任何账号信息。填入自己的凭据时请勿提交到公开仓库。
