// 构建时生成 src/build-date.js: 日期站名称用构建日 (Asia/Shanghai, YYYYMMDD), 每次 npm run build 自动更新
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
}).formatToParts(new Date());
const get = (t) => parts.find((p) => p.type === t).value;
const buildDate = `${get('year')}${get('month')}${get('day')}`;

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'build-date.js');
fs.writeFileSync(
    out,
    `// 由 scripts/gen-build-date.mjs 在构建时自动生成, 请勿手改 (构建日, Asia/Shanghai, YYYYMMDD)\nexport const BUILD_DATE = '${buildDate}';\n`
);
console.log('build date:', buildDate);
