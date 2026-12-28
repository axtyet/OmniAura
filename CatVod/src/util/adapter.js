// 把 quickjs 风格猫源 (__jsEvalReturn / export default) 适配成 CatPawOpen fastify 路由
import { installCatEnv } from './catenv.js';

installCatEnv();

function parseResult(r) {
    if (r === null || r === undefined) return {};
    if (typeof r === 'string') {
        const t = r.trim();
        if (!t) return {};
        try {
            return JSON.parse(t);
        } catch (e) {
            return { list: [] };
        }
    }
    return r;
}

export function makeSpider(meta, ruleModule) {
    let spider = null;
    let initPromise = null;

    function resolve() {
        if (spider) return spider;
        if (ruleModule.__jsEvalReturn) {
            spider = ruleModule.__jsEvalReturn();
        } else if (ruleModule.default) {
            spider = typeof ruleModule.default === 'function' ? ruleModule.default() : ruleModule.default;
        } else {
            spider = ruleModule;
        }
        for (const k of ['init', 'home', 'homeVod', 'category', 'detail', 'detailContent', 'play', 'search', 'action', 'proxy']) {
            if (typeof spider[k] === 'function') spider[k] = spider[k].bind(spider);
        }
        return spider;
    }

    async function ensureInit() {
        const s = resolve();
        if (!initPromise) {
            initPromise = (async () => {
                if (typeof s.init === 'function') {
                    await s.init({
                        stype: meta.type,
                        skey: 'nodejs_' + meta.key,
                        sourceKey: 'nodejs_' + meta.key,
                        ext: meta.ext || '',
                    });
                }
            })();
            initPromise.catch(() => {
                initPromise = null;
            });
        }
        await initPromise;
        return s;
    }

    const call = (fn) => async (inReq, outResp) => {
        try {
            const s = await ensureInit();
            return parseResult(await fn(s, inReq.body || {}));
        } catch (e) {
            console.error(`[${meta.name}]`, e);
            outResp.code(500);
            return { err: e.message, list: [] };
        }
    };

    return {
        meta: {
            key: meta.key,
            name: meta.name,
            type: meta.type,
            searchable: meta.searchable,
            filterable: meta.filterable,
            quickSearch: meta.quickSearch,
        },
        api: async (fastify) => {
            fastify.post('/init', call(async () => ({})));
            fastify.post(
                '/home',
                call(async (s, body) => {
                    const home = parseResult(await s.home(body.filter === false ? 0 : 1));
                    if ((!home.list || home.list.length === 0) && typeof s.homeVod === 'function') {
                        try {
                            const hv = parseResult(await s.homeVod());
                            home.list = Array.isArray(hv) ? hv : hv.list || [];
                        } catch (e) {}
                    }
                    return home;
                })
            );
            fastify.post(
                '/category',
                call(async (s, body) => s.category(body.id, body.page || 1, body.filter === false ? 0 : 1, body.filters || {}))
            );
            fastify.post(
                '/detail',
                call(async (s, body) => {
                    if (typeof s.detailContent === 'function' && typeof s.detail !== 'function')
                        return s.detailContent(Array.isArray(body.id) ? body.id : [body.id]);
                    const id = Array.isArray(body.id) ? body.id[0] : body.id;
                    return s.detail(id);
                })
            );
            fastify.post('/play', call(async (s, body) => s.play(body.flag, body.id, body.flags || [])));
            fastify.post('/search', call(async (s, body) => s.search(body.wd, body.quick ? 1 : 0, body.page || 1)));
            fastify.post(
                '/action',
                call(async (s, body) => (typeof s.action === 'function' ? s.action(body.action, body.value) : {}))
            );
            fastify.get('/test', async (inReq, outResp) => {
                try {
                    const prefix = inReq.server.prefix;
                    const out = {};
                    let resp = await inReq.server.inject().post(`${prefix}/init`);
                    out.init = resp.json();
                    resp = await inReq.server.inject().post(`${prefix}/home`).payload({});
                    out.home = resp.json();
                    return out;
                } catch (e) {
                    outResp.code(500);
                    return { err: e.message };
                }
            });
        },
    };
}
