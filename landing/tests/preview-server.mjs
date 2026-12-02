// Test fixture: reproduce Vercel's direct /english response, without a redirect.
// Run: node landing/tests/preview-server.mjs
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {extname, resolve, sep} from 'node:path';
import process from 'node:process';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};

export function createPreviewServer() {
  return createServer(async (request, response) => {
    if (!['GET','HEAD'].includes(request.method)) {
      response.writeHead(405); response.end(); return;
    }
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const route = pathname === '/' ? '/index.html' : ['/english','/english/'].includes(pathname) ? '/english/index.html' : pathname;
      const path = resolve(root, '.' + route);
      if (!path.startsWith(root + sep)) {
        response.writeHead(403); response.end(); return;
      }
      const body = await readFile(path);
      response.writeHead(200, {'Content-Type':types[extname(path)] || 'application/octet-stream','Cache-Control':'no-store'});
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(404); response.end();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createPreviewServer();
  server.listen(8087, '127.0.0.1', () => {
    console.log('Landing fixture: http://127.0.0.1:8087 — /english and /english/ both return 200 without redirects');
  });
}
