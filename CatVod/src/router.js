import { siteModules } from './sites/index.js';
import { makeNative } from './util/native.js';
import { registerConfigRoutes } from './lib/configpage.js';

const spiders = siteModules.map((m) => makeNative(m.meta, m.impl));
const spiderPrefix = '/spider';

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
        // 配置中心网页: App 点齿轮打开根路由/website, 返回配置页 HTML;
        // 保存走相对路径 JSON API + 表单兜底 (见 lib/configpage.js)
        registerConfigRoutes(fastify, spiders.length);
    });
}
