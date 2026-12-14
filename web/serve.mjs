/* Zero-dependency static server for the storefront prototype.
 * Usage: node web/serve.mjs  (or: npm run dev)
 * Opens http://localhost:3000/ and http://localhost:3000/design-tokens/showcase.html
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from '../server/api.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml'
};

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (await handleApi(req, res, url)) return;
  const urlPath = decodeURIComponent(url.pathname);
  let rel = normalize(urlPath).replace(/^[/\\]+/, '');
  if (rel === '' || rel === 'web' || rel === 'web/') rel = 'web/index.html';
  else if (!rel.startsWith('web') && !rel.startsWith('design-tokens') && !rel.startsWith('docs') && !rel.startsWith('db') && !rel.startsWith('test')) rel = 'web/' + rel;
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }

  try {
    const info = await stat(file);
    const target = info.isDirectory() ? join(file, 'index.html') : file;
    const body = await readFile(target);
    res.writeHead(200, { 'content-type': MIME[extname(target)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404 Not Found');
  }
}).listen(PORT, () => {
  console.log(`Giant storefront prototype: http://localhost:${PORT}/`);
  console.log(`Token showcase:             http://localhost:${PORT}/design-tokens/showcase.html`);
  console.log(`API health:                 http://localhost:${PORT}/api/health`);
});
