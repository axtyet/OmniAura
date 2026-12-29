// 二维码渲染: qrcode-generator (MIT) 生成模块矩阵, 输出 SVG data URI
// 不依赖外部 CDN, App 内置浏览器离线可用
import qrcode from 'qrcode-generator';

export function qrSvgDataUri(content, cell = 8, margin = 4) {
    // typeNumber 0 = 自动选版本; 容错 M
    const qr = qrcode(0, 'M');
    qr.addData(String(content));
    qr.make();
    const n = qr.getModuleCount();
    const size = (n + margin * 2) * cell;
    let path = '';
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (qr.isDark(r, c)) {
                path += `M${(c + margin) * cell} ${(r + margin) * cell}h${cell}v${cell}h-${cell}z`;
            }
        }
    }
    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
        `<rect width="${size}" height="${size}" fill="#ffffff"/><path d="${path}" fill="#000000"/></svg>`;
    return 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
}
