import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import healthHandler from './api/health.js';
import botsHandler from './api/bots.js';
import chatHandler from './api/chat.js';
import ordersHandler from './api/orders.js';
import whatsappHandler from './api/whatsapp.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function enhanceRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  return res;
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

export function createServer(rootDir = process.cwd()) {
  return http.createServer(async (req, res) => {
    enhanceRes(res);
    const urlPath = (req.url || '/').split('?')[0];

    if (urlPath === '/api/health') return healthHandler(req, res);
    if (urlPath === '/api/bots') return botsHandler(req, res);
    if (urlPath === '/api/chat') {
      req.body = await readBody(req);
      return chatHandler(req, res);
    }
    if (urlPath === '/api/orders') {
      req.body = await readBody(req);
      return ordersHandler(req, res);
    }
    if (urlPath === '/api/whatsapp') {
      req.body = await readBody(req);
      return whatsappHandler(req, res);
    }

    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const filePath = path.resolve(rootDir, rel);
    if (!filePath.startsWith(path.resolve(rootDir)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.statusCode = 404;
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
  });
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('server.js')) {
  const port = Number(process.env.PORT || 4000);
  createServer().listen(port, '127.0.0.1', () => {
    console.log(`BotForge Full-Stack server listening on http://127.0.0.1:${port}`);
  });
}
