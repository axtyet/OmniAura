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
                repo = os.environ.get('GITHUB_REPOSITORY', 'axtyet/script-silo')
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
