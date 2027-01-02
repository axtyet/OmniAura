# CatVod 猫源

自写猫源（CatPawOpen 格式 bundle），95 个站点，App 本地 Node 运行时执行，无需服务器。不含成人源、壁纸源。

## 订阅链接

iOS 猫影视等支持猫源 bundle 的 App 用这个：

```
https://raw.githubusercontent.com/axtyet/script-silo/main/CatVod/index.js.md5
```

## 目录结构

| 路径 | 说明 |
|---|---|
| `index.js` / `index.js.md5` | 构建好的猫源 bundle 及校验文件（订阅入口） |
| `index.config.js` / `index.config.js.md5` | bundle 配置（网盘 cookie/token 均为空占位）及校验文件 |
| `src/` | 源码工程：`src/sites/` 95 站 spider、`src/lib/` 公共引擎、`src/util/`、`src/catLib/`、`src/rules/`、`src/spider/`、`src/index.js`、`src/router.js`、`src/index.config.js` |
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

49 站：影视 31 + 音乐 3 + 网盘 15。站点：☘️ 豆瓣、⚙️ 配置中心、📅 261228、☁️ 玩偶、☁️ 蜗牛、☁️ 观影、☁️ 聚影、☁️ 盘搜、☁️ TG搜、☁️ TG频道、☁️ 123社区、☁️ 123臻藏阁、☁️ 光鸭臻影社、☁️ 观影视界、☁️ 洛雪聚合、☁️ HDmoli、☁️ 6v电影、☁️ 久久短剧、🎬 懂片帝、🎬 毒舌电影、🎬 PPnix、🎬 4K影视、🎬 蘑菇影视、🎬 茶杯虎、🎬 看看鸭、🎬 影视大全、🎬 vivy追番、🎬 西瓜卡通、🎬 凡客TV、🎬 爱追剧、🎬 瓜子影视、🎬 可可影视、🎬 Movtor、🎬 独播库、🎬 八号影视、🎬 韩小圈、🎬 樱花漫剧、🎬 聚合短剧、🎬 聚合采集、🎧 喜马拉雅、🎧 蜻蜓FM、🎧 听友听书、📺 华视界直播、⚽ 9580看球、📦 网盘合集、⭐️ 我的网盘、🎬 Alist-TVbox、♻️ Alist 测试、🚀 手动推送。

个别站点因域名失效/接口加密/需登录暂时无数据（聚影、久久短剧、瓜子影视、懂片帝、听友听书等），保留占位待修复。

## 配置中心（网盘 cookie）

网盘站（玩偶/蜗牛/盘搜/TG搜/123社区/我的网盘/网盘合集等）转存播放需填对应网盘 cookie/token：

- 打开配置中心任意配置项，播放「打开配置网页」，在表单填写保存；
- 或在配置中心搜索框输入 `字段名=值`（如 `quark_cookie=xxxx`），清除输入 `clear 字段名`。

字段：`ali_token`、`quark_cookie`、`uc_cookie`、`uc_token`、`y115_cookie`、`baidu_cookie`、`tianyi_cookie`、`pan123_cookie`、`pan123_token`、`pikpak_cookie`、`xunlei_cookie`。

凭据只保存在 App 本地 `db.json`，不上传；仓库内 `index.config.js` 与源码中均为空占位，不含任何账号信息。填入自己的凭据时请勿提交到公开仓库。

弹幕：配置中心「综合设置 → 弹幕设置」可开关自动推送、勾选预置弹幕源（默认启用稳健/Uncle Joel/小助理）、填自定义源与格式。
