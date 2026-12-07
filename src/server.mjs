// Local Node HTTP dev server wrapping the same handleRequest used by the Worker.

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleRequest } from './app.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvFile() {
  try {
    const text = readFileSync(resolve(ROOT, '.env'), 'utf8');
    for (const line of text.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !(key in process.env)) process.env[key] = value;
    }
  } catch {
    /* .env is optional */
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';

const server = createServer(async (req, res) => {
  try {
    const origin = `http://${req.headers.host || `${HOST}:${PORT}`}`;
    const url = new URL(req.url || '/', origin);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
    });
    const response = await handleRequest(request, process.env, {});
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    const body = Buffer.from(await response.arrayBuffer());
    res.setHeader('content-length', body.length);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Internal error', message: String(err?.message ?? err) }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SOLTREASURY desk → http://${HOST}:${PORT}`);
  console.log(`Demo: http://${HOST}:${PORT}/?mode=demo`);
  console.log(`Live: http://${HOST}:${PORT}/?mode=live (requires COINGECKO_API_KEY)`);
});
