// 全台媽祖廟地圖的計數 API：訪客數與上香數。
// 不儲存 IP、瀏覽器資訊或任何可辨識個人的資料，只存加密雜湊後的代碼，訪客代碼每天更換、隔日刪除。
const BOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|monitor/i;
const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAX_BODY = 200;
// 同一來源（雜湊後）每段時間最多幾次；校園或公司可能共用 IP，所以不設得太緊
const LIMIT = { read: [120, 60], visit: [30, 60], like: [12, 60], newlike: [30, 86400] };

const today = now => new Date(now + 8 * 3600e3).toISOString().slice(0, 10); // 台灣日期
const origins = env => String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

async function hash(env, ...parts) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.HASH_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(JSON.stringify(parts)));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function reply(status, data, origin) {
  const h = {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000', Vary: 'Origin',
  };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return new Response(data === null ? null : JSON.stringify(data), { status, headers: h });
}

// 固定時間窗的次數限制。一句 SQL 完成加一與讀回，同時送很多請求也繞不過
async function allowed(env, kind, ip, now) {
  const [max, secs] = LIMIT[kind], slot = Math.floor(now / 1000 / secs);
  const id = await hash(env, 'rate', kind, slot, ip);
  const r = await env.DB.prepare('INSERT INTO rate (id, n, expires) VALUES (?1, 1, ?2) ON CONFLICT (id) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(id, (slot + 1) * secs).first();
  return r.n <= max;
}

async function stats(env, now) {
  const r = await env.DB.prepare(`SELECT (SELECT COALESCE(SUM(n), 0) FROM days) AS visitors,
    (SELECT COALESCE(MAX(n), 0) FROM days WHERE day = ?1) AS today, (SELECT COUNT(*) FROM likes) AS likes`).bind(today(now)).first();
  return { visitors: r.visitors, today: r.today, likes: r.likes };
}

// 只收小型 JSON；邊讀邊算大小，不相信 Content-Length
async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers.get('Content-Type') || '') || !req.body) return null;
  const reader = req.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  try { const v = JSON.parse(new TextDecoder().decode(all)); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

export async function handle(req, env, now = Date.now()) {
  const from = req.headers.get('Origin'), origin = origins(env).includes(from) ? from : null;
  const { pathname } = new URL(req.url);
  if (!origin) return reply(403, { error: 'origin' });
  if (req.method === 'OPTIONS') {
    const r = reply(204, null, origin);
    r.headers.set('Access-Control-Allow-Methods', 'GET, POST');
    r.headers.set('Access-Control-Allow-Headers', 'Content-Type');
    r.headers.set('Access-Control-Max-Age', '86400');
    return r;
  }
  if (!env.HASH_KEY || env.HASH_KEY.length < 32) return reply(503, { error: 'setup' }, origin); // 沒設密鑰就不運作
  const kind = { 'GET /stats': 'read', 'POST /visit': 'visit', 'POST /like': 'like' }[`${req.method} ${pathname}`];
  if (!kind) return reply(404, { error: 'not_found' }, origin);
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
  try {
    if (!await allowed(env, kind, ip, now)) { const r = reply(429, { error: 'slow_down' }, origin); r.headers.set('Retry-After', '60'); return r; }

    if (kind === 'visit') {
      const ua = (req.headers.get('User-Agent') || '').slice(0, 300), day = today(now);
      if (ua && !BOT.test(ua)) {
        const id = await hash(env, 'visit', day, ip, ua);
        const r = await env.DB.prepare('INSERT OR IGNORE INTO seen (id, day) VALUES (?1, ?2)').bind(id, day).run();
        if (r.meta.changes) await env.DB.prepare('INSERT INTO days (day, n) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1').bind(day).run();
      }
    }

    if (kind === 'like') {
      const b = await readJson(req);
      if (!b || typeof b.token !== 'string' || !TOKEN.test(b.token) || typeof b.on !== 'boolean') return reply(400, { error: 'bad_request' }, origin);
      const id = await hash(env, 'like', b.token);
      if (!b.on) await env.DB.prepare('DELETE FROM likes WHERE id = ?1').bind(id).run();
      else if (!await env.DB.prepare('SELECT 1 AS x FROM likes WHERE id = ?1').bind(id).first()) {
        if (!await allowed(env, 'newlike', ip, now)) return reply(429, { error: 'slow_down' }, origin);
        await env.DB.prepare('INSERT OR IGNORE INTO likes (id) VALUES (?1)').bind(id).run();
      }
    }
    return reply(200, await stats(env, now), origin);
  } catch (e) {
    console.error('api', e && e.message); // 細節只進後台紀錄，不回給訪客
    return reply(500, { error: 'server' }, origin);
  }
}

export async function purge(env, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM seen WHERE day < ?1').bind(today(now)),
    env.DB.prepare('DELETE FROM rate WHERE expires < ?1').bind(Math.floor(now / 1000)),
  ]);
}

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: (_, env, ctx) => ctx.waitUntil(purge(env)),
};
