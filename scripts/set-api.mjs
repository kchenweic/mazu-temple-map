// 設定計數 API 網址，同時更新內容安全政策（CSP）只允許連到那個網址。
// 用法：node scripts/set-api.mjs https://mazu-temple-map-api.你的帳號.workers.dev
import { readFileSync, writeFileSync } from 'node:fs';
const site = new URL('../site/', import.meta.url), arg = process.argv[2];
if (arg === undefined) { console.error('請在後面加上 API 網址；要關閉計數請用 off'); process.exit(1); }
let api = '';
if (arg !== 'off') {
  let u; try { u = new URL(arg); } catch { console.error('網址格式不對'); process.exit(1); }
  const local = u.protocol === 'http:' && u.hostname === 'localhost';
  if ((u.protocol !== 'https:' && !local) || u.username || u.password || u.pathname !== '/' || u.search || u.hash) { console.error('請只填 https 網域，後面不要有路徑'); process.exit(1); }
  api = u.origin;
}
const page = new URL('index.html', site), html = readFileSync(page, 'utf8'), rule = /connect-src 'self'[^;]*;/g;
if ((html.match(rule) || []).length !== 1) { console.error('index.html 的安全政策格式不符，沒有變更'); process.exit(1); }
writeFileSync(page, html.replace(rule, `connect-src 'self'${api ? ' ' + api : ''};`));
const cfg = new URL('config.js', site);
writeFileSync(cfg, readFileSync(cfg, 'utf8').replace(/window\.MAZU_API='[^']*';/, `window.MAZU_API='${api}';`));
console.log(api ? '已設定為 ' + api : '已關閉計數');
