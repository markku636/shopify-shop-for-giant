/* Same-origin proxy for Hy4 flash, used by the "simple features" layer.
 *
 * Run:  HY4_FLASH_API_KEY=sk-... node web/api/hy4-flash.example.mjs
 * Then set: window.HY4_FLASH_ENDPOINT = 'http://localhost:8787/api/hy4-flash'
 *
 * The API key never reaches the browser. In the production Next.js storefront
 * this becomes a Route Handler under app/api/ and reads the key server-side
 * from the environment (declared in .env.example and turbo.json globalEnv).
 *
 * Uses only Node built-ins — zero dependencies.
 */

import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.HY4_FLASH_API_KEY || '';
const BASE_URL = process.env.HY4_FLASH_BASE_URL || 'https://api.hunyuan.cloud.tencent.com/v1';
const MODEL = 'hy4-flash';

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.ALLOWED_ORIGIN || 'http://localhost:3000',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'POST, OPTIONS'
  });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'POST' || req.url !== '/api/hy4-flash') return json(res, 404, { error: 'not found' });
  if (!API_KEY) return json(res, 503, { error: 'HY4_FLASH_API_KEY is not set' });

  let payload = '';
  for await (const chunk of req) payload += chunk;

  let body;
  try {
    body = JSON.parse(payload);
  } catch {
    return json(res, 400, { error: 'invalid JSON' });
  }

  const { messages, temperature = 0.2, max_tokens: maxTokens = 160 } = body;
  if (!Array.isArray(messages)) return json(res, 400, { error: 'messages must be an array' });

  try {
    const upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({ model: MODEL, messages, temperature, max_tokens: maxTokens })
    });
    const data = await upstream.json();
    if (!upstream.ok) return json(res, upstream.status, { error: data.error?.message || 'upstream error' });
    return json(res, 200, { choices: data.choices, usage: data.usage, model: MODEL });
  } catch (err) {
    return json(res, 502, { error: String(err) });
  }
}).listen(PORT, () => {
  console.log(`hy4-flash proxy listening on http://localhost:${PORT}/api/hy4-flash`);
});
