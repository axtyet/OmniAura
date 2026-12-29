// 配置中心网页 (App 内置浏览器打开): 深色主题 + 四标签页
// 保存走同源相对路径 JSON API (fetch -> XHR -> 表单 三重兜底),
// 兼容 App webview 对表单 POST 导航/绝对路径前缀的拦截问题。
import { PAN_FIELDS, getPanConfig, setPanField, storeGet, storeSet } from './store.js';
import { QR_PANS, qrStart, qrPoll, qrCancel } from './qrlogin.js';
import { getPlayDiag, clearPlayDiag } from './diag.js';
import { BUILD_DATE } from '../build-date.js';

export const PAN_CARDS = [
    { pan: 'ali', name: '阿里云盘', desc: 'refresh_token', login: 'https://www.alipan.com/' },
    { pan: 'quark', name: '夸克网盘', desc: '夸克 Cookie', login: 'https://pan.quark.cn/' },
    { pan: 'uc', name: 'UC网盘', desc: 'UC Cookie / Token', login: 'https://drive.uc.cn/' },
    { pan: '115', name: '115网盘', desc: '115 Cookie', login: 'https://115.com/' },
    { pan: 'baidu', name: '百度网盘', desc: '百度 Cookie', login: 'https://pan.baidu.com/' },
    { pan: 'tianyi', name: '天翼云盘', desc: '天翼 Cookie', login: 'https://cloud.189.cn/' },
    { pan: '123', name: '123云盘', desc: '123 Token', login: 'https://www.123pan.com/' },
    { pan: 'pikpak', name: 'PikPak', desc: 'PikPak access_token', login: 'https://mypikpak.com/' },
    { pan: 'xunlei', name: '迅雷云盘', desc: '迅雷 Token', login: 'https://pan.xunlei.com/' },
];

// 站源设置里可真实生效的配置项 (对应 store 键)
export const SETTING_FIELDS = [
    { key: 'alistTvboxServer', label: 'Alist 服务器地址', hint: 'Alist|网盘 使用，如 https://alist.example.com' },
    { key: 'livetovodUrl', label: '点播|直播 订阅地址', hint: 'IPTV m3u 订阅 URL，留空用默认' },
];

const MAX_VALUE = 200000;

function fieldState(cfg) {
    const out = {};
    for (const f of PAN_FIELDS) {
        const v = cfg[f.key] || '';
        out[f.key] = { configured: !!v, length: v ? String(v).length : 0 };
    }
    return out;
}

export async function configState(siteCount) {
    const cfg = await getPanConfig();
    const settings = {};
    for (const s of SETTING_FIELDS) settings[s.key] = (await storeGet(s.key, '')) || '';
    return {
        ok: true,
        buildDate: BUILD_DATE,
        siteCount: siteCount || 0,
        fields: fieldState(cfg),
        settings,
        diag: await getPlayDiag().catch(() => []),
    };
}

async function applySave(body) {
    // body: {key, value} 或 {fields:{key:value}} ; value 为空字符串表示清除该项
    const items = {};
    if (body && typeof body.key === 'string') items[body.key] = body.value;
    if (body && body.fields && typeof body.fields === 'object') Object.assign(items, body.fields);
    let saved = 0;
    for (const [key, raw] of Object.entries(items)) {
        const isPan = PAN_FIELDS.some((f) => f.key === key);
        const isSetting = SETTING_FIELDS.some((f) => f.key === key);
        if (!isPan && !isSetting) continue;
        const v = typeof raw === 'string' ? raw.trim().slice(0, MAX_VALUE) : '';
        if (isPan) await setPanField(key, v);
        else await storeSet(key, v);
        saved++;
    }
    return saved;
}

export function registerConfigRoutes(fastify, siteCount) {
    const page = async (_request, reply) => {
        reply
            .header('Cache-Control', 'no-store')
            .type('text/html; charset=utf-8')
            .send(configPageHtml());
    };
    for (const p of ['/', '/index.html', '/website', '/website/', '/config-ui', '/config-ui/']) {
        fastify.get(p, page);
    }

    const json = (reply, obj) =>
        reply.header('Cache-Control', 'no-store').type('application/json; charset=utf-8').send(obj);

    const state = async (_request, reply) => json(reply, await configState(siteCount));
    const save = async (request, reply) => {
        try {
            const saved = await applySave(request.body || {});
            const st = await configState(siteCount);
            // 回读校验: 保存的项在回读状态里必须一致才算成功
            return json(reply, { ...st, saved });
        } catch (e) {
            return json(reply, { ok: false, error: String((e && e.message) || e) });
        }
    };
    const clearAll = async (_request, reply) => {
        for (const f of PAN_FIELDS) await setPanField(f.key, '');
        return json(reply, await configState(siteCount));
    };
    const exportCfg = async (_request, reply) => {
        const cfg = await getPanConfig();
        const settings = {};
        for (const s of SETTING_FIELDS) settings[s.key] = (await storeGet(s.key, '')) || '';
        return json(reply, {
            ok: true,
            backup: { app: 'catvod-config', version: 1, buildDate: BUILD_DATE, panConfig: cfg, settings },
        });
    };
    const importCfg = async (request, reply) => {
        try {
            const b = (request.body && (request.body.backup || request.body)) || {};
            let saved = 0;
            if (b.panConfig && typeof b.panConfig === 'object') {
                saved += await applySave({ fields: b.panConfig });
            }
            if (b.settings && typeof b.settings === 'object') {
                saved += await applySave({ fields: b.settings });
            }
            const st = await configState(siteCount);
            return json(reply, { ...st, saved });
        } catch (e) {
            return json(reply, { ok: false, error: String((e && e.message) || e) });
        }
    };
    // 旧表单兜底 (application/x-www-form-urlencoded): 保存后返回页面并提示
    const saveForm = async (request, reply) => {
        const body = request.body || {};
        const fields = {};
        for (const f of PAN_FIELDS) {
            const v = typeof body[f.key] === 'string' ? body[f.key].trim() : '';
            if (v) fields[f.key] = v === 'clear' ? '' : v;
        }
        let msg = '没有修改。';
        try {
            const saved = await applySave({ fields });
            if (saved) msg = `已保存 ${saved} 项，返回 App 即可使用。`;
        } catch (e) {
            msg = '保存失败: ' + String((e && e.message) || e);
        }
        reply
            .header('Cache-Control', 'no-store')
            .type('text/html; charset=utf-8')
            .send(configPageHtml(msg));
    };

    const clearDiag = async (_request, reply) => {
        await clearPlayDiag();
        return json(reply, await configState(siteCount));
    };
    const qrStartRoute = async (request, reply) => {
        try {
            return json(reply, await qrStart(String((request.body || {}).pan || '')));
        } catch (e) {
            return json(reply, { ok: false, error: String((e && e.message) || e) });
        }
    };
    const qrPollRoute = async (request, reply) => {
        const r = await qrPoll(String((request.body || {}).sessionId || ''));
        if (r.status === 'success') {
            const st = await configState(siteCount);
            return json(reply, { ...st, status: 'success', saved: r.saved });
        }
        return json(reply, r);
    };
    const qrCancelRoute = async (request, reply) =>
        json(reply, qrCancel(String((request.body || {}).sessionId || '')));

    // API 在多个前缀下注册, 配合页面相对路径候选, 兼容 App 代理前缀
    for (const prefix of ['', '/website', '/config-ui']) {
        fastify.get(prefix + '/config-api/state', state);
        fastify.post(prefix + '/config-api/save', save);
        fastify.post(prefix + '/config-api/clear-all', clearAll);
        fastify.post(prefix + '/config-api/clear-diag', clearDiag);
        fastify.post(prefix + '/config-api/export', exportCfg);
        fastify.post(prefix + '/config-api/import', importCfg);
        fastify.post(prefix + '/config-api/qr-start', qrStartRoute);
        fastify.post(prefix + '/config-api/qr-poll', qrPollRoute);
        fastify.post(prefix + '/config-api/qr-cancel', qrCancelRoute);
        fastify.post(prefix + '/config-api/save-form', saveForm);
    }
    // 兼容旧保存地址
    fastify.post('/config-ui/save', saveForm);
    fastify.post('/website/save', saveForm);
    fastify.post('/save', saveForm);
}

export function configPageHtml(msg = '') {
    const cards = PAN_CARDS.map((c) => {
        const fields = PAN_FIELDS.filter((f) => f.pan === c.pan);
        return { ...c, qr: QR_PANS.includes(c.pan), fields: fields.map((f) => ({ key: f.key, label: f.label, hint: f.hint })) };
    });
    const data = JSON.stringify({ cards, settings: SETTING_FIELDS, msg }).replace(/</g, '\\u003c');
    return `<!DOCTYPE html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>配置中心</title><style>
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#0b1220;color:#e8edf5}
.wrap{max-width:640px;margin:0 auto;padding:12px 14px 40px}
.tabs{display:flex;gap:8px;margin:6px 0 14px}
.tab{flex:1;padding:12px 2px;text-align:center;border-radius:12px;background:#141e33;color:#9fb0c9;font-size:16px;font-weight:600;border:1px solid #22314f}
.tab.on{background:#c9971c;color:#14100a;border-color:#c9971c}
.panel{display:none}.panel.on{display:block}
.head{background:#101a2e;border:1px solid #1e2c47;border-radius:16px;padding:16px;margin-bottom:12px}
.head h2{margin:0 0 6px;font-size:22px}.head p{margin:0;color:#93a5c0;font-size:14px}
.btn{display:inline-block;padding:11px 22px;border:0;border-radius:12px;font-size:16px;font-weight:700;background:#1b2947;color:#e8edf5;margin-top:12px}
.btn.gold{background:#e0a81e;color:#1a1405}.btn.red{background:#b3272d;color:#fff}
.btn.blue{background:#1d6fa5;color:#fff}.btn.green{background:#1d9e6c;color:#fff}
.card{background:#0f1830;border:1px solid #6b5518;border-radius:16px;padding:16px;margin:12px 0;position:relative}
.card h3{margin:0 90px 6px 0;font-size:19px}.card p{margin:0;color:#93a5c0;font-size:14px}
.badge{position:absolute;top:14px;right:14px;padding:4px 12px;border-radius:999px;font-size:13px;border:1px solid #8a6d1f;color:#d9b45b}
.badge.ok{border-color:#1d9e6c;color:#3ddc97}
.mask{position:fixed;inset:0;background:rgba(4,8,16,.72);display:none;align-items:flex-end;z-index:9}
.mask.on{display:flex}
.sheet{background:#2a2113;border:1px solid #6b5518;border-radius:20px 20px 0 0;width:100%;max-width:640px;margin:0 auto;padding:18px 16px 26px;max-height:92vh;overflow:auto}
.sheet h3{margin:0 40px 12px 0;font-size:21px}
.x{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;border:0;background:#16233f;color:#fff;font-size:18px}
.sheetwrap{position:relative}
.status{background:#101c33;border-radius:12px;padding:13px 14px;font-size:15px;line-height:1.7;margin-bottom:14px}
label{display:block;font-size:14px;color:#c8d3e6;margin:12px 0 6px}
textarea,input[type=text]{width:100%;background:#0d1730;border:1px solid #2a3c5f;border-radius:12px;color:#e8edf5;padding:12px;font-size:14px}
textarea{min-height:110px;resize:vertical}
.row{display:flex;gap:10px;flex-wrap:wrap}.row .btn{margin-top:14px}
.tip{color:#93a5c0;font-size:13px;line-height:1.7;margin-top:12px}
.toast{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);background:#e0a81e;color:#1a1405;
padding:11px 22px;border-radius:999px;font-weight:700;display:none;z-index:20;max-width:92vw;text-align:center}
.toast.on{display:block}
a.btn{text-decoration:none}
.qrbox{text-align:center;background:#101c33;border-radius:12px;padding:16px 12px;margin:14px 0}
.qrbox img{width:220px;height:220px;max-width:80vw;background:#fff;border-radius:10px;padding:6px}
.qrstat{margin-top:10px;font-size:15px;color:#c8d3e6;line-height:1.6}
</style></head><body><div class="wrap">
<div class="tabs">
<div class="tab on" data-p="pan">网盘登录</div><div class="tab" data-p="site">站源设置</div>
<div class="tab" data-p="general">综合设置</div><div class="tab" data-p="backup">备份数据</div>
</div>

<section class="panel on" id="p-pan">
<div class="head"><h2>网盘登录</h2><p>Cookie、TV Token 和登录状态。凭据只保存在本机 App 内，不上传。</p>
<button class="btn" id="refresh">刷新状态</button></div>
<div id="cards"></div>
<p class="tip">点卡片填写 Cookie/Token。也可以在配置|中心站的搜索框输入「字段名=值」保存，如 quark_cookie=xxxx。</p>
</section>

<section class="panel" id="p-site">
<div class="head"><h2>站源设置</h2><p>站点开关在 App 的站点管理页操作；这里是站源自身的配置项。</p></div>
<div id="settings"></div>
</section>

<section class="panel" id="p-general">
<div class="head"><h2>综合设置</h2><p id="generalInfo">加载中…</p></div>
<div class="card"><h3>最近播放诊断</h3><p>网盘播放失败时这里记录路线与接口状态（不含 Cookie/直链），截图发给维护者即可定位。</p>
<div id="diagList" class="tip">暂无记录。播放一次网盘线路后回来刷新。</div>
<button class="btn" id="refreshDiag">刷新诊断</button>
<button class="btn red" id="clearDiag">清空诊断</button></div>
<div class="card"><h3>清除全部网盘凭据</h3><p>删除本机保存的全部 Cookie/Token，不可恢复。</p>
<button class="btn red" id="clearAll">清除全部</button></div>
<p class="tip">配置保存在 App 本地数据库，清除 App 缓存可能会一并清掉，建议在「备份数据」里留一份备份。</p>
</section>

<section class="panel" id="p-backup">
<div class="head"><h2>备份数据</h2><p>导出/导入全部配置（含网盘凭据）。备份内容等同账号登录状态，切勿发给他人。</p></div>
<button class="btn gold" id="doExport">导出备份</button>
<button class="btn" id="doCopy">复制</button>
<label>备份内容</label><textarea id="backupText" placeholder="点导出生成，或粘贴备份后点导入"></textarea>
<button class="btn blue" id="doImport">导入备份</button>
</section>
</div>

<div class="mask" id="mask"><div class="sheet sheetwrap">
<button class="x" id="closeSheet">✕</button><h3 id="sheetTitle"></h3>
<div class="status" id="sheetStatus"></div>
<div id="sheetQr"></div>
<div id="sheetFields"></div>
<div class="row"><button class="btn gold" id="sheetSave">保存</button>
<button class="btn red" id="sheetClear">清除</button></div>
<div class="row" id="sheetLinks"></div>
<p class="tip">输入框留空表示不修改该项；保存后会回读确认状态。</p>
</div></div>
<div class="toast" id="toast"></div>

<script>
var DATA=${data};
var state={fields:{},settings:{}};
var apiPrefix=null;
var currentCard=null;
function $(id){return document.getElementById(id)}
function toast(t){var e=$('toast');e.textContent=t;e.className='toast on';setTimeout(function(){e.className='toast'},2600)}
// 相对路径候选: 兼容页面在 /、/website、/config-ui 及 App 代理前缀下打开
function candidates(path){
  var list=['config-api/'+path,'/config-api/'+path,'../config-api/'+path,
    'website/config-api/'+path,'config-ui/config-api/'+path];
  var seen={},out=[];
  list.forEach(function(u){if(!seen[u]){seen[u]=1;out.push(u)}});
  return out;
}
function req(method,path,body){
  var urls=apiPrefix?[apiPrefix+path]:candidates(path);
  function attempt(i){
    if(i>=urls.length)return Promise.reject(new Error('无法连接配置服务'));
    var url=urls[i];
    var opt={method:method,headers:{},cache:'no-store'};
    if(body!==undefined){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body)}
    var p;
    if(window.fetch){p=fetch(url,opt).then(function(r){
      if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})}
    else{p=new Promise(function(res,rej){var x=new XMLHttpRequest();
      x.open(method,url,true);x.setRequestHeader('Content-Type','application/json');
      x.onload=function(){try{res(JSON.parse(x.responseText))}catch(e){rej(e)}};
      x.onerror=function(){rej(new Error('网络错误'))};
      x.send(body!==undefined?JSON.stringify(body):null)})}
    return p.then(function(j){
      if(!apiPrefix)apiPrefix=url.slice(0,url.length-path.length);
      return j;
    }).catch(function(e){if(apiPrefix)throw e;return attempt(i+1)});
  }
  return attempt(0);
}
function cardConfigured(c){
  return c.fields.some(function(f){return state.fields[f.key]&&state.fields[f.key].configured});
}
function render(){
  var html='';
  DATA.cards.forEach(function(c,i){
    var ok=cardConfigured(c);
    html+='<div class="card" data-i="'+i+'"><span class="badge'+(ok?' ok':'')+'">'+(ok?'已配置':'未配置')+
      '</span><h3>'+c.name+'</h3><p>'+c.desc+'</p></div>';
  });
  $('cards').innerHTML=html;
  Array.prototype.forEach.call(document.querySelectorAll('#cards .card'),function(el){
    el.onclick=function(){openSheet(DATA.cards[+el.getAttribute('data-i')])};
  });
  var sh='';
  DATA.settings.forEach(function(s){
    sh+='<div class="card"><h3>'+s.label+'</h3><p>'+s.hint+'</p>'+
      '<label>'+s.key+'</label><input type="text" id="set-'+s.key+'" value="">'+
      '<div class="row"><button class="btn gold" data-set="'+s.key+'">保存</button>'+
      '<button class="btn red" data-clearset="'+s.key+'">清除</button></div></div>';
  });
  $('settings').innerHTML=sh;
  DATA.settings.forEach(function(s){$('set-'+s.key).value=state.settings[s.key]||''});
  Array.prototype.forEach.call(document.querySelectorAll('[data-set]'),function(b){
    b.onclick=function(){var k=b.getAttribute('data-set');
      saveFields((function(){var o={};o[k]=$('set-'+k).value;return o})())};
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-clearset]'),function(b){
    b.onclick=function(){var k=b.getAttribute('data-clearset');
      saveFields((function(){var o={};o[k]='';return o})())};
  });
  var dl=$('diagList');
  if(dl){
    var arr=state.diag||[];
    if(!arr.length){dl.textContent='暂无记录。播放一次网盘线路后回来刷新。'}
    else{
      dl.innerHTML=arr.map(function(d){
        var t=(d.time||'').replace('T',' ').slice(0,19);
        var head=(d.ok?'✅':'❌')+' '+t+' '+d.pan+' '+(d.file||'')+
          (d.size?' ('+(d.size/1048576).toFixed(1)+'MB)':'')+' '+(d.ms||0)+'ms';
        var lines=[head,d.msg||''].concat(d.steps||[]);
        return '<div style="border-top:1px solid #22314f;padding:8px 0;word-break:break-all">'+
          lines.map(function(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;')}).join('<br>')+'</div>';
      }).join('');
    }
  }
  var n=Object.keys(state.fields).filter(function(k){return state.fields[k].configured}).length;
  $('generalInfo').textContent='站点 '+(state.siteCount||'-')+' 个 · 更新 '+(state.buildDate||'-')+
    ' · 已配置网盘凭据 '+n+' 项';
}
function loadState(showToast){
  return req('GET','state').then(function(j){
    if(j&&j.ok){state=j;render();if(showToast)toast('状态已刷新')}
    else toast('读取状态失败');
  }).catch(function(e){toast('读取状态失败: '+e.message)});
}
function formFallback(fields){
  // 最后兜底: 传统表单提交 (整页跳转, 服务端返回页面并提示)
  var f=document.createElement('form');f.method='POST';
  f.action=(apiPrefix||'config-api/')+'save-form';
  Object.keys(fields).forEach(function(k){
    var i=document.createElement('input');i.type='hidden';i.name=k;
    i.value=fields[k]===''?'clear':fields[k];f.appendChild(i)});
  document.body.appendChild(f);f.submit();
}
function saveFields(fields){
  return req('POST','save',{fields:fields}).then(function(j){
    if(j&&j.ok){state=j;render();toast('已保存');return true}
    toast('保存失败: '+((j&&j.error)||'未知错误'));return false;
  }).catch(function(e){
    toast('保存通道异常, 改用表单提交…');
    setTimeout(function(){formFallback(fields)},600);
    return false;
  });
}
var qrTimer=null,qrSession=null,qrDeadline=0;
function stopQr(cancel){
  if(qrTimer){clearTimeout(qrTimer);qrTimer=null}
  if(cancel&&qrSession){req('POST','qr-cancel',{sessionId:qrSession}).catch(function(){})}
  qrSession=null;
}
function qrStatus(t){var e=$('qrStat');if(e)e.textContent=t}
function pollQr(){
  if(!qrSession)return;
  if(Date.now()>qrDeadline){qrStatus('二维码已过期, 点「刷新二维码」重新获取');stopQr(true);return}
  req('POST','qr-poll',{sessionId:qrSession}).then(function(j){
    if(!qrSession)return;
    if(j&&j.status==='success'){
      stopQr(false);
      if(j.fields){state=j;render()}
      toast('扫码登录成功, 已保存');
      if(currentCard)openSheet(currentCard);
      return;
    }
    if(j&&j.status==='expired'){qrStatus('二维码已过期, 点「刷新二维码」重新获取');stopQr(false);return}
    qrStatus(j&&j.status==='scanned'?'已扫码, 请在手机上确认登录':'等待扫码… 用对应网盘 App 扫一扫');
    qrTimer=setTimeout(pollQr,2000);
  }).catch(function(){qrTimer=setTimeout(pollQr,3000)});
}
function startQr(){
  if(!currentCard)return;
  stopQr(true);
  $('sheetQr').innerHTML='<div class="qrbox"><div class="qrstat" id="qrStat">正在获取二维码…</div></div>';
  req('POST','qr-start',{pan:currentCard.pan}).then(function(j){
    if(!j||!j.ok){qrStatus('获取二维码失败: '+((j&&j.error)||'未知错误'));return}
    qrSession=j.sessionId;
    qrDeadline=Date.now()+(j.expiresIn||300)*1000;
    $('sheetQr').innerHTML='<div class="qrbox"><img alt="登录二维码" src="'+j.qrImage+'">'+
      '<div class="qrstat" id="qrStat">等待扫码… 用对应网盘 App 扫一扫</div>'+
      '<button class="btn" onclick="startQr()">刷新二维码</button></div>';
    qrTimer=setTimeout(pollQr,1500);
  }).catch(function(e){qrStatus('获取二维码失败: '+e.message)});
}
function openSheet(c){
  stopQr(true);
  currentCard=c;
  $('sheetTitle').textContent=c.name;
  var lines=c.fields.map(function(f){
    var s=state.fields[f.key]||{};
    return (s.configured?'已配置':'未配置')+' · '+f.label+(s.configured?'（共 '+s.length+' 字符）':'');
  });
  $('sheetStatus').innerHTML=lines.join('<br>');
  $('sheetFields').innerHTML=c.fields.map(function(f){
    return '<label>'+f.label+'（'+f.key+'）</label>'+
      '<textarea id="fld-'+f.key+'" placeholder="'+f.hint+'，粘贴后点保存；留空不修改"></textarea>';
  }).join('');
  $('sheetQr').innerHTML=c.qr?
    '<div class="row"><button class="btn green" onclick="startQr()">扫码登录</button></div>'+
    '<p class="tip">点扫码登录后, 用'+c.name+' App 扫码确认, 凭据自动保存。也可以在下方手动填写。</p>':'';
  $('sheetLinks').innerHTML=c.login?
    '<a class="btn blue" href="'+c.login+'" target="_blank" rel="noopener">打开官网登录</a>':'';
  $('mask').className='mask on';
}
$('closeSheet').onclick=function(){stopQr(true);$('mask').className='mask'};
$('mask').onclick=function(e){if(e.target===$('mask')){stopQr(true);$('mask').className='mask'}};
$('sheetSave').onclick=function(){
  if(!currentCard)return;
  var fields={},any=false;
  currentCard.fields.forEach(function(f){
    var v=$('fld-'+f.key).value.trim();
    if(v){fields[f.key]=v;any=true}
  });
  if(!any){toast('没有填写内容');return}
  saveFields(fields).then(function(ok){
    if(ok){openSheet(currentCard)}
  });
};
$('sheetClear').onclick=function(){
  if(!currentCard)return;
  if(!confirm('清除 '+currentCard.name+' 的全部凭据？'))return;
  var fields={};
  currentCard.fields.forEach(function(f){fields[f.key]=''});
  saveFields(fields).then(function(ok){if(ok)openSheet(currentCard)});
};
$('refresh').onclick=function(){loadState(true)};
$('refreshDiag').onclick=function(){loadState(true)};
$('clearDiag').onclick=function(){
  req('POST','clear-diag',{}).then(function(j){
    if(j&&j.ok){state=j;render();toast('诊断已清空')}
  }).catch(function(e){toast('清空失败: '+e.message)});
};
$('clearAll').onclick=function(){
  if(!confirm('清除全部网盘凭据？不可恢复。'))return;
  req('POST','clear-all',{}).then(function(j){
    if(j&&j.ok){state=j;render();toast('已清除全部')}
  }).catch(function(e){toast('清除失败: '+e.message)});
};
$('doExport').onclick=function(){
  req('POST','export',{}).then(function(j){
    if(j&&j.ok){$('backupText').value=JSON.stringify(j.backup);toast('已导出, 请妥善保管')}
  }).catch(function(e){toast('导出失败: '+e.message)});
};
$('doCopy').onclick=function(){
  var t=$('backupText');t.select();
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(t.value).then(function(){toast('已复制')},
      function(){document.execCommand('copy');toast('已复制')});
  }else{document.execCommand('copy');toast('已复制')}
};
$('doImport').onclick=function(){
  var v=$('backupText').value.trim();
  if(!v){toast('先粘贴备份内容');return}
  var obj;try{obj=JSON.parse(v)}catch(e){toast('备份内容不是有效 JSON');return}
  req('POST','import',{backup:obj}).then(function(j){
    if(j&&j.ok){state=j;render();toast('已导入 '+(j.saved||0)+' 项')}
    else toast('导入失败: '+((j&&j.error)||'未知错误'));
  }).catch(function(e){toast('导入失败: '+e.message)});
};
Array.prototype.forEach.call(document.querySelectorAll('.tab'),function(t){
  t.onclick=function(){
    Array.prototype.forEach.call(document.querySelectorAll('.tab'),function(x){x.className='tab'});
    Array.prototype.forEach.call(document.querySelectorAll('.panel'),function(x){x.className='panel'});
    t.className='tab on';$('p-'+t.getAttribute('data-p')).className='panel on';
  };
});
render();
loadState(false);
if(DATA.msg)toast(DATA.msg);
</script></body></html>`;
}
