/* HTTP API for the storefront prototype. Same-origin, zero framework.
 * Owns: catalog reads, build validation/persistence, cart totals, hy4-flash proxy.
 */
import { createRequire } from 'node:module';
import { getProducts, getConfigurator, getTokens, getBuilds, saveBuild, summarizeCart } from './store.mjs';
import { sourceName } from './db.mjs';

const require = createRequire(import.meta.url);
const logic = require('../web/logic.js');

const BASE_URL = process.env.HY4_FLASH_BASE_URL || 'https://api.hunyuan.cloud.tencent.com/v1';
const MODEL = 'hy4-flash';

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store'
  });
  res.end(payload);
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 256 * 1024) throw new Error('payload too large');
  }
  try { return JSON.parse(raw || '{}'); } catch { throw new Error('invalid JSON'); }
}

function buildName(payload, groups) {
  const s = logic.resolve(payload, groups);
  const parts = [s.frame?.label, s.groupset?.label, s.color?.label, s.size?.label].filter(Boolean);
  return parts.join(' · ');
}

async function hy4Flash(req, res, body) {
  const key = process.env.HY4_FLASH_API_KEY;
  if (!key) return send(res, 503, { error: 'HY4_FLASH_API_KEY is not set; local fallback is active' });
  if (!Array.isArray(body.messages)) return send(res, 400, { error: 'messages must be an array' });
  try {
    const upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: MODEL,
        messages: body.messages,
        temperature: body.temperature ?? 0.2,
        max_tokens: Math.min(body.max_tokens ?? 160, 512)
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) return send(res, upstream.status, { error: data.error?.message || 'upstream error' });
    return send(res, 200, { choices: data.choices, usage: data.usage, model: MODEL });
  } catch (err) {
    return send(res, 502, { error: String(err) });
  }
}

/* Returns true when the request was handled. */
export async function handleApi(req, res, url) {
  const path = url.pathname;
  if (!path.startsWith('/api/')) return false;

  if (req.method === 'OPTIONS') { send(res, 204, {}); return true; }

  try {
    if (path === '/api/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, source: await sourceName(), model: MODEL, time: new Date().toISOString() }), true;
    }

    if (path === '/api/products' && req.method === 'GET') {
      return send(res, 200, await getProducts()), true;
    }

    if (path === '/api/configurator' && req.method === 'GET') {
      return send(res, 200, await getConfigurator()), true;
    }

    if (path === '/api/tokens' && req.method === 'GET') {
      return send(res, 200, await getTokens()), true;
    }

    if (path === '/api/builds' && req.method === 'GET') {
      return send(res, 200, await getBuilds()), true;
    }

    if (path === '/api/builds' && req.method === 'POST') {
      const body = await readJson(req);
      const { groups, rules, currency } = await getConfigurator();
      const check = logic.validateBuild(body.payload || {}, groups, rules);
      if (!check.valid) return send(res, 422, { error: 'Invalid build', details: check.errors }), true;
      const record = {
        code: check.code,
        name: body.name || buildName(body.payload, groups),
        payload: logic.payloadOf(check.selections, groups),
        currency: body.currency || currency,
        total: check.totals,
        notes: body.notes || '',
        createdAt: new Date().toISOString()
      };
      const saved = await saveBuild(record);
      return send(res, 201, { build: saved, source: await sourceName() }), true;
    }

    if (path === '/api/cart/summary' && req.method === 'POST') {
      const body = await readJson(req);
      const { products } = await getProducts();
      return send(res, 200, await summarizeCart(Array.isArray(body.items) ? body.items : [], products)), true;
    }

    if (path === '/api/hy4-flash' && req.method === 'POST') {
      const body = await readJson(req);
      return await hy4Flash(req, res, body), true;
    }

    return send(res, 404, { error: 'unknown endpoint' }), true;
  } catch (err) {
    return send(res, 500, { error: String(err && err.message || err) }), true;
  }
}
