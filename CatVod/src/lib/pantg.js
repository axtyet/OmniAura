// Telegram 频道网页版 (t.me/s/<channel>) 抓取 (自己实现)
import * as cheerio from 'cheerio';
import { request, cleanText, extractPanLinks, UA_PC } from './panhttp.js';
import { vod } from '../util/native.js';

// 解析一页消息 -> [{channel,msgId,title,text,pic,date,links}]
export function parseTgPage(html, channel) {
    const $ = cheerio.load(html || '');
    const out = [];
    $('.tgme_widget_message_wrap').each((_, el) => {
        const $el = $(el);
        const post = $el.find('[data-post]').first().attr('data-post') || '';
        const m = post.match(/^([^/]+)\/(\d+)$/);
        if (!m) return;
        const $text = $el.find('.tgme_widget_message_text').first().clone();
        $text.find('br').replaceWith('\n');
        const text = $text.text().replace(/\n{2,}/g, '\n').trim();
        const links = extractPanLinks($el.html() || '');
        if (!links.length && !text) return;
        let pic = '';
        const style = $el.find('.tgme_widget_message_photo_wrap').first().attr('style') || '';
        const pm = style.match(/url\(['"]?([^'")]+)['"]?\)/);
        if (pm) pic = pm[1];
        const date = ($el.find('time').first().attr('datetime') || '').slice(0, 10);
        const firstLine = text.split('\n').map((s) => s.trim()).filter(Boolean)[0] || '';
        const title = cleanText(firstLine.replace(/^(名称|片名|标题)[:：]\s*/, '')).slice(0, 80) || `消息 ${m[2]}`;
        out.push({ channel: m[1], msgId: m[2], title, text, pic, date, links });
    });
    return out;
}

export async function fetchChannel(channel, query = '') {
    const url = `https://t.me/s/${channel}${query ? `?q=${encodeURIComponent(query)}` : ''}`;
    const r = await request(url, { ua: UA_PC, timeout: 20000 });
    if (!r.ok) return [];
    return parseTgPage(r.text, channel);
}

export function msgToVod(msg, idPrefix = '') {
    const types = [...new Set(msg.links.map((l) => l.label))].join('/');
    return vod(
        `${idPrefix}${msg.channel}/${msg.msgId}`,
        msg.title,
        msg.pic,
        [types, msg.date].filter(Boolean).join(' · '),
        { vod_content: msg.text.slice(0, 1200) }
    );
}
