# script-silo

个人资源仓库：Loon 插件与脚本、图标、影视源托管。

## 目录

| 目录 | 说明 |
|---|---|
| [`loon-plugins/`](loon-plugins/) | Loon 插件备份与自制插件，插件在 `plugins/`（57 个），引用脚本在 `scripts/`（62 个），自包含不依赖原作者服务器；索引见 [loon-plugins/README.md](loon-plugins/README.md) |
| [`icons/`](icons/) | 图标库（105 个），索引 [`icons.json`](icons.json) 自动生成 |
| [`CatVod/`](CatVod/) | 自写猫源 bundle 订阅文件（59 站，iOS 订阅 `CatVod/index.js.md5`；源码在私人仓库 CatPawOpen） |
| [`Webox/`](Webox/) | WeBox 源，按 Movies / Live / Drama / 18+ 分类 |
| [`xptv/`](xptv/) | XPTV 影视源（自动同步上游） |
| [`MusicSources/`](MusicSources/) | 洛雪音源（41 个），索引 `MusicSources/index.json` |

上游脚本镜像不在本仓库，需要时引用 [axtyet/OriginGlean](https://github.com/axtyet/OriginGlean) 的 `upstream/`。

## 订阅链接

**猫源（iOS 猫影视等）**
```
https://raw.githubusercontent.com/axtyet/script-silo/main/CatVod/index.js.md5
```

**WeBox**
```
https://raw.githubusercontent.com/axtyet/script-silo/main/Webox/index.json
```

**Loon iPhone 配置**（脱敏版：节点订阅与 MITM 证书为占位，使用前填入自己的订阅并生成/导入证书）
```
https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/iPhone.lcf
```

**Loon 插件**（示例：优酷去广告，其余见 loon-plugins 索引）
```
https://raw.githubusercontent.com/axtyet/script-silo/main/loon-plugins/plugins/Youku.plugin
```

**洛雪音源索引**
```
https://raw.githubusercontent.com/axtyet/script-silo/main/MusicSources/index.json
```

**图标索引**
```
https://raw.githubusercontent.com/axtyet/script-silo/main/icons.json
```

## 说明

- 插件与脚本为版本快照，不自动跟随上游更新，版权归原作者所有，插件内保留了原作者信息。
- 插件引用的脚本与图标链接均指向本仓库。
