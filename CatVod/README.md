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

## 站点概况

76 站：影视 49 + 音乐/听书 9 + 网盘 18。全部站名采用「两字名|类别」格式（如 玩偶|4K、韩剧|秒播、漫剧|小猫、悦听类 小云|听书、虎牙|直播、蜻蜓|电台）。

- 基础：配置|中心、豆瓣|首页、手动|推送
- 网盘：玩偶|4K、蜗牛|4K、观影|4K、原盘|4K、移动|4K、盘迷|4K、盘搜|网盘、TG搜|网盘、TG|频道、社区|网盘、臻藏|4K、光鸭|4K、视界|4K、合集|网盘、我的|网盘、Alist|网盘、测试|Alist、聚影|4K
- 影视：洛雪|聚合、摩哩|秒播、六维|秒播、毒舌|秒播、皮皮|秒播、四K|秒播、蘑菇|秒播、茶杯|秒播、看看|秒播、大全|秒播、凡客|秒播、追剧|秒播、可可|秒播、摩影|秒播、独播|秒播、八号|秒播、韩剧|秒播、261228|秒播、片库|4K、哔哩|影视、全网|采集、爱看|采集、天堂|采集、瓜子|秒播、懂片|秒播
- 短剧/动漫/少儿：短剧|聚合、短剧|好看、久久|短剧、微微|动漫、西瓜|动漫、花子|动漫、魔都|动漫、樱花|漫剧、兔兔|少儿、宝宝|少儿、贝瓦|少儿、梨园|戏曲、糖豆|舞蹈、轮回|舞曲
- 直播/体育：华视|直播、虎牙|直播、斗鱼|直播、点播|直播、看球|体育、咖啡|体育、WWE|体育
- 听书/音乐：喜马|听书、蜻蜓|电台、小云|听书、听友|听书、轮回|歌曲、小酷|音乐、小狗|音乐、小秋|音乐、小易|音乐。

个别站点因域名失效/接口加密/需登录暂时无数据（聚影、久久短剧、瓜子影视、懂片帝、听友听书等），保留占位待修复。

## 配置中心（网盘 cookie）

网盘站（玩偶/蜗牛/盘搜/TG搜/123社区/我的网盘/网盘合集等）转存播放需填对应网盘 cookie/token：

- 打开配置中心任意配置项，播放「打开配置网页」，在表单填写保存；
- 或在配置中心搜索框输入 `字段名=值`（如 `quark_cookie=xxxx`），清除输入 `clear 字段名`。

字段：`ali_token`、`quark_cookie`、`uc_cookie`、`uc_token`、`y115_cookie`、`baidu_cookie`、`tianyi_cookie`、`pan123_cookie`、`pan123_token`、`pikpak_cookie`、`xunlei_cookie`。

凭据只保存在 App 本地 `db.json`，不上传；仓库内 `index.config.js` 与源码中均为空占位，不含任何账号信息。填入自己的凭据时请勿提交到公开仓库。
