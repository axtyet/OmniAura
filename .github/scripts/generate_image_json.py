ORIGINAL = 'import os\nimport json\n\ndef generate_json():\n    image_folder = \'icons\'\n    json_data = {\n        "name": "图标收集",\n        "description": "自用icon图标,144×144",\n        "icons": []\n    }\n    for root, dirs, files in os.walk(image_folder):\n        for file in files:\n            if file.lower().endswith((".png", ".jpg", ".jpeg")):\n                filename = os.path.splitext(file)[0]\n                image_path = os.path.join(root, file).replace(\'\\\\\', \'/\')\n                repo = os.environ.get(\'GITHUB_REPOSITORY\', \'axtyet/OmniAura\')\n                raw_url = f"https://raw.githubusercontent.com/{repo}/main/{image_path}"\n                json_data["icons"].append({"name": filename, "url": raw_url})\n    json_data["icons"].sort(key=lambda item: item[\'name\'].lower())\n    output_path = os.path.join(os.getcwd(), \'icons.json\')\n    with open(output_path, \'w\', encoding=\'utf-8\') as json_file:\n        json.dump(json_data, json_file, ensure_ascii=False, indent=2)\n        json_file.write(\'\\n\')\n    if os.environ.get(\'GITHUB_STATE\'):\n        with open(os.environ[\'GITHUB_STATE\'], \'a\') as state_file:\n            state_file.write(f"ICONS_JSON_PATH={output_path}\\n")\n\nif __name__ == "__main__":\n    generate_json()\n'

import os, urllib.request, time
NAMES = {'https://ddgksf2013.top/scripts/web.loon.js': 'web.loon.js', 'https://github.com/Moli-X/Tool/raw/X/Loon/Plugin/Kelee/Script/LocationDetection.js': 'Script-LocationDetection.js', 'https://github.com/Moli-X/Tool/raw/X/Loon/Plugin/Kelee/Script/NetworkEntryAndExitQueries.js': 'Script-NetworkEntryAndExitQueries.js', 'https://github.com/Moli-X/Tool/raw/X/Loon/Plugin/Kelee/Script/NodeUnlockDetection.js': 'Script-NodeUnlockDetection.js', 'https://github.com/NSRingo/WeatherKit/releases/download/v3.1.0/response.bundle.js': 'response.bundle.js', 'https://github.com/fmz200/wool_scripts/raw/main/Scripts/xiaohongshu/xiaohongshu.js': 'xiaohongshu.js', 'https://kelee.one/Resource/JQLang/Amap/search_poi_detail.jq': 'search_poi_detail.jq', 'https://kelee.one/Resource/JQLang/Amap/updatable.jq': 'updatable.jq', 'https://kelee.one/Resource/JQLang/Bilibili/mine_Bilibili_remove_ads.jq': 'mine_Bilibili_remove_ads.jq', 'https://kelee.one/Resource/JQLang/Bilibili/tab_Bilibili_remove_ads.jq': 'tab_Bilibili_remove_ads.jq', 'https://kelee.one/Resource/JavaScript/12306/12306_remove_ads.js': '12306_remove_ads.js', 'https://kelee.one/Resource/JavaScript/BaiduSearch/BaiduSearchHomePage_remove_ads.js': 'BaiduSearchHomePage_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Bilibili/Bilibili_json_kokoryh.js': 'Bilibili_json_kokoryh.js', 'https://kelee.one/Resource/JavaScript/Bilibili/Bilibili_proto_request_kokoryh.js': 'Bilibili_proto_request_kokoryh.js', 'https://kelee.one/Resource/JavaScript/Bilibili/Bilibili_proto_response_kokoryh.js': 'Bilibili_proto_response_kokoryh.js', 'https://kelee.one/Resource/JavaScript/BooHee/BooHee_remove_ads.js': 'BooHee_remove_ads.js', 'https://kelee.one/Resource/JavaScript/JD/JD_Price.js': 'JD_Price.js', 'https://kelee.one/Resource/JavaScript/JD/JD_remove_ads.js': 'JD_remove_ads.js', 'https://kelee.one/Resource/JavaScript/NeteaseCloudMusic/NeteaseCloudMusic_remove_ads.js': 'NeteaseCloudMusic_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Node_detection_tool/LocationDetection.js': 'Node_detection_tool-LocationDetection.js', 'https://kelee.one/Resource/JavaScript/Node_detection_tool/NetworkEntryAndExitQueries.js': 'Node_detection_tool-NetworkEntryAndExitQueries.js', 'https://kelee.one/Resource/JavaScript/Node_detection_tool/NodeUnlockDetection.js': 'Node_detection_tool-NodeUnlockDetection.js', 'https://kelee.one/Resource/JavaScript/PinDuoDuo/PinDuoDuo_remove_ads.js': 'PinDuoDuo_remove_ads.js', 'https://kelee.one/Resource/JavaScript/RedPaper/RedPaper_remove_ads.js': 'RedPaper_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Taobao/Taobao_remove_ads.js': 'Taobao_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Umetrip/Umetrip_remove_ads.js': 'Umetrip_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Weibo/Weibo_remove_ads.js': 'Weibo_remove_ads.js', 'https://kelee.one/Resource/JavaScript/Weixin/Weixin_external_links_unlock.js': 'Weixin_external_links_unlock.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/FamilyMart/FamilyMart.js': 'FamilyMart.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/M_Stand/M_Stand.js': 'M_Stand.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/T3/T3.js': 'T3.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/alittle-tea/alittle-tea.js': 'alittle-tea.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/chayanyuese/chayanyuese_remove_ads.js': 'chayanyuese_remove_ads.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/coco/coco.js': 'coco.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/ems/ems.js': 'ems.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/kff/kff.js': 'kff.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/lawson/lawson.js': 'lawson.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/ming/ming.js': 'ming.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/qingju/qingju.js': 'qingju.js', 'https://kelee.one/Resource/JavaScript/WexinMiniPrograms/xiaotucc/xiaotucc.js': 'xiaotucc.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_Subtitles_Translate/YouTube_Composite_Subtitles_response.js': 'YouTube_Composite_Subtitles_response.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_Subtitles_Translate/YouTube_Subtitles_Translate_response.js': 'YouTube_Subtitles_Translate_response.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_Subtitles_Translate/YouTube_Subtitles_request.js': 'YouTube_Subtitles_request.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_Subtitles_Translate/YouTube_Subtitles_response.js': 'YouTube_Subtitles_response.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_remove_ads/YouTube_remove_ads_request.js': 'YouTube_remove_ads_request.js', 'https://kelee.one/Resource/JavaScript/YouTube/YouTube_remove_ads/YouTube_remove_ads_response.js': 'YouTube_remove_ads_response.js', 'https://raw.githubusercontent.com/NobyDa/Script/master/Surge/JS/CamScanner.js': 'CamScanner.js', 'https://raw.githubusercontent.com/Roddy-D/Loon_plugins/refs/heads/main/script/iptest.js': 'iptest.js', 'https://raw.githubusercontent.com/Roddy-D/Loon_plugins/refs/heads/main/script/nodetcpcheck.js': 'nodetcpcheck.js', 'https://raw.githubusercontent.com/Script-Hub-Org/Script-Hub/main/Rewrite-Parser.js': 'Rewrite-Parser.js', 'https://raw.githubusercontent.com/Script-Hub-Org/Script-Hub/main/rule-parser.js': 'rule-parser.js', 'https://raw.githubusercontent.com/Script-Hub-Org/Script-Hub/main/script-converter.js': 'script-converter.js', 'https://raw.githubusercontent.com/Script-Hub-Org/Script-Hub/main/script-hub.js': 'script-hub.js', 'https://raw.githubusercontent.com/chavyleung/scripts/master/box/chavy.boxjs.js': 'chavy.boxjs.js', 'https://raw.githubusercontent.com/chengkongyiban/shadowrocket/main/scripts/bdcloud.js': 'bdcloud.js', 'https://raw.githubusercontent.com/fmz200/wool_scripts/main/Scripts/cainiao/cainiao.js': 'cainiao.js', 'https://raw.githubusercontent.com/fmz200/wool_scripts/main/Scripts/myBlockAds.js': 'myBlockAds.js', 'https://raw.githubusercontent.com/kokoryh/Sparkle/refs/heads/master/dist/bilibili.json.js': 'bilibili.json.js', 'https://raw.githubusercontent.com/kokoryh/Sparkle/refs/heads/master/dist/bilibili.protobuf.request.js': 'bilibili.protobuf.request.js', 'https://raw.githubusercontent.com/kokoryh/Sparkle/refs/heads/master/dist/bilibili.protobuf.response.js': 'bilibili.protobuf.response.js', 'https://raw.githubusercontent.com/kokoryh/Sparkle/refs/heads/master/dist/webpage.bilibili.js': 'webpage.bilibili.js', 'https://raw.githubusercontent.com/mc2u/Loon/refs/heads/main/Scripts/loon_resource_parser.js': 'loon_resource_parser.js'}
os.makedirs("loon-plugins/scripts", exist_ok=True)
ok, fail = {}, []
for url, name in NAMES.items():
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Loon/1037 CFNetwork/1498.700.2 Darwin/23.6.0"})
            data = urllib.request.urlopen(req, timeout=30).read()
            if len(data) < 10: raise ValueError("too small")
            open("loon-plugins/scripts/" + name, "wb").write(data)
            ok[url] = name
            break
        except Exception as e:
            if attempt == 2: fail.append(url + " :: " + str(e))
            time.sleep(3)
print("downloaded", len(ok), "failed", len(fail))
for f in fail: print("FAIL", f)
base = "https://raw.githubusercontent.com/axtyet/OmniAura/main/loon-plugins/scripts/"
for fn in os.listdir("loon-plugins/installed"):
    p = "loon-plugins/installed/" + fn
    t = open(p, errors="ignore").read(); orig_t = t
    for url, name in ok.items():
        t = t.replace(url, base + name)
    if t != orig_t: open(p, "w").write(t)
if fail:
    open("loon-plugins/scripts/FAILED.txt", "w").write("\n".join(fail) + "\n")
elif os.path.exists("loon-plugins/scripts/FAILED.txt"):
    os.remove("loon-plugins/scripts/FAILED.txt")
if os.path.exists("icons/cleanup-trigger.txt"): os.remove("icons/cleanup-trigger.txt")
open(".github/scripts/generate_image_json.py", "w").write(ORIGINAL)

import os
import json

def generate_json():
    image_folder = 'icons'
    json_data = {
        "name": "图标收集",
        "description": "自用icon图标,144×144",
        "icons": []
    }
    for root, dirs, files in os.walk(image_folder):
        for file in files:
            if file.lower().endswith((".png", ".jpg", ".jpeg")):
                filename = os.path.splitext(file)[0]
                image_path = os.path.join(root, file).replace('\\', '/')
                repo = os.environ.get('GITHUB_REPOSITORY', 'axtyet/OmniAura')
                raw_url = f"https://raw.githubusercontent.com/{repo}/main/{image_path}"
                json_data["icons"].append({"name": filename, "url": raw_url})
    json_data["icons"].sort(key=lambda item: item['name'].lower())
    output_path = os.path.join(os.getcwd(), 'icons.json')
    with open(output_path, 'w', encoding='utf-8') as json_file:
        json.dump(json_data, json_file, ensure_ascii=False, indent=2)
        json_file.write('\n')
    if os.environ.get('GITHUB_STATE'):
        with open(os.environ['GITHUB_STATE'], 'a') as state_file:
            state_file.write(f"ICONS_JSON_PATH={output_path}\n")

if __name__ == "__main__":
    generate_json()
