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

- 猫源 bundle（`index.js` + `index.config.js` 及各自 `.md5`）：装入 18 个源（影视 15 + 音乐 2 + 网盘 Alist 1），App 本地 Node 运行时执行，无需服务器。
- TVBox 配置 `index.json`：站点 31 个（CatVod JS 源 19 个 + drpy2 源 12 个），源文件在 `spider/catvod/`、`spider/js_dr2/`，drpy2 引擎 `drpy2.min.js`；直播 5 组（`json/lives/`）、解析 17 个。

TVBox 站点：03影院[优]、可可影视[优]、木兮[优]、Alist[盘]、嗷呜动漫[漫]、甜圈短剧[短]、聚合短剧[短]、百忙无果[官]、虎牙直播[官]、豆瓣[官]、哩哩[官]、央央[官]、奇奇[官]、果果[官]、酷酷[官]、博看听书[听]、爱上听书[听]、相声随身听[听]、听了么[听]、网抑云[听]、丫丫电子书[书]、TuneHub[B]、云游[游戏]、喜刷刷、月光影视、河南电视代理、海龟、爱玩音乐、荐片、爱看机器人[虫]、零度

## 说明

- 源自 drpy-node（drpyS）v2.0.7 bundle 包（2026-11-15），bundle 构建基于 CatPawOpen 模板，版权归原作者所有。
- 未装入 bundle 的源：12 个 drpy2 源（引擎为同步 request 模型，与 bundle 的 Node 异步运行时不兼容，TVBox 版 `index.json` 里可用）；TuneHub[B]（加密源，无法在 Node 里直接加载，TVBox 版保留）。
- `index.config.js` 只有空占位，不含任何账号信息。
