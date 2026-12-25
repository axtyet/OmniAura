ORIGINAL = 'import os\nimport json\n\ndef generate_json():\n    image_folder = \'icons\'\n    json_data = {\n        "name": "图标收集",\n        "description": "自用icon图标,144×144",\n        "icons": []\n    }\n    for root, dirs, files in os.walk(image_folder):\n        for file in files:\n            if file.lower().endswith((".png", ".jpg", ".jpeg")):\n                filename = os.path.splitext(file)[0]\n                image_path = os.path.join(root, file).replace(\'\\\\\', \'/\')\n                repo = os.environ.get(\'GITHUB_REPOSITORY\', \'axtyet/OmniAura\')\n                raw_url = f"https://raw.githubusercontent.com/{repo}/main/{image_path}"\n                json_data["icons"].append({"name": filename, "url": raw_url})\n    json_data["icons"].sort(key=lambda item: item[\'name\'].lower())\n    output_path = os.path.join(os.getcwd(), \'icons.json\')\n    with open(output_path, \'w\', encoding=\'utf-8\') as json_file:\n        json.dump(json_data, json_file, ensure_ascii=False, indent=2)\n        json_file.write(\'\\n\')\n    if os.environ.get(\'GITHUB_STATE\'):\n        with open(os.environ[\'GITHUB_STATE\'], \'a\') as state_file:\n            state_file.write(f"ICONS_JSON_PATH={output_path}\\n")\n\nif __name__ == "__main__":\n    generate_json()\n'
import os, shutil
os.makedirs("loon-plugins/plugins", exist_ok=True)
if os.path.isdir("loon-plugins/installed"):
    for fn in os.listdir("loon-plugins/installed"):
        shutil.move("loon-plugins/installed/"+fn, "loon-plugins/plugins/"+fn)
    os.rmdir("loon-plugins/installed")
if os.path.exists("loon-plugins/Youku.plugin"):
    shutil.move("loon-plugins/Youku.plugin", "loon-plugins/plugins/Youku.plugin")
# update README links
p="loon-plugins/README.md"
t=open(p).read()
t=t.replace("loon-plugins/installed/","loon-plugins/plugins/")
t=t.replace("installed/","plugins/")
t=t.replace("OmniAura/main/loon-plugins/Youku.plugin","OmniAura/main/loon-plugins/plugins/Youku.plugin")
open(p,"w").write(t)
if os.path.exists("icons/cleanup-trigger.txt"): os.remove("icons/cleanup-trigger.txt")
open(".github/scripts/generate_image_json.py","w").write(ORIGINAL)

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
