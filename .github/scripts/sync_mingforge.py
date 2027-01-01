#!/usr/bin/env python3
"""同步 mingforge 精选（自用）到本仓库。

只更新 loon-plugins/mingforge-manifest.json 清单内的插件、规则与脚本：
- 插件源自 mingforge/ios-rules rewrite/Loon/*.lpx，统一头部（中文名+【自用】、
  desc 前缀【自用精选·mingforge】、raw-url 指本仓库；原作者/homepage 保留，
  本仓库 icons/ 有对应图标时改用本仓库图标）。
- 插件引用的脚本全部下载到 loon-plugins/scripts/，链接改指本仓库 raw；
  清单 scripts 映射之外的脚本链接按文件名自动收编并告警，请补进清单。
- 规则源自 rule/Loon/*/*.list（Tailscale 为 rule/Extra/Loon/T/tailscale/），
  头部注明自用精选、来源与建议策略。
用法：python3 .github/scripts/sync_mingforge.py [--root 仓库根] [--check] [--update-readme]
--check 只比对不写文件，有差异退出码 1。重复运行幂等（每次从上游原文重建）。
"""
import argparse
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

SCRIPT_URL_RE = re.compile(r"https?://[^\s,\"'\)\]]+\.(?:js|jq)(?:\?[^\s,\"'\)\]]*)?")
GENERIC_NAMES = {"json.js", "sign.js", "index.js", "main.js", "script.js"}


def fetch(url: str) -> str:
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "script-silo-sync-mingforge"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.read().decode("utf-8")
        except Exception as exc:  # noqa: BLE001 - retry then report
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"下载失败 {url}: {last}")


def raw_url(base: str, path: str) -> str:
    return base.rstrip("/") + "/" + urllib.parse.quote(path)


def transform_plugin(text: str, item: dict, manifest: dict, script_map: dict, warnings: list) -> str:
    self_base = manifest["self_raw_base"]
    lines = text.replace("\r\n", "\n").split("\n")
    # 收集并规范化头部 #!key=value（头部可夹普通注释行，原样保留在头部区）
    header, body, i = [], [], 0
    while i < len(lines) and (lines[i].startswith("#!") or lines[i].startswith("# ") or lines[i].strip() == ""):
        if lines[i].startswith("#!"):
            m = re.match(r"#!\s*([^=]+?)\s*=\s*(.*)$", lines[i])
            if m:
                header.append([m.group(1).strip(), m.group(2).strip()])
            else:
                header.append([None, lines[i]])
        elif lines[i].startswith("# ") and not any(k for k, _ in header):
            header.append([None, lines[i]])  # 上游首行说明注释保留
        i += 1
        if i < len(lines) and lines[i].startswith("["):
            break
    body = lines[i:]
    fields = {k: v for k, v in header if k}
    fields["name"] = item["name"]
    desc = fields.get("desc", "")
    desc = re.sub(r"^【自用精选·mingforge】", "", desc)
    fields["desc"] = "【自用精选·mingforge】" + desc
    if item.get("icon_repo"):
        fields["icon"] = raw_url(self_base, item["icon_repo"])
    fields["raw-url"] = raw_url(self_base, item["target"])
    # 统一注释风格（同 DouyuLive.lpx）：补齐缺失项
    fields.setdefault("author", "mingforge")
    fields.setdefault("homepage", f"https://github.com/{manifest['upstream_repo']}")
    fields.setdefault("icon", raw_url(self_base, "icons/AdBlock.png"))
    fields.setdefault("tag", "去广告")
    fields.setdefault("loon_version", "3.5.1(998)")
    fields.setdefault("date", "2027-01-01")
    order = ["name", "desc", "author", "homepage", "icon", "raw-url", "tag",
             "loon_version", "date", "tg-channel"]
    first = next((v for k, v in header if k is None and "(Loon" in v), None)
    if not first:
        base = item["name"].replace("【自用】", "")
        first = f"# {base} (Loon, upstream {manifest['upstream_repo']})"
    out = [first]
    seen = set()
    for key in order:
        if key in fields:
            out.append(f"#!{key}={fields[key]}")
            seen.add(key)
    for key, _ in header:
        if key and key not in seen and key in fields:
            out.append(f"#!{key}={fields[key]}")
            seen.add(key)
    out.append(f"# 自用精选：源自 mingforge（{manifest['upstream_repo']} {item['source']}），"
               "原作者见 #!author；本仓库整理版，引用脚本以本仓库链接为准。")
    text = "\n".join(out) + "\n\n" + "\n".join(body).lstrip("\n")
    if not text.endswith("\n"):
        text += "\n"
    # 脚本链接全部改指本仓库；清单外脚本自动收编（文件名派生）并告警
    for url in sorted(set(SCRIPT_URL_RE.findall(text))):
        if url.startswith(self_base):
            continue
        if url not in script_map:
            base = urllib.parse.urlparse(url).path.rsplit("/", 1)[-1]
            if base in GENERIC_NAMES:
                stem = Path(item["target"]).stem.lower()
                base = f"{stem}-{base}"
            script_map[url] = base
            warnings.append(f"清单外脚本已自动收编 {url} -> {base}，请补进 manifest scripts")
        text = text.replace(url, raw_url(self_base, f"loon-plugins/scripts/{script_map[url]}"))
    leftover = [u for u in SCRIPT_URL_RE.findall(text) if not u.startswith(self_base)]
    if leftover:
        raise RuntimeError(f"{item['target']} 仍有外链脚本: {leftover}")
    return text


def transform_rule(text: str, item: dict, manifest: dict) -> str:
    lines = text.replace("\r\n", "\n").split("\n")
    head = [l for l in lines if l.startswith("# NAME:") or l.startswith("# AUTHOR:")
            or l.startswith("# REPO:")]
    rest = [l for l in lines if l not in head]
    note = [f"# 自用精选（mingforge）：源自 {manifest['upstream_repo']} {item['source']}",
            f"# 用途：{item['purpose']}；{item['overlap']}；建议策略：{item['policy']}"]
    text = "\n".join(head + note + rest).strip("\n") + "\n"
    return text


def rule_count(path: Path) -> int:
    if not path.exists():
        return 0
    return sum(1 for l in path.read_text(encoding="utf-8").splitlines()
               if l.strip() and not l.strip().startswith("#"))


def plugin_author(path: Path) -> str:
    if path.exists():
        m = re.search(r"^#!author=(.+)$", path.read_text(encoding="utf-8"), re.M)
        if m:
            return m.group(1).strip()
    return "-"


def render_readme_section(root: Path, manifest: dict) -> str:
    self_base = manifest["self_raw_base"]
    out = ["## mingforge 精选（自用）", "",
           "从 [mingforge/ios-rules](https://github.com/mingforge/ios-rules)（OriginGlean `upstream/mingforge` 同源）"
           "精选，只补现有已装插件/远程规则的缺口，不与 kelee 等已装插件重复；名称带【自用】、"
           "desc 标【自用精选·mingforge】，原作者署名与 homepage 保留上游头部，插件引用脚本全部收进"
           "`scripts/` 并改指本仓库。清单见 [mingforge-manifest.json](mingforge-manifest.json)，"
           "定期同步脚本 `.github/scripts/sync_mingforge.py`（workflow 模板见 "
           "[sync-mingforge.workflow.yml](sync-mingforge.workflow.yml)，需手动放进 `.github/workflows/`）。"
           "以下均未真机验证，装后请逐个冷启动对应 App 确认。", "",
           "### 精选插件", "",
           "| 插件 | 用途 | 安装链接 | 来源 |", "|---|---|---|---|"]
    for p in manifest["plugins"]:
        author = plugin_author(root / p["target"])
        out.append(f"| {p['name']} | {p['purpose']} | {raw_url(self_base, p['target'])} "
                   f"| mingforge `{p['source']}`（原作者 {author}） |")
    out += ["", "### 精选分流规则（rules/）", "",
            "与现有远程规则多有重叠，下表逐项注明替代/可选关系，**不要假装全装、不要叠加同类**：", "",
            "| 规则 | 条数 | 用途 | 与现有重叠 | 建议策略 | 链接 | 来源 |",
            "|---|---:|---|---|---|---|---|"]
    for r in manifest["rules"]:
        out.append(f"| {r['name']} | {rule_count(root / r['target'])} | {r['purpose']} "
                   f"| {r['overlap']} | {r['policy']} | {raw_url(self_base, r['target'])} "
                   f"| mingforge `{r['source']}` |")
    out += ["", "注意：广告联盟插件、AdvertisingLite 与现有去广告远程规则三者勿全开；"
            "BlockHttpDNS 规则与已装 HTTPDNS 拦截器插件二选一；GlobalAI 与自有 AI 规则二选一；"
            "Tailscale 务必走 DIRECT。", ""]
    return "\n".join(out)


def update_readme(root: Path, manifest: dict) -> str:
    readme = root / "loon-plugins" / "README.md"
    text = readme.read_text(encoding="utf-8") if readme.exists() else "# Loon 去广告插件\n"
    section = ("<!-- mingforge:start -->\n" + render_readme_section(root, manifest)
               + "<!-- mingforge:end -->\n")
    if "<!-- mingforge:start -->" in text:
        text = re.sub(r"<!-- mingforge:start -->.*?<!-- mingforge:end -->\n?",
                      section, text, flags=re.S)
    else:
        text = text.rstrip("\n") + "\n\n" + section
    return text


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]),
                    help="仓库根目录（默认按脚本位置推导）")
    ap.add_argument("--check", action="store_true", help="只比对不写文件")
    ap.add_argument("--update-readme", action="store_true", help="同步后重生成 README 精选表")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    manifest = json.loads((root / "loon-plugins" / "mingforge-manifest.json")
                          .read_text(encoding="utf-8"))
    script_map = dict(manifest["scripts"])
    warnings: list = []
    planned: dict = {}
    for item in manifest["plugins"]:
        src = fetch(raw_url(manifest["upstream_raw_base"], item["source"]))
        planned[item["target"]] = transform_plugin(src, item, manifest, script_map, warnings)
    for item in manifest["rules"]:
        src = fetch(raw_url(manifest["upstream_raw_base"], item["source"]))
        planned[item["target"]] = transform_rule(src, item, manifest)
    for url, name in sorted(script_map.items(), key=lambda kv: kv[1]):
        planned[f"loon-plugins/scripts/{name}"] = fetch(url)
    changed = []
    for rel, content in sorted(planned.items()):
        path = root / rel
        old = path.read_text(encoding="utf-8") if path.exists() else None
        if old != content:
            changed.append(rel)
            if not args.check:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")
    if args.update_readme and not args.check:
        new_readme = update_readme(root, manifest)
        readme = root / "loon-plugins" / "README.md"
        if not readme.exists() or readme.read_text(encoding="utf-8") != new_readme:
            readme.write_text(new_readme, encoding="utf-8")
            changed.append("loon-plugins/README.md")
    for w in warnings:
        print("WARN:", w)
    print(f"清单文件 {len(planned)} 个（插件 {len(manifest['plugins'])}、"
          f"规则 {len(manifest['rules'])}、脚本 {len(script_map)}），"
          f"{'待更新' if args.check else '已更新'} {len(changed)} 个")
    for rel in changed:
        print(" ", rel)
    return 1 if (args.check and changed) else 0


if __name__ == "__main__":
    sys.exit(main())
