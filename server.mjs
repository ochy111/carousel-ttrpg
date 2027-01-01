#!/usr/bin/env node
/**
 * Optional zero-dependency local dev server for The Game at Carousel TTRPG Wiki.
 * Serves static files AND provides POST /api/save/:collection so edits made
 * in the browser can be written directly back to ./data/*.json for git commits.
 *
 * Usage: node server.mjs [port]
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const ALLOWED_COLLECTIONS = new Set(['archetypes', 'tropes', 'rules', 'characters']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    // Health / capability probe so the frontend knows local disk-save is available
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, localSave: true });
    }

    // Direct save endpoint for data/*.json
    if (req.method === 'POST' && pathname.startsWith('/api/save/')) {
      const collection = pathname.slice('/api/save/'.length);
      if (!ALLOWED_COLLECTIONS.has(collection)) {
        return sendJson(res, 400, { ok: false, error: 'Unknown collection' });
      }
      const chunks = [];
      let totalSize = 0;
      for await (const chunk of req) {
        totalSize += chunk.length;
        if (totalSize > 5 * 1024 * 1024) {
          return sendJson(res, 413, { ok: false, error: 'Payload too large' });
        }
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return sendJson(res, 400, { ok: false, error: 'Collection must be a JSON array' });
      }
      const filePath = path.join(__dirname, 'data', `${collection}.json`);
      await fs.writeFile(filePath, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
      return sendJson(res, 200, { ok: true, collection, count: parsed.length });
    }

    // Static file serving
    let relPath = pathname === '/' ? '/index.html' : pathname;
    const resolved = path.resolve(__dirname, '.' + relPath);
    if (!resolved.startsWith(__dirname + path.sep) && resolved !== __dirname) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    let stat;
    try {
      stat = await fs.stat(resolved);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }

    const targetFile = stat.isDirectory() ? path.join(resolved, 'index.html') : resolved;
    const ext = path.extname(targetFile).toLowerCase();
    const content = await fs.readFile(targetFile);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.json' ? 'no-store' : 'no-cache',
    });
    res.end(content);
  } catch (err) {
    console.error('[server error]', err);
    sendJson(res, 500, { ok: false, error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  THE GAME AT CAROUSEL — Compendium & Character Studio`);
  console.log(`  Local URL:  http://127.0.0.1:${PORT}`);
  console.log(`  Disk Save:  Enabled (edits can save directly to ./data/*.json)\n`);
});
