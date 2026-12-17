#!/usr/bin/env node
'use strict';
/*
 * Harbor & Pine server: the company, the adjusters, and the web app.
 *
 *   node server/index.js --port 8123
 *
 * Zero dependencies. Serves ../dist (Expo web export) and the API under /api.
 * Env: PORT, HP_DIST (static folder), HP_SAMPLES (seeded photos), HP_TIME_SCALE (adjuster speed), HP_LOG=1.
 */

const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');

const { createWorld } = require('./world.js');
const { createStatic } = require('./static.js');

const BODY_LIMIT = 25 * 1024 * 1024;
const DIST = process.env.HP_DIST ? path.resolve(process.env.HP_DIST) : path.join(__dirname, '..', 'dist');
const LOG = !!process.env.HP_LOG;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key, Authorization, Accept',
  'Access-Control-Max-Age': '86400',
};

function wantsGzip(req) {
  const ae = req.headers['accept-encoding'];
  return typeof ae === 'string' && /\bgzip\b/i.test(ae) && !/\bgzip\s*;\s*q=0(\.0*)?\b/i.test(ae);
}

function sendJson(req, res, status, payload, extra) {
  let buf = Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload), 'utf8');
  const headers = Object.assign(
    {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      Vary: 'Accept-Encoding',
    },
    CORS,
    extra
  );
  if (buf.length > 1400 && wantsGzip(req)) {
    buf = zlib.gzipSync(buf, { level: 1 });
    headers['Content-Encoding'] = 'gzip';
  }
  headers['Content-Length'] = buf.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : buf);
}

const fail = (req, res, status, message, extra) => sendJson(req, res, status, { error: message }, extra);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    if (declared > BODY_LIMIT) {
      req.resume();
      return reject(new HttpError(413, 'That upload is too big (25 MB is the limit).'));
    }
    const chunks = [];
    let size = 0;
    let over = false;
    req.on('data', (c) => {
      if (over) return;
      size += c.length;
      if (size > BODY_LIMIT) {
        over = true;
        chunks.length = 0;
        reject(new HttpError(413, 'That upload is too big (25 MB is the limit).'));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!over) resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  let text = raw.toString('utf8');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new HttpError(400, 'That was not valid JSON.');
  }
}

function createServer(opts) {
  const world = (opts && opts.world) || createWorld();
  const serveStatic = createStatic((opts && opts.dist) || DIST);

  function sendMedia(req, res, name) {
    const m = world.getMedia(name);
    if (!m) return fail(req, res, 404, 'No such image.');
    res.writeHead(
      200,
      Object.assign(
        {
          'Content-Type': m.type,
          'Content-Length': m.buf.length,
          'Cache-Control': m.uploaded ? 'public, max-age=31536000, immutable' : 'public, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        },
        CORS
      )
    );
    res.end(req.method === 'HEAD' ? undefined : m.buf);
  }

  async function api(req, res, pathname) {
    const method = req.method;
    const idem = req.headers['idempotency-key'];
    const parts = pathname
      .replace(/\/+$/, '')
      .split('/')
      .slice(2)
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch (e) {
          return s;
        }
      });
    const [a, b, c, d] = parts;
    const isRead = method === 'GET' || method === 'HEAD';
    const wrongMethod = (allow) => fail(req, res, 405, 'That address does not accept ' + method + '.', { Allow: allow });

    if (a === 'ping' && parts.length === 1) {
      if (!isRead) return wrongMethod('GET, HEAD');
      return sendJson(req, res, 200, '{"ok":true,"t":"' + new Date().toISOString() + '"}');
    }
    if (a === 'me' && parts.length === 1) {
      if (!isRead) return wrongMethod('GET, HEAD');
      return sendJson(req, res, 200, world.meJson());
    }
    if (a === 'me' && b === 'claims' && c && parts.length === 3) {
      if (!isRead) return wrongMethod('GET, HEAD');
      const claim = world.getClaim(c);
      return claim ? sendJson(req, res, 200, claim) : fail(req, res, 404, 'No such claim.');
    }
    if (a === 'me' && b === 'claims' && c && d === 'messages' && parts.length === 4) {
      if (method !== 'POST') return wrongMethod('POST');
      const out = world.postMessage(c, await readJson(req), idem);
      if (out.error) return fail(req, res, out.status, out.error);
      return sendJson(req, res, out.status, { message: out.message, claim: out.claim, duplicate: out.duplicate });
    }
    if (a === 'claims' && parts.length === 1) {
      if (method === 'POST') {
        const out = world.createClaim(await readJson(req), idem);
        return sendJson(req, res, out.status, { claim: out.claim, duplicate: out.duplicate });
      }
      if (!isRead) return wrongMethod('GET, HEAD, POST');
      return sendJson(req, res, 200, world.listArrived());
    }
    if (a === 'claims' && b && parts.length === 2) {
      if (!isRead) return wrongMethod('GET, HEAD');
      const claim = world.getClaim(b);
      return claim ? sendJson(req, res, 200, claim) : fail(req, res, 404, 'No such claim.');
    }
    if (a === 'media' && b && parts.length === 2) {
      if (!isRead) return wrongMethod('GET, HEAD');
      return sendMedia(req, res, b);
    }
    if (a === 'bill' && b === 'pay' && parts.length === 2) {
      if (method !== 'POST') return wrongMethod('POST');
      const out = world.pay(await readJson(req), idem);
      return sendJson(req, res, out.status, out.body);
    }
    if (a === 'payment-methods' && parts.length === 1) {
      if (method !== 'POST') return wrongMethod('POST');
      const out = world.addMethod(await readJson(req));
      return sendJson(req, res, out.status, out.body);
    }
    if (a === '_reset' && parts.length === 1) {
      if (method !== 'POST') return wrongMethod('POST');
      world.reset();
      return sendJson(req, res, 200, { ok: true });
    }
    if (a === '_state' && parts.length === 1) {
      if (!isRead) return wrongMethod('GET, HEAD');
      return sendJson(req, res, 200, world.counts());
    }
    return fail(req, res, 404, 'There is nothing at ' + pathname + '.');
  }

  const server = http.createServer(async (req, res) => {
    const started = LOG ? Date.now() : 0;
    try {
      const q = req.url.indexOf('?');
      const pathname = q < 0 ? req.url : req.url.slice(0, q);
      const isApi = pathname === '/api' || pathname.startsWith('/api/');
      if (req.method === 'OPTIONS') {
        res.writeHead(204, isApi ? CORS : { Allow: 'GET, HEAD, OPTIONS', 'Content-Length': 0 });
        res.end();
      } else if (isApi) {
        await api(req, res, pathname);
      } else {
        await serveStatic(req, res, pathname);
      }
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error('[server] error on', req.method, req.url, e && e.stack ? e.stack : e);
      if (!res.headersSent) {
        const isApi = req.url.startsWith('/api');
        const extra = status === 413 ? { Connection: 'close' } : undefined;
        if (isApi) fail(req, res, status, status === 500 ? 'Something went wrong on our side.' : e.message, extra);
        else {
          res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(status === 500 ? 'Something went wrong.' : e.message);
        }
      } else {
        res.destroy();
      }
    }
    if (LOG) console.log(req.method, req.url.slice(0, 120), res.statusCode, Date.now() - started + 'ms');
  });
  server.keepAliveTimeout = 30000;
  server.headersTimeout = 35000;
  return { server, world };
}

function parseArgs(argv) {
  const out = { port: Number(process.env.PORT) || 8080, host: '0.0.0.0' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    let m;
    if ((m = /^--port=(\d+)$/.exec(a))) out.port = Number(m[1]);
    else if ((a === '--port' || a === '-p') && /^\d+$/.test(argv[i + 1] || '')) out.port = Number(argv[++i]);
    else if ((m = /^--host=(.+)$/.exec(a))) out.host = m[1];
    else if (a === '--host' && argv[i + 1]) out.host = argv[++i];
  }
  return out;
}

if (require.main === module) {
  const { port, host } = parseArgs(process.argv.slice(2));
  const { server } = createServer();
  process.on('uncaughtException', (e) => console.error('[server] uncaught:', e && e.stack ? e.stack : e));
  process.on('unhandledRejection', (e) => console.error('[server] unhandled rejection:', e && e.stack ? e.stack : e));
  server.on('error', (e) => {
    console.error('[server] cannot listen on ' + host + ':' + port + ' (' + e.code + ')');
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log('Harbor & Pine is listening on http://' + host + ':' + port + '  (static: ' + DIST + ')');
  });
  const bye = () => {
    server.close();
    setTimeout(() => process.exit(0), 300).unref();
  };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
}

module.exports = { createServer, parseArgs };
