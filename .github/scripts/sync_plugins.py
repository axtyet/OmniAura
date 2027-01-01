#!/usr/bin/env python3
"""插件库全量上游同步：按 loon-plugins/upstream-manifest.json 拉取全部插件/规则。

- 插件：正文取上游最新，头部保留本仓库统一注释格式（name/desc/author/
  homepage/icon/tag 等以本仓库现有文件为准，date 取上游新值若有），
  raw-url 指本仓库；引用脚本全部下载到 loon-plugins/scripts/ 并改指本仓库。
- 规则：保留本仓库头部注释，正文取上游最新。
- source_url 为空的条目手动维护，跳过。
- 后续新收录自动纳入：每次运行先扫描 loon-plugins/plugins/ 与
  loon-plugins/rules/，manifest 里没有的文件从其头部来源注释自动发现
  上游链接并写回 manifest，之后即按周同步，无需手动改清单。新收录时
  只需按现有统一注释格式保留来源行，任一即可：
  插件 `# 精选：源自 作者（上游raw链接）`（或 #!raw-url 指上游）；
  规则 `# 来源：作者，上游链接 上游raw链接`。
  头部找不到上游链接的新文件只告警、不自动同步（避免误拉），
  补上来源行后下次运行自动纳入。
- 单条失败不中断整批：保留旧文件并告警，结尾汇总；有失败退出码 2，
  但已成功更新的文件照常写入（workflow 仍提交，日志可见告警）。
用法：python3 .github/scripts/sync_plugins.py [--root 仓库根] [--check]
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
GENERIC_NAMES = {"json.js", "sign.js", "index.js", "main.js", "script.js",
                 "request.js", "response.js", "settings.js"}


def fetch(url: str) -> str:
    last = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 script-silo-sync"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.read().decode("utf-8-sig")
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"下载失败 {url}: {last}")


def raw_url(base: str, path: str) -> str:
    return base.rstrip("/") + "/" + urllib.parse.quote(path)


def split_header(text: str):
    """拆头部注释区与正文：头部为开头连续的 #!/# /空行，直到 [section] 或正文行。"""
    lines = text.replace("\r\n", "\n").lstrip("\ufeff").split("\n")
    i = 0
    while i < len(lines) and (lines[i].startswith("#") or lines[i].strip() == ""):
        i += 1
        if i < len(lines) and lines[i].startswith("["):
            break
    return lines[:i], lines[i:]


def header_fields(lines):
    fields, order = {}, []
    for line in lines:
        m = re.match(r"#!\s*([^=]+?)\s*=\s*(.*)$", line)
        if m:
            k = m.group(1).strip()
            if k not in fields:
                order.append(k)
            fields[k] = m.group(2).strip()
    return fields, order


def transform_plugin(upstream: str, current: str, item: dict, manifest: dict,
                     script_map: dict, existing_scripts: set, warnings: list) -> str:
    self_base = manifest["self_raw_base"]
    cur_head, _ = split_header(current)
    fields, order = header_fields(cur_head)
    up_head, body = split_header(upstream)
    up_fields, _ = header_fields(up_head)
    if up_fields.get("date"):
        fields["date"] = up_fields["date"]
    fields["raw-url"] = raw_url(self_base, item["target"])
    first = next((l for l in cur_head if l.startswith("# ") and "(Loon" in l), None)
    if not first:
        first = f"# {item['name']} (Loon, upstream {item.get('source_label', '')})"
    out = [first]
    for key in order:
        if key in fields:
            out.append(f"#!{key}={fields[key]}")
    label = item.get("source_label", "")
    out.append(f"# 精选：源自 {label}（{item['source_url']}），原作者见 #!author；"
               "本仓库整理版，引用脚本以本仓库链接为准。")
    text = "\n".join(out) + "\n\n" + "\n".join(body).lstrip("\n")
    if not text.endswith("\n"):
        text += "\n"
    for url in sorted(set(SCRIPT_URL_RE.findall(text))):
        if url.startswith(self_base):
            continue
        if url not in script_map:
            base = urllib.parse.urlparse(url).path.rsplit("/", 1)[-1]
            base = urllib.parse.unquote(base)
            if base in GENERIC_NAMES:
                base = f"{Path(item['target']).stem.lower()}-{base}"
            script_map[url] = base
            warnings.append(f"新脚本已自动收编 {url} -> {base}")
        text = text.replace(url, raw_url(self_base, f"loon-plugins/scripts/{script_map[url]}"))
    leftover = [u for u in SCRIPT_URL_RE.findall(text) if not u.startswith(self_base)]
    if leftover:
        raise RuntimeError(f"{item['target']} 仍有外链脚本: {leftover}")
    return text


PLUGIN_SOURCE_RE = re.compile(
    r"^#\s*(?:精选|自用精选|来源)[：:]\s*源自\s*(.+?)[（(](https?://[^）)\s]+)[）)]", re.M)
RULE_SOURCE_RE = re.compile(
    r"^#\s*来源[：:]\s*([^，,\n]+?)(?:[，,]\s*上游链接\s*(https?://\S+))?\s*$", re.M)
UPSTREAM_LINK_RE = re.compile(r"上游链接\s*(https?://\S+)")


def discover_new(root: Path, manifest: dict, warnings: list) -> int:
    """扫描 plugins/ 与 rules/，把 manifest 未登记的新收录自动纳入。

    上游链接从文件头来源注释提取（插件 # 精选：源自 作者（URL），
    规则 # 来源：作者，上游链接 URL；插件亦可 #!raw-url 指上游）。
    找不到上游链接的只告警不登记。返回新纳入条数。
    """
    self_base = manifest.get("self_raw_base", "")
    added = 0
    known = {i["target"] for i in manifest["plugins"] + manifest["rules"]}
    scans = [("plugins", "loon-plugins/plugins", {".lpx", ".plugin"}),
             ("rules", "loon-plugins/rules", {".lsr", ".list", ".conf"})]
    for kind, rel_dir, suffixes in scans:
        directory = root / rel_dir
        if not directory.exists():
            continue
        for path in sorted(directory.iterdir()):
            if not path.is_file() or path.suffix not in suffixes:
                continue
            target = f"{rel_dir}/{path.name}"
            if target in known:
                continue
            head_lines, _ = split_header(path.read_text(encoding="utf-8", errors="replace"))
            head = "\n".join(head_lines)
            fields, _ = header_fields(head_lines)
            label = url = ""
            m = PLUGIN_SOURCE_RE.search(head)
            if m:
                label, url = m.group(1).strip(), m.group(2).strip()
            if not url:
                m = RULE_SOURCE_RE.search(head)
                if m:
                    label, url = m.group(1).strip(), (m.group(2) or "").strip()
            if not url:
                m = UPSTREAM_LINK_RE.search(head)
                if m:
                    url = m.group(1).strip()
            if not url and fields.get("raw-url") and not fields["raw-url"].startswith(self_base):
                url = fields["raw-url"].strip()
            if not url or url.startswith(self_base):
                warnings.append(f"新文件未登记且头部无上游来源，未自动同步 {target}"
                                "（补来源注释行后下次自动纳入）")
                continue
            first_comment = next((l[1:].strip() for l in head_lines
                                  if l.startswith("# ") and "精选" not in l
                                  and "来源" not in l and "用途" not in l), "")
            name = fields.get("name") or re.sub(r"[（(].*$", "", first_comment).strip() \
                or path.stem
            manifest[kind].append({
                "name": name,
                "target": target,
                "author": fields.get("author", label),
                "source_url": url,
                "source_label": label or fields.get("author", ""),
                "auto_discovered": True,
            })
            known.add(target)
            added += 1
            warnings.append(f"新收录已自动纳入同步清单 {target} <- {url}")
    return added


def transform_rule(upstream: str, current: str) -> str:
    cur_head, _ = split_header(current)
    _, body = split_header(upstream)
    head = [l for l in cur_head if l.strip()]
    text = "\n".join(head) + "\n" + "\n".join(body).lstrip("\n")
    if not text.endswith("\n"):
        text += "\n"
    return text


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    ap.add_argument("--check", action="store_true", help="只比对不写文件")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    manifest = json.loads((root / "loon-plugins" / "upstream-manifest.json")
                          .read_text(encoding="utf-8"))
    script_map = dict(manifest.get("scripts", {}))
    scripts_dir = root / "loon-plugins" / "scripts"
    existing_scripts = {p.name for p in scripts_dir.iterdir()} if scripts_dir.exists() else set()
    warnings, failures, planned = [], [], {}
    discovered = discover_new(root, manifest, warnings)

    for item in manifest["plugins"]:
        if not item.get("source_url"):
            continue
        try:
            current = (root / item["target"]).read_text(encoding="utf-8")
            upstream = fetch(item["source_url"])
            planned[item["target"]] = transform_plugin(
                upstream, current, item, manifest, script_map, existing_scripts, warnings)
        except Exception as exc:  # noqa: BLE001
            failures.append(f"插件 {item['target']}: {exc}")
    for item in manifest["rules"]:
        if not item.get("source_url"):
            continue
        try:
            current = (root / item["target"]).read_text(encoding="utf-8")
            upstream = fetch(item["source_url"])
            planned[item["target"]] = transform_rule(upstream, current)
        except Exception as exc:  # noqa: BLE001
            failures.append(f"规则 {item['target']}: {exc}")
    for url, name in sorted(script_map.items(), key=lambda kv: kv[1]):
        try:
            planned[f"loon-plugins/scripts/{name}"] = fetch(url)
        except Exception as exc:  # noqa: BLE001
            if name in existing_scripts:
                warnings.append(f"脚本下载失败保留旧版 {url}: {exc}")
            else:
                failures.append(f"脚本 {url}: {exc}")

    changed = []
    for rel, content in sorted(planned.items()):
        path = root / rel
        old = path.read_text(encoding="utf-8") if path.exists() else None
        if old != content:
            changed.append(rel)
            if not args.check:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")
    # 新纳入插件/规则与新收编脚本回写 manifest，保持清单完整
    if discovered or script_map != manifest.get("scripts", {}):
        manifest["scripts"] = dict(sorted(script_map.items()))
        if not args.check:
            (root / "loon-plugins" / "upstream-manifest.json").write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        changed.append("loon-plugins/upstream-manifest.json")

    auto_p = sum(1 for p in manifest["plugins"] if p.get("source_url"))
    auto_r = sum(1 for r in manifest["rules"] if r.get("source_url"))
    for w in warnings:
        print("WARN:", w)
    for f in failures:
        print("FAIL:", f)
    print(f"插件 {auto_p}/{len(manifest['plugins'])}、规则 {auto_r}/{len(manifest['rules'])} "
          f"自动同步，脚本 {len(script_map)} 个；"
          f"{'待更新' if args.check else '已更新'} {len(changed)} 个文件，失败 {len(failures)} 条")
    for rel in changed:
        print(" ", rel)
    if failures:
        return 2
    return 1 if (args.check and changed) else 0


if __name__ == "__main__":
    sys.exit(main())
