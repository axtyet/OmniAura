import { siteModules } from './sites/index.js';
import { makeNative } from './util/native.js';
import { PAN_FIELDS, getPanConfig, setPanField, maskValue } from './lib/store.js';

const spiders = siteModules.map((m) => makeNative(m.meta, m.impl));
const spiderPrefix = '/spider';

function configUiHtml(cfg, msg = '') {
    const rows = PAN_FIELDS.map(
        (f) => `<label>${f.label}<span>${f.key} · ${maskValue(cfg[f.key])}</span>
<input type="password" name="${f.key}" placeholder="${f.hint}（留空不修改，填 clear 清除）" autocomplete="off"></label>`
    ).join('');
    return `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>配置中心</title><style>
body{font-family:-apple-system,sans-serif;margin:16px;background:#f6f6f6;color:#222}
h1{font-size:20px}label{display:block;background:#fff;border-radius:10px;padding:12px;margin:10px 0;font-size:15px}
label span{display:block;color:#888;font-size:12px;margin:2px 0 8px}
input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:14px}
button{width:100%;padding:14px;border:0;border-radius:10px;background:#222;color:#fff;font-size:16px;margin:14px 0}
.msg{background:#e6f4ea;padding:10px;border-radius:8px}.tip{color:#666;font-size:13px;line-height:1.6}
</style></head><body><h1>⚙️ 配置中心</h1>
${msg ? `<div class="msg">${msg}</div>` : ''}
<p class="tip">填写各网盘 cookie/token 后保存，玩偶、蜗牛、盘搜、TG搜、123社区、我的网盘、网盘合集等网盘站会自动读取使用。凭据只保存在本机 App 内，不上传。</p>
<form method="POST" action="/config-ui/save">${rows}<button type="submit">保存</button></form>
</body></html>`;
}

export default async function router(fastify) {
    spiders.forEach((spider) => {
        const path = spiderPrefix + '/' + spider.meta.key + '/' + spider.meta.type;
        fastify.register(spider.api, { prefix: path });
        console.log('Register spider: ' + path);
    });
    fastify.register(async (fastify) => {
        fastify.get('/check', async (_request, reply) => {
            reply.send({ run: !fastify.stop });
        });
        fastify.get('/config', async (_request, reply) => {
            const config = {
                video: { sites: [] },
                read: { sites: [] },
                comic: { sites: [] },
                music: { sites: [] },
                pan: { sites: [] },
                color: fastify.config.color || [],
            };
            spiders.forEach((spider) => {
                const meta = Object.assign({}, spider.meta);
                meta.api = spiderPrefix + '/' + meta.key + '/' + meta.type;
                meta.key = 'nodejs_' + meta.key;
                const stype = spider.meta.type;
                if (stype < 10) config.video.sites.push(meta);
                else if (stype < 20) config.read.sites.push(meta);
                else if (stype < 30) config.comic.sites.push(meta);
                else if (stype < 40) config.music.sites.push(meta);
                else if (stype < 50) config.pan.sites.push(meta);
            });
            reply.send(config);
        });
        // 配置网页: App 点配置中心齿轮时打开根路由/website, 必须返回 HTML
        const configPage = async (_request, reply) => {
            const cfg = await getPanConfig();
            reply.type('text/html; charset=utf-8').send(configUiHtml(cfg));
        };
        fastify.get('/', configPage);
        fastify.get('/index.html', configPage);
        fastify.get('/website', configPage);
        fastify.get('/website/', configPage);
        fastify.get('/config-ui', configPage);
        const configSave = async (request, reply) => {
            const body = request.body || {};
            let saved = 0;
            for (const f of PAN_FIELDS) {
                const v = typeof body[f.key] === 'string' ? body[f.key].trim() : '';
                if (!v) continue;
                await setPanField(f.key, v === 'clear' ? '' : v);
                saved++;
            }
            const cfg = await getPanConfig();
            reply.type('text/html; charset=utf-8').send(configUiHtml(cfg, saved ? `已保存 ${saved} 项，返回 App 即可使用。` : '没有修改。'));
        };
        fastify.post('/config-ui/save', configSave);
        fastify.post('/website/save', configSave);
        fastify.post('/save', configSave);
    });
}
