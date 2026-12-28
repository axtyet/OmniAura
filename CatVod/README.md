# CatVod 猫源

## 订阅链接

iOS 猫影视等支持猫源 bundle 的 App 用这个：

```
https://raw.githubusercontent.com/axtyet/OmniAura/main/CatVod/index.js.md5
```

TVBox（安卓）用这个 JSON 配置：

```
https://raw.githubusercontent.com/axtyet/OmniAura/main/CatVod/index.json
```

## 内容

- 猫源 bundle（`index.js` + `index.config.js` 及各自 `.md5`）：49 个站点（网盘/影视/短剧/听书/直播等），App 本地 Node 运行时执行，无需服务器。

bundle 站点：☘️ 豆瓣、⚙️ 配置中心、📅 261228、☁️ 玩偶、☁️ 蜗牛、☁️ 观影、☁️ 聚影、☁️ 盘搜、☁️ TG搜、☁️ TG频道、☁️ 123社区、☁️ 123臻藏阁、☁️ 光鸭臻影社、☁️ 观影视界、☁️ 洛雪聚合、☁️ HDmoli、☁️ 6v电影、☁️ 久久短剧、🎬 懂片帝、🎬 毒舌电影、🎬 PPnix、🎬 4K影视、🎬 蘑菇影视、🎬 茶杯虎、🎬 看看鸭、🎬 影视大全、🎬 vivy追番、🎬 西瓜卡通、🎬 凡客TV、🎬 爱追剧、🎬 瓜子影视、🎬 可可影视、🎬 Movtor、🎬 独播库、🎬 八号影视、🎬 韩小圈、🎬 樱花漫剧、🎬 聚合短剧、🎬 聚合采集、🎧 喜马拉雅、🎧 蜻蜓FM、🎧 听友听书、📺 华视界直播、⚽ 9580看球、📦 网盘合集、⭐️ 我的网盘、🎬 Alist-TVbox、♻️ Alist 测试、🚀 手动推送
- TVBox 配置 `index.json`：站点 31 个（CatVod JS 源 19 个 + drpy2 源 12 个），源文件在 `spider/catvod/`、`spider/js_dr2/`，drpy2 引擎 `drpy2.min.js`；直播 5 组（`json/lives/`）、解析 17 个。

TVBox 站点：03影院[优]、可可影视[优]、木兮[优]、Alist[盘]、嗷呜动漫[漫]、甜圈短剧[短]、聚合短剧[短]、百忙无果[官]、虎牙直播[官]、豆瓣[官]、哩哩[官]、央央[官]、奇奇[官]、果果[官]、酷酷[官]、博看听书[听]、爱上听书[听]、相声随身听[听]、听了么[听]、网抑云[听]、丫丫电子书[书]、TuneHub[B]、云游[游戏]、喜刷刷、月光影视、河南电视代理、海龟、爱玩音乐、荐片、爱看机器人[虫]、零度

## 说明

- bundle 为自写实现（2026-12-28）：按站点名单逐站从零编写 spider（CatPawOpen 格式），不含成人源。个别站点因域名失效/接口加密/需登录暂时无数据（聚影、久久短剧、瓜子影视、懂片帝、听友听书等），保留占位待修复。TVBox 版源文件源自 drpy-node（drpyS）v2.0.7 bundle 包（2026-11-15）。
- ⚙️ 配置中心：网盘站（玩偶/蜗牛/盘搜/TG搜/123社区/我的网盘/网盘合集等）转存播放需填对应网盘 cookie/token。打开配置中心任意配置项播放「打开配置网页」在表单填写保存；或在配置中心搜索框输入 `字段名=值`（如 `quark_cookie=xxxx`，字段：ali_token、quark_cookie、uc_cookie、uc_token、y115_cookie、baidu_cookie、tianyi_cookie、pan123_cookie、pan123_token、pikpak_cookie、xunlei_cookie），清除输入 `clear 字段名`。凭据只保存在 App 本地 db.json，不上传。
- `index.config.js` 中网盘 cookie/token/密码均为空占位，不含任何账号信息；填入自己的凭据时请勿提交到公开仓库。
