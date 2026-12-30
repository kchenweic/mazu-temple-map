import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle, purge } from '../src/index.js';

const SITE = 'https://example.github.io', NOW = Date.UTC(2026, 11, 30, 4), T = i => `0000000${i % 10}-0000-4000-8000-${String(i).padStart(12, '0')}`;
function setup(extra = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  const prepare = sql => { let a = []; const s = db.prepare(sql), args = () => Object.fromEntries(a.map((v, i) => [String(i + 1), v]));
    const o = { bind: (...v) => (a = v, o), first: async () => s.get(...(a.length ? [args()] : [])) ?? null, run: async () => ({ meta: { changes: Number(s.run(...(a.length ? [args()] : [])).changes) } }) }; return o; };
  return { raw: db, HASH_KEY: 'k'.repeat(40), ALLOWED_ORIGINS: SITE, DB: { prepare, batch: async l => { for (const s of l) await s.run(); } }, ...extra };
}
const call = (env, method, path, { ip = '1.1.1.1', ua = 'Mozilla/5.0', origin = SITE, body, type = 'application/json', now = NOW } = {}) => {
  const headers = { 'CF-Connecting-IP': ip, 'User-Agent': ua };
  if (origin) headers.Origin = origin;
  if (body !== undefined) headers['Content-Type'] = type;
  return handle(new Request('https://api.test' + path, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, now);
};

test('同一人同一天只算一次，隔天再算', async () => {
  const e = setup();
  await call(e, 'POST', '/visit'); await call(e, 'POST', '/visit'); await call(e, 'POST', '/visit', { ip: '2.2.2.2' });
  assert.deepEqual(await (await call(e, 'GET', '/stats')).json(), { visitors: 2, today: 2, likes: 0 });
  const r = await call(e, 'POST', '/visit', { now: NOW + 864e5 });
  assert.deepEqual(await r.json(), { visitors: 3, today: 1, likes: 0 });
});
test('機器人不計入', async () => { const e = setup(); assert.equal((await (await call(e, 'POST', '/visit', { ua: 'Googlebot/2.1' })).json()).visitors, 0); });
test('上香、重複上香、收回', async () => {
  const e = setup(), go = on => call(e, 'POST', '/like', { body: { token: T(1), on } }).then(r => r.json());
  assert.equal((await go(true)).likes, 1); assert.equal((await go(true)).likes, 1); assert.equal((await go(false)).likes, 0);
});
test('不在名單的來源一律拒絕，且不給 CORS 標頭', async () => {
  const e = setup();
  for (const origin of [null, 'null', 'https://evil.example', SITE + '.evil.example', 'http://example.github.io']) {
    const r = await call(e, 'POST', '/visit', { origin });
    assert.equal(r.status, 403); assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
  }
});
test('格式不對的內容被擋下', async () => {
  const bad = [{ token: "' OR 1=1 --", on: true }, { token: T(1) }, { token: T(1), on: 'true' }, '{', '[]', 'null', { token: T(1), on: true, x: 'a'.repeat(500) }];
  for (const [i, body] of bad.entries()) { const e = setup(); assert.equal((await call(e, 'POST', '/like', { body, ip: '9.9.9.' + i })).status, 400); }
  assert.equal((await call(setup(), 'POST', '/like', { body: { token: T(1), on: true }, type: 'text/plain' })).status, 400);
});
test('短時間大量請求會被擋，換代碼灌票也有每日上限', async () => {
  const e = setup(); let last;
  for (let i = 0; i < 13; i++) last = await call(e, 'POST', '/like', { body: { token: T(i), on: true } });
  assert.equal(last.status, 429);
  for (let i = 0; i < 60; i++) await call(e, 'POST', '/like', { body: { token: T(100 + i), on: true }, now: NOW + (i + 1) * 61e3 });
  assert.equal((await (await call(e, 'GET', '/stats', { ip: '8.8.8.8' })).json()).likes, 30);
});
test('同時送出也不會超過上限', async () => {
  const e = setup(), rs = await Promise.all(Array.from({ length: 40 }, (_, i) => call(e, 'POST', '/like', { body: { token: T(i), on: true } })));
  assert.equal(rs.filter(r => r.status === 200).length, 12);
});
test('資料庫裡沒有 IP、瀏覽器資訊或原始代碼', async () => {
  const e = setup(); await call(e, 'POST', '/visit', { ip: '203.0.113.7', ua: 'SecretAgent' }); await call(e, 'POST', '/like', { ip: '203.0.113.7', body: { token: T(5), on: true } });
  const dump = JSON.stringify(['days', 'seen', 'likes', 'rate'].map(t => e.raw.prepare('SELECT * FROM ' + t).all()));
  for (const s of ['203.0.113.7', 'SecretAgent', T(5)]) assert.ok(!dump.includes(s));
});
test('沒設密鑰就停用；錯誤不洩漏細節', async () => {
  assert.equal((await call(setup({ HASH_KEY: '' }), 'GET', '/stats')).status, 503);
  const r = await call(setup({ DB: { prepare() { throw Error('secret table'); } } }), 'GET', '/stats');
  assert.equal(r.status, 500); assert.ok(!(await r.text()).includes('secret'));
});
test('清理只刪過期代碼，總數保留', async () => {
  const e = setup(); await call(e, 'POST', '/visit'); await purge(e, NOW + 2 * 864e5);
  assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM seen').get().n, 0); assert.equal(e.raw.prepare('SELECT COUNT(*) n FROM rate').get().n, 0);
  assert.equal((await (await call(e, 'GET', '/stats')).json()).visitors, 1);
});
