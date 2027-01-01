# Loon 插件与规则（自用）

本目录是 axtyet 自用的 Loon 插件、规则与配置备份：插件收进 `plugins/`、规则收进 `rules/`、插件引用的脚本收进 `scripts/`，插件内脚本链接全部指向本仓库。原作者署名保留在各文件头部，版权归各原作者所有。

| 项目 | 链接 | 说明 |
|---|---|---|
| iPhone 配置 | [iPhone.lcf](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/iPhone.lcf) | 当前 iPhone Loon 配置备份（节点订阅与 MITM 证书已脱敏占位，使用前自行填入） |
| 插件目录 | [plugins/](plugins/) | 仓库全部插件文件 |
| 规则目录 | [rules/](rules/) | 仓库全部规则文件 |
| 脚本目录 | [scripts/](scripts/) | 插件引用的脚本（82 个） |

更新方式约定：插件与规则订阅均设**手动更新**。安装时复制表中链接，在 Loon 中以插件/规则订阅添加，并按表设置策略。

## 目录

1. [iPhone Loon 已安装插件](#一iphone-loon-已安装插件)
2. [iPhone Loon 远程规则与仓库对照](#二iphone-loon-远程规则与仓库对照)
3. [仓库全部插件](#三仓库全部插件)
4. [仓库全部规则](#四仓库全部规则)
5. [脚本与定期同步](#五脚本与定期同步)


## 一、iPhone Loon 已安装插件

2027-01-01 从 iPhone Loon 当前配置（iPhone.lcf）读取：共 **53 个，启用 50 个、禁用 3 个**。下表「仓库文件」为本仓库对应备份，可用其链接重装；「当前来源」为 Loon 里实际订阅的地址出处。

| # | 插件 | 状态 | 策略 | 当前来源 | 仓库文件 |
|---:|---|---|---|---|---|
| 1 | UC浏览器去广告 | ✅ 启用 | - | raw.githubusercontent.com/axtyet/script-silo | [UCBrowser.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/UCBrowser.lpx) |
| 2 | 百度地图去广告 | ✅ 启用 | - | raw.githubusercontent.com/xingjiu29/BaiduMap | [BaiduMap.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduMap.lpx) |
| 3 | bilibiliEx | ✅ 启用 | - | raw.githubusercontent.com/nekosayax/bilibiliEx | [bilibiliEx.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/bilibiliEx.lpx) |
| 4 | 秋风去广告 | ✅ 启用 | REJECT | raw.githubusercontent.com/TG-Twilight/AWAvenue-Ads-Rule | [AWAvenue-Ads-Rule.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/AWAvenue-Ads-Rule.lpx) |
| 5 | HTTPDNS拦截器 | ✅ 启用 | - | kelee | [Block_HTTPDNS.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Block_HTTPDNS.lpx) |
| 6 | 资源解析器 | ✅ 启用 | - | raw.githubusercontent.com/mc2u/Loon | [loon_resource_parser.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/loon_resource_parser.lpx) |
| 7 | 广告平台拦截器 | ✅ 启用 | - | kelee | [BlockAdvertisers.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BlockAdvertisers.lpx) |
| 8 | 哔哩哔哩增强 | ⏸️ 禁用 | - | raw.githubusercontent.com/kokoryh/Sparkle | [bilibili.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/bilibili.lpx) |
| 9 | Apple天气增强 | ✅ 启用 | - | kelee | [AppleWeatherEnhancer.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/AppleWeatherEnhancer.lpx) |
| 10 | 京东比价 | ✅ 启用 | - | kelee | [JD_Price.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/JD_Price.lpx) |
| 11 | 酷安去广告 | ✅ 启用 | - | kelee | [CoolApk_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/CoolApk_remove_ads.lpx) |
| 12 | 菜鸟去广告 | ✅ 启用 | - | kelee | [Cainiao_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Cainiao_remove_ads.lpx) |
| 13 | 夸克去广告 | ✅ 启用 | - | kelee | [QuarkBrowser_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QuarkBrowser_remove_ads.lpx) |
| 14 | 知乎去广告 | ✅ 启用 | - | kelee | [Zhihu_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Zhihu_remove_ads.lpx) |
| 15 | 微博去广告 | ✅ 启用 | - | kelee | [Weibo_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weibo_remove_ads.lpx) |
| 16 | 京东去广告 | ✅ 启用 | - | kelee | [JD_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/JD_remove_ads.lpx) |
| 17 | 淘宝去广告 | ✅ 启用 | - | kelee | [Taobao_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Taobao_remove_ads.lpx) |
| 18 | 滴滴去广告 | ✅ 启用 | - | kelee | [DiDi_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/DiDi_remove_ads.lpx) |
| 19 | 闲鱼去广告 | ✅ 启用 | - | kelee | [FleaMarket_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/FleaMarket_remove_ads.lpx) |
| 20 | Keep去广告 | ✅ 启用 | - | kelee | [Keep_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Keep_remove_ads.lpx) |
| 21 | 12306去广告 | ✅ 启用 | - | kelee | [12306_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/12306_remove_ads.lpx) |
| 22 | 小红书去广告 | ✅ 启用 | - | kelee | [RedPaper_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/RedPaper_remove_ads.lpx) |
| 23 | 下厨房去广告 | ✅ 启用 | - | kelee | [XiaChuFang_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/XiaChuFang_remove_ads.lpx) |
| 24 | 拼多多去广告 | ✅ 启用 | - | kelee | [PinDuoDuo_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/PinDuoDuo_remove_ads.lpx) |
| 25 | QQ音乐去广告 | ✅ 启用 | - | kelee | [QQMusic_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QQMusic_remove_ads.lpx) |
| 26 | 哔哩哔哩去广告 | ⏸️ 禁用 | 香港节点 | kelee | [Bilibili_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Bilibili_remove_ads.lpx) |
| 27 | 顺丰速运去广告 | ✅ 启用 | - | kelee | [SF-Express_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/SF-Express_remove_ads.lpx) |
| 28 | 高德地图去广告 | ✅ 启用 | - | kelee | [Amap_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Amap_remove_ads.lpx) |
| 29 | 百度网盘去广告 | ✅ 启用 | - | kelee | [BaiduNetDisk_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduNetDisk_remove_ads.lpx) |
| 30 | 番茄小说去广告 | ✅ 启用 | - | kelee | [DragonRead_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/DragonRead_remove_ads.lpx) |
| 31 | 七猫小说去广告 | ✅ 启用 | - | kelee | [SevenCat_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/SevenCat_remove_ads.lpx) |
| 32 | 航旅纵横去广告 | ✅ 启用 | - | kelee | [Umetrip_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Umetrip_remove_ads.lpx) |
| 33 | 薄荷健康去广告 | ✅ 启用 | - | kelee | [BooHee_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BooHee_remove_ads.lpx) |
| 34 | 金山文档去广告 | ✅ 启用 | - | kelee | [WPS_Documents_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/WPS_Documents_remove_ads.lpx) |
| 35 | 腾讯文档去广告 | ✅ 启用 | - | kelee | [TXDocs_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/TXDocs_remove_ads.lpx) |
| 36 | 百度网页去广告 | ✅ 启用 | - | kelee | [BaiduSearchWebpage_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduSearchWebpage_remove_ads.lpx) |
| 37 | 网易云音乐去广告 | ✅ 启用 | - | kelee | [NeteaseCloudMusic_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/NeteaseCloudMusic_remove_ads.lpx) |
| 38 | 微信公众号去广告 | ✅ 启用 | - | kelee | [Weixin_Official_Accounts_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weixin_Official_Accounts_remove_ads.lpx) |
| 39 | 网易邮箱大师去广告 | ✅ 启用 | - | kelee | [MailMaster_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/MailMaster_remove_ads.lpx) |
| 40 | 扫描全能王 | ✅ 启用 | - | yfamilys.com/plugin/CamScanner.plugin | [CamScanner.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/CamScanner.plugin) |
| 41 | 微信小程序去广告 | ✅ 启用 | - | kelee | [WexinMiniPrograms_Remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/WexinMiniPrograms_Remove_ads.lpx) |
| 42 | YouTube去广告 | ✅ 启用 | - | kelee | [YouTube_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/YouTube_remove_ads.lpx) |
| 43 | YouTube双语翻译 | ✅ 启用 | - | kelee | [YouTubeSubtitlesTranslation.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/YouTubeSubtitlesTranslation.lpx) |
| 44 | 快捷搜索 | ✅ 启用 | - | kelee | [QuickSearch.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QuickSearch.lpx) |
| 45 | QQ链接解锁 | ✅ 启用 | - | kelee | [QQ_Redirect.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QQ_Redirect.lpx) |
| 46 | 微信外部链接解锁 | ✅ 启用 | - | kelee | [Weixin_external_links_unlock.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weixin_external_links_unlock.lpx) |
| 47 | 配置增强 | ✅ 启用 | - | github.com/Moli-X/Tool | [General.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/General.plugin) |
| 48 | 节点检测工具 | ✅ 启用 | - | kelee | [Node_detection_tool.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Node_detection_tool.lpx) |
| 49 | 节点检测工具 | ⏸️ 禁用 | - | github.com/Moli-X/Tool | [Node_detection_tool.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Node_detection_tool.plugin) |
| 50 | 节点质量查询 | ✅ 启用 | - | raw.githubusercontent.com/Roddy-D/Loon_plugins | [iptest.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/iptest.lpx) |
| 51 | 节点TCPing连通性测试 | ✅ 启用 | 节点选择 | raw.githubusercontent.com/Roddy-D/Loon_plugins | [nodetcpcheck.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/nodetcpcheck.lpx) |
| 52 | BoxJs | ✅ 启用 | FINAL | kelee | [BoxJs.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BoxJs.lpx) |
| 53 | Script-Hub | ✅ 启用 | 香港节点 | kelee | [Script-Hub.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Script-Hub.lpx) |

## 二、iPhone Loon 远程规则与仓库对照

iPhone Loon 当前远程规则共 **17 条**。核查结果：此前仓库 `rules/` 只有 **AI.lsr** 一条与之对应，其余 16 条不在仓库；2027-01-01 已按上游原文件全部补入 `rules/`（保留来源注释），现 17 条在仓库均有对应文件。本地规则 4 条（ts.net 直连、gs-loc 两条 REJECT、FINAL）在 iPhone.lcf 内，不单独成文件。

| # | 规则（tag） | 策略 | 状态 | 仓库文件 | 上游来源 |
|---:|---|---|---|---|---|
| 1 | 局域网 | DIRECT | ✅ 启用 | [LocalAreaNetwork.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/LocalAreaNetwork.list) | raw.githubusercontent.com/ACL4SSR/ACL4SSR |
| 2 | 去广告 | REJECT | ✅ 启用 | [Advertising.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Advertising.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 3 | 玩偶站点 | DIRECT | ✅ 启用 | [ResourceSite.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ResourceSite.lsr) | raw.githubusercontent.com/eulac-dev/Proxy |
| 4 | 网盘站点 | DIRECT | ✅ 启用 | [PanVod.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/PanVod.lsr) | raw.githubusercontent.com/eulac-dev/Proxy |
| 5 | AI | 美国节点 | ✅ 启用 | [AI.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/AI.lsr) | raw.githubusercontent.com/axtyet/script-silo |
| 6 | 电报消息 | 电报消息 | ✅ 启用 | [Telegram.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Telegram.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 7 | 油管视频 | 油管视频 | ✅ 启用 | [YouTube.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/YouTube.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 8 | 奈飞视频 | 奈飞视频 | ✅ 启用 | [Netflix.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Netflix.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 9 | 巴哈姆特 | 巴哈姆特 | ✅ 启用 | [Bahamut.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Bahamut.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 10 | 国内媒体 | 港台番剧 | ✅ 启用 | [CNMedia.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/CNMedia.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 11 | 苹果服务 | 苹果服务 | ✅ 启用 | [Apple.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Apple.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 12 | Github | 节点选择 | ✅ 启用 | [Github.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Github.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 13 | TestFlight | 节点选择 | ✅ 启用 | [TestFlight.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/TestFlight.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 14 | 国内域名 | DIRECT | ✅ 启用 | [ChinaMaxNoIP.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ChinaMaxNoIP.list) | raw.githubusercontent.com/blackmatrix7/ios_rule_script |
| 15 | 全球规则 | 节点选择 | ✅ 启用 | [ProxyGFWlist.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ProxyGFWlist.list) | raw.githubusercontent.com/ACL4SSR/ACL4SSR |
| 16 | 全球直连 | DIRECT | ✅ 启用 | [Direct.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Direct.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |
| 17 | GEOIP_CN | DIRECT | ✅ 启用 | [GEOIP_CN.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/GEOIP_CN.lsr) | raw.githubusercontent.com/Tartarus2014/Loon-Script |

> 说明：补入的规则是备份托管，iPhone Loon 里目前仍订阅上游链接，未改动现有配置；需要换成本仓库链接时逐条替换即可，策略保持不变。


## 三、仓库全部插件

`plugins/` 共 77 个插件文件，下表列 76 个（另有 1 个按要求不在此列）。状态为与 iPhone Loon 已安装清单的对照：已装的标启用/禁用，未装的是精选或备份，装前请冷启动对应 App 验证。

| 插件 | 文件 | 状态 | 用途 | 来源 |
|---|---|---|---|---|
| 12306去广告 | [12306_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/12306_remove_ads.lpx) | ✅ 已装·启用 | 12306去广告 | kelee |
| 阿里巴巴 | [Alibaba.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Alibaba.lpx) | 未装 |  | github.com/fmz200/wool_scripts |
| 阿里云盘去广告【自用】 | [AlibabaCloudDrive.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/AlibabaCloudDrive.lpx) | 未装 | 阿里云盘去广告 | 奶思（经 mingforge 聚合） |
| 高德地图去广告 | [Amap_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Amap_remove_ads.lpx) | ✅ 已装·启用 | 高德地图去广告 | kelee |
| Apple天气增强 | [AppleWeatherEnhancer.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/AppleWeatherEnhancer.lpx) | ✅ 已装·启用 |  | kelee |
| 秋风去广告【自用】 | [AWAvenue-Ads-Rule.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/AWAvenue-Ads-Rule.lpx) | ✅ 已装·启用 | 秋风广告规则拦截 | TG-Twilight |
| 百度地图去广告【自用】 | [BaiduMap.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduMap.lpx) | ✅ 已装·启用 | 百度地图去广告与精简 | 杏九 xingjiu29 |
| 百度网盘去广告 | [BaiduNetDisk_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduNetDisk_remove_ads.lpx) | ✅ 已装·启用 | 百度网盘去广告 | kelee |
| 百度网页去广告 | [BaiduSearchWebpage_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduSearchWebpage_remove_ads.lpx) | ✅ 已装·启用 | 百度网页去广告 | kelee |
| 贴吧去广告【自用】 | [BaiduTiebaLite.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BaiduTiebaLite.lpx) | 未装 | 贴吧精简净化（app2smile 版） | app2smile |
| 哔哩哔哩增强 | [bilibili.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/bilibili.lpx) | ⏸️ 已装·禁用 | 哔哩哔哩增强 | kokoryh/Sparkle |
| 哔哩哔哩去广告 | [Bilibili_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Bilibili_remove_ads.lpx) | ⏸️ 已装·禁用 | 哔哩哔哩去广告 | kelee |
| bilibiliEx【自用】 | [bilibiliEx.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/bilibiliEx.lpx) | ✅ 已装·启用 | 哔哩哔哩增强净化 | nekosayax |
| HTTPDNS拦截器 | [Block_HTTPDNS.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Block_HTTPDNS.lpx) | ✅ 已装·启用 |  | kelee |
| 广告平台拦截器 | [BlockAdvertisers.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BlockAdvertisers.lpx) | ✅ 已装·启用 |  | kelee |
| 薄荷健康去广告 | [BooHee_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BooHee_remove_ads.lpx) | ✅ 已装·启用 | 薄荷健康去广告 | kelee |
| BoxJs | [BoxJs.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/BoxJs.lpx) | ✅ 已装·启用 |  | kelee |
| 菜鸟去广告 | [Cainiao_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Cainiao_remove_ads.lpx) | ✅ 已装·启用 | 菜鸟去广告 | kelee |
| 扫描全能王 | [CamScanner.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/CamScanner.plugin) | ✅ 已装·启用 |  | yfamilys.com/plugin/CamScanner.plugin |
| 中国移动云盘去广告【自用】 | [ChinaMobileCloudDrive.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/ChinaMobileCloudDrive.lpx) | 未装 | 中国移动云盘去广告 | 奶思（经 mingforge 聚合） |
| 南方航空去广告【自用】 | [ChinaSouthernAirlines.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/ChinaSouthernAirlines.lpx) | 未装 | 南航 App 去广告 | 奶思（经 mingforge 聚合） |
| 酷安去广告 | [CoolApk_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/CoolApk_remove_ads.lpx) | ✅ 已装·启用 | 酷安去广告 | kelee |
| 滴滴去广告 | [DiDi_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/DiDi_remove_ads.lpx) | ✅ 已装·启用 | 滴滴去广告 | kelee |
| 豆瓣去广告【自用】 | [Douban.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Douban.lpx) | 未装 | 豆瓣去广告 | 奶思（经 mingforge 聚合） |
| 斗鱼去广告【自用】 | [DouyuLive.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/DouyuLive.lpx) | 未装 | 斗鱼去广告与页面精简、屏蔽 P2P | nekosayax |
| 番茄小说去广告 | [DragonRead_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/DragonRead_remove_ads.lpx) | ✅ 已装·启用 | 番茄小说去广告 | kelee |
| 闲鱼去广告 | [FleaMarket_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/FleaMarket_remove_ads.lpx) | ✅ 已装·启用 | 闲鱼去广告 | kelee |
| 🍟 Fries: 🌐 General Enhanced | [General.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/General.plugin) | ✅ 已装·启用 |  | github.com/Moli-X/Tool |
| 🍟 Fries: 🚫 Block HTTPDNS | [HTTPDNS.Block.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/HTTPDNS.Block.plugin) | 未装 |  | github.com/VirgilClyne/GetSomeFries |
| 节点质量查询 | [iptest.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/iptest.lpx) | ✅ 已装·启用 | 节点质量查询 | Roddy-D/Loon_plugins |
| 爱奇艺去广告【自用】 | [iQIYI.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/iQIYI.lpx) | 未装 | 爱奇艺去广告 | 奶思（经 mingforge 聚合） |
| IT之家去广告【自用】 | [ITHome.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/ITHome.lpx) | 未装 | IT之家去广告（kelee 版） | kelee |
| 京东比价 | [JD_Price.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/JD_Price.lpx) | ✅ 已装·启用 |  | kelee |
| 京东去广告 | [JD_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/JD_remove_ads.lpx) | ✅ 已装·启用 | 京东去广告 | kelee |
| Keep去广告 | [Keep_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Keep_remove_ads.lpx) | ✅ 已装·启用 | Keep去广告 | kelee |
| 资源解析器【自用】 | [loon_resource_parser.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/loon_resource_parser.lpx) | ✅ 已装·启用 | 订阅资源解析 | mc2u |
| 网易邮箱大师去广告 | [MailMaster_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/MailMaster_remove_ads.lpx) | ✅ 已装·启用 | 网易邮箱大师去广告 | kelee |
| 芒果TV去广告【自用】 | [MangoTV.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/MangoTV.lpx) | 未装 | 芒果TV 去广告 | 奶思（经 mingforge 聚合） |
| 美团外卖去广告【自用】 | [MeituanWaimai.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/MeituanWaimai.lpx) | 未装 | 美团外卖全场景去广告 | 杏九 xingjiu29 |
| 网易云音乐去广告 | [NeteaseCloudMusic_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/NeteaseCloudMusic_remove_ads.lpx) | ✅ 已装·启用 | 网易云音乐去广告 | kelee |
| 节点检测工具 | [Node_detection_tool.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Node_detection_tool.lpx) | ✅ 已装·启用 |  | kelee |
| 节点检测工具 | [Node_detection_tool.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Node_detection_tool.plugin) | ⏸️ 已装·禁用 |  | github.com/Moli-X/Tool |
| 节点TCPing连通性测试 | [nodetcpcheck.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/nodetcpcheck.lpx) | ✅ 已装·启用 | 节点TCPing连通性测试 | Roddy-D/Loon_plugins |
| 向日葵去广告 | [OraySunlogin_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/OraySunlogin_remove_ads.lpx) | 未装 | 向日葵去广告 | kelee |
| PikPak去广告【自用】 | [PikPak.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/PikPak.lpx) | 未装 | PikPak 去广告 | 奶思（经 mingforge 聚合） |
| 拼多多去广告 | [PinDuoDuo_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/PinDuoDuo_remove_ads.lpx) | ✅ 已装·启用 | 拼多多去广告 | kelee |
| 起点读书去广告【自用】 | [QiDianReading.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QiDianReading.lpx) | 未装 | 起点读书去广告（kelee 版） | kelee |
| QQ链接解锁 | [QQ_Redirect.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QQ_Redirect.lpx) | ✅ 已装·启用 |  | kelee |
| QQ音乐去广告 | [QQMusic_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QQMusic_remove_ads.lpx) | ✅ 已装·启用 | QQ音乐去广告 | kelee |
| 夸克去广告 | [QuarkBrowser_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QuarkBrowser_remove_ads.lpx) | ✅ 已装·启用 | 夸克去广告 | kelee |
| 快捷搜索 | [QuickSearch.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/QuickSearch.lpx) | ✅ 已装·启用 |  | kelee |
| 小红书去广告 | [RedPaper_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/RedPaper_remove_ads.lpx) | ✅ 已装·启用 | 小红书去广告 | kelee |
| Script-Hub | [Script-Hub.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Script-Hub.lpx) | ✅ 已装·启用 |  | kelee |
| Script Hub: 重写 & 规则集转换 | [Script-Hub.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Script-Hub.plugin) | 未装 | Script Hub: 重写 & 规则集转换 | https://raw.githubusercontent.com/Moli-X/Tool/X/Loon/Plugin/Kelee/Script-Hub.plugin |
| 墨鱼手记页一键添加插件 | [ScriptHub.Loon.plugin](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/ScriptHub.Loon.plugin) | 未装 |  | ddgksf2013.top/module/ScriptHub.Loon.plugin |
| 七猫小说去广告 | [SevenCat_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/SevenCat_remove_ads.lpx) | ✅ 已装·启用 | 七猫小说去广告 | kelee |
| 顺丰速运去广告 | [SF-Express_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/SF-Express_remove_ads.lpx) | ✅ 已装·启用 | 顺丰速运去广告 | kelee |
| 什么值得买去广告【自用】 | [SMZDM.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/SMZDM.lpx) | 未装 | 什么值得买去广告（kelee 版） | kelee |
| 淘宝去广告 | [Taobao_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Taobao_remove_ads.lpx) | ✅ 已装·启用 | 淘宝去广告 | kelee |
| 迅雷去广告【自用】 | [Thunder.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Thunder.lpx) | 未装 | 迅雷去广告 | 奶思（经 mingforge 聚合） |
| 天翼云盘去广告【自用】 | [TianYiCloudDrive.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/TianYiCloudDrive.lpx) | 未装 | 天翼云盘去广告 | 奶思（经 mingforge 聚合） |
| 腾讯文档去广告 | [TXDocs_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/TXDocs_remove_ads.lpx) | ✅ 已装·启用 | 腾讯文档去广告 | kelee |
| UC浏览器去广告 | [UCBrowser.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/UCBrowser.lpx) | ✅ 已装·启用 | UC浏览器去广告 | github.com/fmz200/wool_scripts |
| 航旅纵横去广告 | [Umetrip_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Umetrip_remove_ads.lpx) | ✅ 已装·启用 | 航旅纵横去广告 | kelee |
| 微博去广告 | [Weibo_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weibo_remove_ads.lpx) | ✅ 已装·启用 | 微博去广告 | kelee |
| 微信外部链接解锁 | [Weixin_external_links_unlock.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weixin_external_links_unlock.lpx) | ✅ 已装·启用 |  | kelee |
| 微信公众号去广告 | [Weixin_Official_Accounts_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Weixin_Official_Accounts_remove_ads.lpx) | ✅ 已装·启用 | 微信公众号去广告 | kelee |
| 微信小程序去广告 | [WexinMiniPrograms_Remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/WexinMiniPrograms_Remove_ads.lpx) | ✅ 已装·启用 | 微信小程序去广告 | kelee |
| 金山文档去广告 | [WPS_Documents_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/WPS_Documents_remove_ads.lpx) | ✅ 已装·启用 | 金山文档去广告 | kelee |
| 下厨房去广告 | [XiaChuFang_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/XiaChuFang_remove_ads.lpx) | ✅ 已装·启用 | 下厨房去广告 | kelee |
| 小黑盒去广告 | [XiaoHeiHe_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/XiaoHeiHe_remove_ads.lpx) | 未装 | 小黑盒去广告 | kelee |
| 小红书 | [Xiaohongshu.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Xiaohongshu.lpx) | 未装 |  | github.com/fmz200/wool_scripts |
| 喜马拉雅去广告【自用】 | [Ximalaya.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Ximalaya.lpx) | 未装 | 喜马拉雅去广告 | 奶思（经 mingforge 聚合） |
| YouTube去广告 | [YouTube_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/YouTube_remove_ads.lpx) | ✅ 已装·启用 | YouTube去广告 | kelee |
| YouTube双语翻译 | [YouTubeSubtitlesTranslation.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/YouTubeSubtitlesTranslation.lpx) | ✅ 已装·启用 |  | kelee |
| 知乎去广告 | [Zhihu_remove_ads.lpx](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Zhihu_remove_ads.lpx) | ✅ 已装·启用 | 知乎去广告 | kelee |

## 四、仓库全部规则

`rules/` 共 **28 条**：iPhone Loon 正在用的 17 条（AI 原有 + 本次补入 16 条），加上此前精选的可选规则 11 条。⚠️ 可选规则与正在用的多有重叠，表中已注明二选一关系，不要叠加同类。

| 规则 | 文件 | 条数 | 用途 | 建议策略 | 来源 |
|---|---|---:|---|---|---|
| AdvertisingLite | [AdvertisingLite.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/AdvertisingLite.list) | 376 | 轻量广告拦截，与 Advertising.lsr/秋风去广告勿全开 | REJECT | mingforge/ios-rules |
| AI | [AI.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/AI.lsr) | 245 | AI 服务分流（iPhone Loon 正在用） | 美国节点 | kelee（原版失效后托管于此） |
| AppleCDN | [AppleCDN.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/AppleCDN.list) | 58 | Apple CDN 下载分流，与 Apple.lsr 二选一 | 直连/自选 | mingforge/ios-rules |
| BiliBili | [BiliBili.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/BiliBili.list) | 134 | 哔哩哔哩单独分流 | 直连/自选 | mingforge/ios-rules |
| BlockHttpDNS | [BlockHttpDNS.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/BlockHttpDNS.list) | 63 | 拦截 HTTPDNS，与已装 HTTPDNS 拦截器插件二选一 | REJECT | mingforge/ios-rules |
| ChinaMedia | [ChinaMedia.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ChinaMedia.list) | 453 | 国内流媒体分流，与 CNMedia.lsr 二选一 | 直连/国内媒体 | mingforge/ios-rules |
| Disney | [Disney.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Disney.list) | 262 | Disney+ 分流 | 流媒体策略组 | mingforge/ios-rules |
| GEOIP_CN | [GEOIP_CN.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/GEOIP_CN.lsr) | 1 | 中国 IP 直连（GEOIP,CN） | DIRECT | Tartarus2014/Loon-Script |
| Github | [Github.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Github.lsr) | 6 | GitHub 分流 | 节点选择 | Tartarus2014/Loon-Script |
| GlobalAI | [GlobalAI.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/GlobalAI.list) | 922 | 全球 AI 服务分流，与 AI.lsr 二选一勿叠加 | AI 策略组 | mingforge/ios-rules |
| GlobalMedia | [GlobalMedia.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/GlobalMedia.list) | 1021 | 全球流媒体总集，与单项媒体规则二选一 | 流媒体策略组 | mingforge/ios-rules |
| PikPak | [PikPak.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/PikPak.list) | 14 | PikPak 分流 | 网盘策略组 | mingforge/ios-rules |
| Spotify | [Spotify.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Spotify.list) | 42 | Spotify 分流 | 流媒体/自选 | mingforge/ios-rules |
| Tailscale | [Tailscale.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Tailscale.list) | 3 | Tailscale 域名直连，务必 DIRECT | DIRECT | mingforge/ios-rules |
| TestFlight | [TestFlight.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/TestFlight.lsr) | 2 | TestFlight 分流 | 节点选择 | Tartarus2014/Loon-Script |
| 全球直连 | [Direct.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Direct.lsr) | 24 | 全球直连规则集 | DIRECT | Tartarus2014/Loon-Script |
| 全球规则 | [ProxyGFWlist.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ProxyGFWlist.list) | 7381 | 全球代理规则集 | 节点选择 | ACL4SSR/ACL4SSR |
| 去广告 | [Advertising.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Advertising.lsr) | 969 | 广告域名拦截 | REJECT | Tartarus2014/Loon-Script |
| 国内域名 | [ChinaMaxNoIP.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ChinaMaxNoIP.list) | 125 | 国内域名直连（无 IP 版） | DIRECT | blackmatrix7/ios_rule_script |
| 国内媒体 | [CNMedia.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/CNMedia.lsr) | 16 | 国内媒体分流（上游 CN.lsr） | 港台番剧 | Tartarus2014/Loon-Script |
| 奈飞视频 | [Netflix.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Netflix.lsr) | 12 | Netflix 分流 | 奈飞视频 | Tartarus2014/Loon-Script |
| 局域网 | [LocalAreaNetwork.list](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/LocalAreaNetwork.list) | 37 | 局域网与保留地址直连 | DIRECT | ACL4SSR/ACL4SSR |
| 巴哈姆特 | [Bahamut.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Bahamut.lsr) | 5 | 巴哈姆特动画疯分流 | 巴哈姆特 | Tartarus2014/Loon-Script |
| 油管视频 | [YouTube.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/YouTube.lsr) | 12 | YouTube 分流 | 油管视频 | Tartarus2014/Loon-Script |
| 玩偶站点 | [ResourceSite.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/ResourceSite.lsr) | 21 | 玩偶站点直连 | DIRECT | eulac-dev/Proxy |
| 电报消息 | [Telegram.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Telegram.lsr) | 29 | Telegram 分流 | 电报消息 | Tartarus2014/Loon-Script |
| 网盘站点 | [PanVod.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/PanVod.lsr) | 52 | 网盘站点直连 | DIRECT | eulac-dev/Proxy |
| 苹果服务 | [Apple.lsr](https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/rules/Apple.lsr) | 20 | Apple 服务分流 | 苹果服务 | Tartarus2014/Loon-Script |

注意：Tailscale 务必走 DIRECT；BlockHttpDNS 规则与已装 HTTPDNS 拦截器插件二选一；AdvertisingLite 与 Advertising/秋风去广告勿全开；GlobalAI 与 AI.lsr 二选一；GlobalMedia 与油管/奈飞等单项媒体规则二选一。


## 五、脚本与定期同步

- `scripts/`：插件引用的脚本共 82 个，插件内链接全部指向本仓库，不依赖外部脚本源。
- 精选清单：[mingforge-manifest.json](mingforge-manifest.json)；定期同步脚本 `.github/scripts/sync_mingforge.py`，workflow 模板见 [sync-mingforge.workflow.yml](sync-mingforge.workflow.yml)（每周一同步，需手动放进 `.github/workflows/` 才自动跑）。
- 插件注释统一格式：首行来源、`#!name=名称【自用】`、`#!desc=【自用精选·来源】功能`，并保留原作者与 homepage。

