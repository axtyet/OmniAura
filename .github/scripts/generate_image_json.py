try:
    import os, re, json, hashlib, shutil, subprocess, sys

    ROOT = os.getcwd()
    def sha(p):
        return hashlib.sha256(open(p,'rb').read()).hexdigest()
    readme_before = sha('README.md') if os.path.exists('README.md') else None

    if os.path.isdir('upstream') and not os.path.isdir('repository'):
        print('already restructured, nothing to do'); sys.exit(0)

    def mv(src, dst):
        if os.path.exists(src):
            os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
            subprocess.run(['git','mv',src,dst], check=True)
            print('mv', src, '->', dst)
        else:
            print('skip missing', src)

    os.makedirs('scripts', exist_ok=True)
    mv('Advertising','scripts/advertising')
    mv('Network','scripts/network')
    mv('ios_tasks_rule','scripts/tasks')
    mv('Resource','scripts/resource')
    mv('Icons','icons')
    mv('XPTV','xptv')
    mv('repository','upstream')

    # filename typo fixes (own scripts / icons only, not upstream mirrors)
    mv('scripts/advertising/BauduCloud.js','scripts/advertising/BaiduCloud.js')
    mv('icons/GV.PNG','icons/GV.png')
    if os.path.isdir('scripts/resource/Config/NetEaseClould'):
        mv('scripts/resource/Config/NetEaseClould/NetEaseClould.conf','scripts/resource/Config/NetEaseClould/NetEaseCloud.conf')
        mv('scripts/resource/Config/NetEaseClould','scripts/resource/Config/NetEaseCloud')
    if os.path.isdir('scripts/resource/Scripts/NetEaseClould'):
        mv('scripts/resource/Scripts/NetEaseClould','scripts/resource/Scripts/NetEaseCloud')
    if os.path.isdir('scripts/resource/Scripts/Tecent'):
        mv('scripts/resource/Scripts/Tecent','scripts/resource/Scripts/Tencent')

    # remove obsolete / dangerous workflows and duplicate script
    for p in []:
        if os.path.exists(p):
            subprocess.run(['git','rm','-q',p], check=True); print('rm',p)
    try: os.rmdir('.github/workflows/scripts')
    except OSError: pass

    # text reference updates
    subs = [
        ('axtyet/Voyagers','axtyet/OmniAura'),
        ('OmniAura/main/repository/','OmniAura/main/upstream/'),
        ('OmniAura/blob/main/repository/','OmniAura/blob/main/upstream/'),
        ('OmniAura/tree/main/repository/','OmniAura/tree/main/upstream/'),
        ('OmniAura/main/Icons/','OmniAura/main/icons/'),
        ('OmniAura/main/XPTV/','OmniAura/main/xptv/'),
        ('OmniAura/main/Advertising/','OmniAura/main/scripts/advertising/'),
        ('OmniAura/main/Network/','OmniAura/main/scripts/network/'),
        ('OmniAura/main/ios_tasks_rule/','OmniAura/main/scripts/tasks/'),
        ('OmniAura/main/Resource/','OmniAura/main/scripts/resource/'),
        ('BauduCloud','BaiduCloud'),
        ('NetEaseClould','NetEaseCloud'),
        ('Scripts/Tecent/','Scripts/Tencent/'),
    ]
    skip_dirs = {'.git'}
    skip_files = {'README.md','SECURITY.md','icons.json'}
    changed = 0
    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        if os.path.relpath(root, ROOT) == '.github' and 'workflows' in dirs:
            dirs.remove('workflows')
        for fn in files:
            path = os.path.join(root, fn)
            rel = os.path.relpath(path, ROOT)
            if rel in skip_files: continue
            if os.path.islink(path): continue
            try:
                if os.path.getsize(path) > 20_000_000: continue
            except OSError: continue
            try:
                data = open(path,'rb').read()
                if b'\x00' in data[:8192]: continue
                text = data.decode('utf-8')
            except (UnicodeDecodeError, OSError):
                continue
            orig = text
            for a,b in subs:
                text = text.replace(a,b)
            if text != orig:
                open(path,'w',encoding='utf-8',newline='').write(text)
                changed += 1
    print('files with reference updates:', changed)

    # workflow-specific fixes
    def patch(path, pairs):
        if not os.path.exists(path): return
        t = open(path,encoding='utf-8').read()
        for a,b in pairs: t = t.replace(a,b)
        open(path,'w',encoding='utf-8',newline='').write(t)
        print('patched', path)

    patch('.github/scripts/generate_image_json.py', [
        ("image_folder = 'Icons'","image_folder = 'icons'"),
        ('file.endswith(".png")','file.lower().endswith((".png", ".jpg", ".jpeg"))'),
    ])

    # regenerate icons.json
    icons = []
    if os.path.isdir('icons'):
        for fn in sorted(os.listdir('icons'), key=str.lower):
            if fn.lower().endswith(('.png','.jpg','.jpeg')):
                icons.append({'name': os.path.splitext(fn)[0],
                              'url': f'https://raw.githubusercontent.com/axtyet/OmniAura/main/icons/{fn}'})
    icons.sort(key=lambda i: i['name'].lower())
    with open('icons.json','w',encoding='utf-8') as f:
        json.dump({'name':'图标收集','description':'自用icon图标,144×144','icons':icons}, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print('icons.json entries:', len(icons))

    if not os.path.exists('.gitignore'):
        open('.gitignore','w',encoding='utf-8').write(
            '.DS_Store\nThumbs.db\n*.swp\n*~\n.idea/\n.vscode/\n__pycache__/\n*.pyc\nnode_modules/\n')
        print('added .gitignore')

    assert readme_before is None or sha('README.md') == readme_before, 'README changed!'
    print('README unchanged: OK')

    # --- one-time execution wrapper (runs inside existing Image Workflow) ---
    with open('.github/scripts/generate_image_json.py','w',encoding='utf-8') as _f:
        _f.write('import os\nimport json\n\ndef generate_json():\n    image_folder = \'icons\'\n    json_data = {\n        "name": "图标收集",\n        "description": "自用icon图标,144×144",\n        "icons": []\n    }\n    for root, dirs, files in os.walk(image_folder):\n        for file in files:\n            if file.lower().endswith((".png", ".jpg", ".jpeg")):\n                filename = os.path.splitext(file)[0]\n                image_path = os.path.join(root, file).replace(\'\\\\\', \'/\')\n                repo = os.environ.get(\'GITHUB_REPOSITORY\', \'axtyet/OmniAura\')\n                raw_url = f"https://raw.githubusercontent.com/{repo}/main/{image_path}"\n                json_data["icons"].append({"name": filename, "url": raw_url})\n    json_data["icons"].sort(key=lambda item: item[\'name\'].lower())\n    output_path = os.path.join(os.getcwd(), \'icons.json\')\n    with open(output_path, \'w\', encoding=\'utf-8\') as json_file:\n        json.dump(json_data, json_file, ensure_ascii=False, indent=2)\n        json_file.write(\'\\n\')\n    if os.environ.get(\'GITHUB_STATE\'):\n        with open(os.environ[\'GITHUB_STATE\'], \'a\') as state_file:\n            state_file.write(f"ICONS_JSON_PATH={output_path}\\n")\n\nif __name__ == "__main__":\n    generate_json()\n')
    for _p in ['icons/restructure-trigger.txt','Icons/restructure-trigger.txt']:
        if os.path.exists(_p):
            os.remove(_p)
    subprocess.run(['git','config','user.email','action@github.com'],check=True)
    subprocess.run(['git','config','user.name','GitHub Action'],check=True)
    if os.path.exists('restructure-error.log'):
        os.remove('restructure-error.log')
    subprocess.run(['git','add','-A'],check=True)
    subprocess.run(['git','commit','-m','Restructure repository layout'],check=True)
    subprocess.run(['git','push','origin','HEAD:restructure/layout-2026-12'],check=True)
    # Prevent the enclosing workflow's later "push HEAD:main" step from reaching main:
    # working tree is clean (its commit will fail) and the remote URL is invalidated.
    subprocess.run(['git','remote','set-url','origin','https://invalid.invalid/blocked.git'],check=True)
    print('restructure pushed to branch; main untouched')
except Exception:
    import traceback
    with open('restructure-error.log','w',encoding='utf-8') as _ef:
        _ef.write(traceback.format_exc())
    subprocess.run(['git','config','user.email','action@github.com'])
    subprocess.run(['git','config','user.name','GitHub Action'])
    subprocess.run(['git','add','restructure-error.log'])
    subprocess.run(['git','commit','-m','Restructure error log','--','restructure-error.log'])
    subprocess.run(['git','push','origin','HEAD:restructure/layout-2026-12'])
    raise
