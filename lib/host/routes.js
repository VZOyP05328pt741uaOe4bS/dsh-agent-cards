import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PACKAGE_ID } from './paths.js';
import {
  BUILTIN_ID,
  builtinAgent,
  loadAgents,
  saveAgents,
  loadSelection,
  saveSelection
} from './store.js';

/* A private prefix: every route this plugin owns lives under it, so two plugins
 * mounted on the same host can never answer each other's requests. */
export const ROUTE_PREFIX = '/api/dsh-agent-cards';
export const VERSION = '0.1.4';

const BODY_LIMIT = 8 * 1024 * 1024;
const DEFAULT_LOCALE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../locale');

const METHODS = Object.freeze({
  '/health': ['GET'],
  '/i18n': ['GET'],
  '/agents': ['GET', 'POST'],
  '/selection': ['GET', 'POST'],
  '/purge': ['POST']
});

const KNOWN_ROUTES = new Set(Object.keys(METHODS));
const LOCALES = new Set(['zh', 'en']);

function isPlain(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function httpError(status, code) {
  return Object.assign(new Error(code), { status, code });
}

/**
 * Same-origin gate. A header-less request (curl, the host's own fetch) passes;
 * anything carrying a foreign Origin or a cross-site marker does not. This runs
 * before route dispatch so no data path is reachable from another page.
 */
export function isSameOrigin(req) {
  const headers = (req && req.headers) || {};
  const origin = headers.origin;
  if (origin) {
    try {
      if (new URL(String(origin)).host !== String(headers.host || '')) return false;
    } catch {
      return false;
    }
  }
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

function json(res, status, body) {
  if (!res || res.headersSent) return;
  if (typeof res.writeHead === 'function') {
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    });
  }
  if (typeof res.end === 'function') res.end(JSON.stringify(body));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(httpError(413, 'body_too_large'));
        if (typeof req.destroy === 'function') req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => reject(httpError(400, 'bad_body')));
  });
}

async function readJsonBody(req) {
  const type = String((req.headers && req.headers['content-type']) || '').toLowerCase();
  if (!type.startsWith('application/json')) throw httpError(415, 'unsupported_media_type');
  const text = await readBody(req, BODY_LIMIT);
  if (!text) throw httpError(400, 'empty_body');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw httpError(400, 'bad_json');
  }
  if (!isPlain(parsed)) throw httpError(400, 'bad_json');
  return parsed;
}

function serveLocale(localeDir, lang) {
  const chosen = LOCALES.has(lang) ? lang : 'zh';
  const file = path.join(localeDir, `${chosen}.json`);
  try {
    return { lang: chosen, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch {
    return { lang: chosen, data: {} };
  }
}

export function createHandler(deps = {}) {
  const paths = deps.paths;
  const localeDir = deps.localeDir || DEFAULT_LOCALE_DIR;
  if (!paths) throw new Error('paths is required');

  return async function handler(req, res) {
    try {
      if (!isSameOrigin(req)) return json(res, 403, { ok: false, error: 'cross_origin' });

      const url = new URL(String(req.url || '/'), 'http://localhost');
      const route = url.pathname.startsWith(ROUTE_PREFIX)
        ? url.pathname.slice(ROUTE_PREFIX.length) || '/'
        : url.pathname;

      if (!KNOWN_ROUTES.has(route)) return json(res, 404, { ok: false, error: 'not_found' });
      const method = String(req.method || 'GET').toUpperCase();
      if (!METHODS[route].includes(method)) return json(res, 405, { ok: false, error: 'method_not_allowed' });

      switch (route) {
        case '/health': {
          const agents = loadAgents(paths);
          const selection = loadSelection(paths);
          return json(res, 200, {
            ok: true,
            version: VERSION,
            package: PACKAGE_ID,
            agents: agents.agents.length,
            sessions: Object.keys(selection.bySession).length,
            routes: [...KNOWN_ROUTES].sort()
          });
        }

        case '/i18n': {
          const lang = url.searchParams.get('lang') || 'zh';
          const served = serveLocale(localeDir, lang);
          return json(res, 200, { ok: true, lang: served.lang, data: served.data });
        }

        case '/agents': {
          if (method === 'GET') {
            const file = loadAgents(paths);
            return json(res, 200, {
              ok: true,
              revision: file.revision,
              agents: [builtinAgent(), ...file.agents]
            });
          }
          const body = await readJsonBody(req);
          const saved = saveAgents(paths, { agents: body.agents }, body.expectedRevision);
          return json(res, 200, {
            ok: true,
            revision: saved.revision,
            agents: [builtinAgent(), ...saved.data.agents]
          });
        }

        case '/selection': {
          if (method === 'GET') {
            const file = loadSelection(paths);
            return json(res, 200, {
              ok: true,
              revision: file.revision,
              bySession: file.bySession,
              active: file.active
            });
          }
          const body = await readJsonBody(req);
          const saved = saveSelection(
            paths,
            { bySession: body.bySession, active: body.active },
            body.expectedRevision
          );
          return json(res, 200, {
            ok: true,
            revision: saved.revision,
            bySession: saved.data.bySession,
            active: saved.data.active
          });
        }

        case '/purge': {
          const removed = [];
          for (const name of ['agents.json', 'selection.json']) {
            try {
              fs.unlinkSync(paths.file(name));
              removed.push(name);
            } catch (err) {
              if (!err || err.code !== 'ENOENT') throw err;
            }
          }
          return json(res, 200, { ok: true, removed });
        }

        default:
          return json(res, 404, { ok: false, error: 'not_found' });
      }
    } catch (err) {
      const code = (err && err.code) || 'internal';
      const status = Number(err && err.status) || (code === 'invalid_filename' ? 400 : 500);
      if (status === 500) console.warn(`[${PACKAGE_ID}] bridge error:`, err && err.message);
      return json(res, status, { ok: false, error: code });
    }
  };
}

export function registerRoutes(webServer, deps = {}) {
  if (!webServer || typeof webServer.register !== 'function') {
    throw new Error('webServer is unavailable');
  }
  const handler = createHandler(deps);
  const dispose = webServer.register({ kind: 'prefix', path: ROUTE_PREFIX, handler });
  return typeof dispose === 'function' ? dispose : () => {};
}

export { BUILTIN_ID };
