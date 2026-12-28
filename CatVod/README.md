# CatVod 猫源（静态包）

TVBox / CatVod（猫影视）静态订阅包，源文件托管在本仓库，App 本地执行，无需服务器。

## 订阅链接

```
https://raw.githubusercontent.com/axtyet/OmniAura/main/CatVod/index.json
```

## 内容

- 站点 32 个：CatVod JS 源 20 个（`spider/catvod/`）+ drpy2 源 12 个（`spider/js_dr2/`，引擎 `drpy2.min.js`）
- 直播 5 组（`json/lives/`）、解析 18 个

站点：03影院[优]、可可影视[优]、木兮[优]、Alist[盘]、嗷呜动漫[漫]、甜圈短剧[短]、聚合短剧[短]、百忙无果[官]、虎牙直播[官]、豆瓣[官]、哩哩[官]、央央[官]、奇奇[官]、果果[官]、酷酷[官]、博看听书[听]、爱上听书[听]、相声随身听[听]、听了么[听]、网抑云[听]、丫丫电子书[书]、青木倪壁纸[画]、TuneHub[B]、云游[游戏]、喜刷刷、月光影视、河南电视代理、海龟、爱玩音乐、荐片、爱看机器人[虫]、零度

## 说明

- 源自 drpy-node（drpyS）v2.0.7 bundle 包（2026-11-15），版权归原作者所有。
- 静态包只含可在 App 本地执行的 JS 源；drpy 的 T4/Python 源需要服务端，不在此包内。
