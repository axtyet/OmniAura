// 原生 spider 适配器: impl = {init?,home,category,detail,search,play,action?}
// 返回值均为对象 (CatVod 格式), 这里统一包装成 fastify 路由
export function makeNative(meta, impl) {
    let initPromise = null;
    async function ensureInit() {
        if (!initPromise) {
            initPromise = (async () => {
                if (typeof impl.init === 'function') await impl.init(meta);
            })();
            initPromise.catch(() => {
                initPromise = null;
            });
        }
        await initPromise;
    }
    const call = (fn) => async (inReq, outResp) => {
        try {
            await ensureInit();
            const r = await fn(inReq.body || {}, inReq);
            return r === null || r === undefined ? {} : r;
        } catch (e) {
            console.error(`[${meta.name}]`, e && e.message);
            outResp.code(500);
            return { err: e && e.message, list: [] };
        }
    };
    return {
        meta: {
            key: meta.key,
            name: meta.name,
            type: meta.type,
            searchable: meta.searchable === undefined ? 1 : meta.searchable,
            filterable: meta.filterable === undefined ? 1 : meta.filterable,
            quickSearch: meta.quickSearch === undefined ? 1 : meta.quickSearch,
        },
        api: async (fastify) => {
            fastify.post('/init', call(async () => ({})));
            fastify.post(
                '/home',
                call(async (body) => impl.home(body))
            );
            fastify.post(
                '/category',
                call(async (body) => impl.category(body.id, body.page || 1, body.filters || {}, body))
            );
            fastify.post(
                '/detail',
                call(async (body) => {
                    const id = Array.isArray(body.id) ? body.id[0] : body.id;
                    return impl.detail(id, body);
                })
            );
            fastify.post(
                '/play',
                call(async (body) => impl.play(body.flag, body.id, body))
            );
            fastify.post(
                '/search',
                call(async (body) => impl.search(body.wd, body.page || 1, body))
            );
            fastify.post(
                '/action',
                call(async (body) =>
                    typeof impl.action === 'function' ? impl.action(body.action, body.value, body) : {}
                )
            );
        },
    };
}

export function vod(id, name, pic, remarks, extra = {}) {
    return Object.assign(
        {
            vod_id: String(id),
            vod_name: String(name || '').trim(),
            vod_pic: pic || '',
            vod_remarks: String(remarks || '').trim(),
        },
        extra
    );
}

export function pageResult(list, page = 1, pagecount = 1, limit = 30) {
    return {
        list: list || [],
        page: Number(page) || 1,
        pagecount: Math.max(1, Number(pagecount) || 1),
        limit,
        total: (list || []).length,
    };
}
