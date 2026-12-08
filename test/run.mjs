import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createPaths, PACKAGE_ID, safeName } from '../lib/host/paths.js';
import {
  BUILTIN_ID,
  assertWritableAgents,
  loadAgents,
  loadSelection,
  normalizeAgents,
  normalizeSelection,
  promptFor,
  saveAgents,
  saveSelection,
  writeJsonAtomic
} from '../lib/host/store.js';
import { createHandler, isSameOrigin, ROUTE_PREFIX, VERSION } from '../lib/host/routes.js';
import { renderPersona, SECTION_NAME, setPaths } from '../lib/index.js';

function tmpHome() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dac-test-'));
}

function mockRes() {
  const res = {
    statusCode: 0,
    headers: {},
    body: null,
    headersSent: false,
    writeHead(code, headers) {
      res.statusCode = code;
      res.headers = headers || {};
      res.headersSent = true;
    },
    end(chunk) {
      res.body = chunk ? JSON.parse(chunk) : null;
    }
  };
  return res;
}

function mockReq({ url = '/', method = 'GET', headers = {}, body = null } = {}) {
  const listeners = {};
  const req = {
    url,
    method,
    headers,
    on(event, fn) {
      (listeners[event] = listeners[event] || []).push(fn);
      return req;
    },
    destroy() {}
  };
  setImmediate(() => {
    if (body != null) for (const fn of listeners.data || []) fn(Buffer.from(body));
    for (const fn of listeners.end || []) fn();
  });
  return req;
}

async function call(handler, options) {
  const res = mockRes();
  await handler(mockReq(options), res);
  return res;
}

/* ---------------- paths ---------------- */

test('safeName: accepts plain names, rejects traversal', () => {
  assert.equal(safeName('agents.json'), 'agents.json');
  assert.throws(() => safeName('../escape'), /invalid_filename/);
  assert.throws(() => safeName('a/b'), /invalid_filename/);
  assert.throws(() => safeName(''), /invalid_filename/);
});

test('createPaths: data lives under .dsh/<package>, never at the .dsh root', () => {
  const home = tmpHome();
  const paths = createPaths(home);
  assert.equal(paths.root, path.join(home, '.dsh', PACKAGE_ID));
  paths.ensure();
  assert.ok(fs.statSync(paths.root).isDirectory());
  assert.equal(paths.file('agents.json'), path.join(home, '.dsh', PACKAGE_ID, 'agents.json'));
});

/* ---------------- agents ---------------- */

test('normalizeAgents: drops duplicate ids, duplicate names and empty names', () => {
  const out = normalizeAgents({
    agents: [
      { id: 'a', name: 'Reviewer', prompt: 'p1' },
      { id: 'a', name: 'Other', prompt: 'p2' },
      { id: 'b', name: 'reviewer', prompt: 'p3' },
      { id: 'c', name: '   ', prompt: 'p4' },
      { id: BUILTIN_ID, name: 'Hijack', prompt: 'p5' },
      { id: 'd', name: 'Writer', prompt: 'p6' }
    ]
  });
  assert.deepEqual(out.agents.map((a) => a.id), ['a', 'd']);
  assert.deepEqual(out.agents.map((a) => a.name), ['Reviewer', 'Writer']);
});

test('normalizeAgents: a malformed file degrades to an empty list, never throws', () => {
  assert.deepEqual(normalizeAgents(null).agents, []);
  assert.deepEqual(normalizeAgents('nope').agents, []);
  assert.deepEqual(normalizeAgents({ agents: 'nope' }).agents, []);
});

test('assertWritableAgents: rejects empty, duplicate and reserved entries', () => {
  assert.throws(() => assertWritableAgents(null), /bad_agents/);
  assert.throws(() => assertWritableAgents({ agents: [{ id: 'a', name: '  ', prompt: '' }] }), /name_required/);
  assert.throws(
    () => assertWritableAgents({ agents: [{ id: 'a', name: 'X' }, { id: 'b', name: 'x' }] }),
    /duplicate_name/
  );
  assert.throws(
    () => assertWritableAgents({ agents: [{ id: 'a', name: 'X' }, { id: 'a', name: 'Y' }] }),
    /duplicate_id/
  );
  assert.throws(() => assertWritableAgents({ agents: [{ id: BUILTIN_ID, name: 'X' }] }), /reserved_id/);
  assert.doesNotThrow(() => assertWritableAgents({ agents: [{ id: 'a', name: 'X' }, { id: 'b', name: 'Y' }] }));
});

test('saveAgents/loadAgents round-trip keeps revision monotonic', () => {
  const paths = createPaths(tmpHome());
  const first = saveAgents(paths, { agents: [{ id: 'a', name: 'One', prompt: 'hello' }] });
  assert.equal(first.revision, 1);
  const second = saveAgents(paths, { agents: [{ id: 'a', name: 'One', prompt: 'changed' }] }, 1);
  assert.equal(second.revision, 2);
  const loaded = loadAgents(paths);
  assert.equal(loaded.agents[0].prompt, 'changed');
  assert.equal(loaded.revision, 2);
});

test('saveAgents: a stale expectedRevision is a 409, never a silent overwrite', () => {
  const paths = createPaths(tmpHome());
  saveAgents(paths, { agents: [{ id: 'a', name: 'One', prompt: 'x' }] });
  assert.throws(
    () => saveAgents(paths, { agents: [{ id: 'b', name: 'Two', prompt: 'y' }] }, 99),
    /revision_conflict/
  );
});

test('promptFor: builtin and unknown ids inject nothing', () => {
  const file = { agents: [{ id: 'a', name: 'One', prompt: 'hello' }] };
  assert.equal(promptFor(file, BUILTIN_ID), '');
  assert.equal(promptFor(file, 'missing'), '');
  assert.equal(promptFor(file, ''), '');
  assert.equal(promptFor(file, 'a'), 'hello');
});

/* ---------------- selection ---------------- */

test('selection: bySession and the global active survive a round-trip', () => {
  const paths = createPaths(tmpHome());
  const saved = saveSelection(paths, { bySession: { s1: 'a' }, active: 'b' });
  assert.equal(saved.revision, 1);
  const loaded = loadSelection(paths);
  assert.deepEqual(loaded.bySession, { s1: 'a' });
  assert.equal(loaded.active, 'b');
});

test('normalizeSelection: caps the map and drops non-string values', () => {
  const bySession = {};
  for (let i = 0; i < 1200; i += 1) bySession['s' + i] = 'agent';
  bySession['broken'] = 42;
  const out = normalizeSelection({ bySession });
  const keys = Object.keys(out.bySession);
  assert.equal(keys.length, 1000);
  assert.equal(keys.includes('broken'), false);
  assert.equal(keys.includes('s1199'), true);
  assert.equal(keys.includes('s0'), false);
});

/* ---------------- routes ---------------- */

function routes() {
  const paths = createPaths(tmpHome());
  paths.ensure();
  return { paths, handler: createHandler({ paths, localeDir: path.resolve('locale') }) };
}

test('isSameOrigin: allows same-origin and header-less requests', () => {
  assert.equal(isSameOrigin({ headers: {} }), true);
  assert.equal(isSameOrigin({ headers: { origin: 'http://localhost:1', host: 'localhost:1' } }), true);
  assert.equal(isSameOrigin({ headers: { origin: 'http://evil', host: 'localhost:1' } }), false);
  assert.equal(isSameOrigin({ headers: { 'sec-fetch-site': 'cross-site' } }), false);
});

test('GET /health reports the plugin and its route table', async () => {
  const { handler } = routes();
  const res = await call(handler, { url: ROUTE_PREFIX + '/health' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.package, PACKAGE_ID);
  assert.equal(res.body.version, VERSION);
  assert.ok(res.body.routes.includes('/agents'));
});

test('cross-origin is rejected before any route logic', async () => {
  const { handler } = routes();
  const res = await call(handler, {
    url: ROUTE_PREFIX + '/agents',
    headers: { origin: 'http://evil.example', host: 'localhost:1' }
  });
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.error, 'cross_origin');
});

test('unknown path and wrong method return the documented codes', async () => {
  const { handler } = routes();
  assert.equal((await call(handler, { url: ROUTE_PREFIX + '/nope' })).statusCode, 404);
  assert.equal((await call(handler, { url: ROUTE_PREFIX + '/health', method: 'POST' })).statusCode, 405);
});

test('POST body validation: content-type, malformed json, missing body', async () => {
  const { handler } = routes();
  const url = ROUTE_PREFIX + '/agents';

  const wrongType = await call(handler, { url, method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(wrongType.statusCode, 415);

  const badJson = await call(handler, { url, method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(badJson.statusCode, 400);

  const empty = await call(handler, { url, method: 'POST', headers: { 'content-type': 'application/json' }, body: '' });
  assert.equal(empty.statusCode, 400);
});

test('agents round-trip through the bridge with revision', async () => {
  const { handler } = routes();
  const created = await call(handler, {
    url: ROUTE_PREFIX + '/agents',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agents: [{ id: 'a', name: 'One', prompt: 'hello' }] })
  });
  assert.equal(created.statusCode, 200);
  assert.equal(created.body.agents[0].id, BUILTIN_ID);
  assert.equal(created.body.agents.length, 2);
  assert.equal(created.body.revision, 1);

  const listed = await call(handler, { url: ROUTE_PREFIX + '/agents' });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.body.agents[1].name, 'One');
  assert.equal(listed.body.revision, 1);
});

test('agents POST: a duplicate name is a 409 with a usable code', async () => {
  const { handler } = routes();
  const res = await call(handler, {
    url: ROUTE_PREFIX + '/agents',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agents: [{ id: 'a', name: 'X', prompt: '' }, { id: 'b', name: 'x', prompt: '' }] })
  });
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error, 'duplicate_name');
});

test('selection round-trip through the bridge', async () => {
  const { handler } = routes();
  const saved = await call(handler, {
    url: ROUTE_PREFIX + '/selection',
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ bySession: { s1: 'a' }, active: 'a' })
  });
  assert.equal(saved.statusCode, 200);
  assert.equal(saved.body.bySession.s1, 'a');
  assert.equal(saved.body.active, 'a');

  const listed = await call(handler, { url: ROUTE_PREFIX + '/selection' });
  assert.equal(listed.body.bySession.s1, 'a');
});

test('GET /i18n serves the requested locale', async () => {
  const { handler } = routes();
  const zh = await call(handler, { url: ROUTE_PREFIX + '/i18n?lang=zh' });
  assert.equal(zh.statusCode, 200);
  assert.equal(zh.body.lang, 'zh');
  assert.equal(zh.body.data['plugin.name'], '智能体');

  const fallback = await call(handler, { url: ROUTE_PREFIX + '/i18n?lang=../../etc/passwd' });
  assert.equal(fallback.body.lang, 'zh');
});

test('POST /purge removes our files and reports relative names only', async () => {
  const { handler, paths } = routes();
  saveAgents(paths, { agents: [{ id: 'a', name: 'One', prompt: '' }] });
  saveSelection(paths, { bySession: {}, active: '' });

  const res = await call(handler, { url: ROUTE_PREFIX + '/purge', method: 'POST' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.removed.sort(), ['agents.json', 'selection.json']);
  assert.equal(fs.existsSync(paths.file('agents.json')), false);
});

/* ---------------- prompt section ---------------- */

test('SECTION_NAME is private and cannot collide with the host or a neighbour', () => {
  assert.equal(SECTION_NAME, 'agent-cards:persona');
  assert.notEqual(SECTION_NAME, 'soul:persona');
  assert.notEqual(SECTION_NAME, 'deployment:persona-prefix');
  assert.notEqual(SECTION_NAME, 'soul:memory');
});

function seedPersona() {
  const paths = createPaths(tmpHome());
  saveAgents(paths, { agents: [{ id: 'a', name: 'Reviewer', prompt: 'You review code strictly.' }] });
  setPaths(paths);
  return paths;
}

function assembly(session) {
  return { agent: { session } };
}

test('renderPersona: a session choice wins over the global default', () => {
  const paths = seedPersona();
  saveSelection(paths, { bySession: { s1: 'a' }, active: '' });
  setPaths(paths);
  assert.equal(renderPersona(assembly({ id: 's1', header: {} })), 'You review code strictly.');
  assert.equal(renderPersona(assembly({ id: 's2', header: {} })), '');
});

test('renderPersona: the global default covers a session with no choice', () => {
  const paths = seedPersona();
  saveSelection(paths, { bySession: {}, active: 'a' });
  setPaths(paths);
  assert.equal(renderPersona(assembly({ id: 's9', header: {} })), 'You review code strictly.');
});

test('renderPersona: a delegated child never inherits the persona', () => {
  const paths = seedPersona();
  saveSelection(paths, { bySession: { s1: 'a' }, active: 'a' });
  setPaths(paths);
  assert.equal(renderPersona(assembly({ id: 's1', header: { origin: 'subagent' } })), '');
});

test('renderPersona: missing agent, missing session and unknown ids inject nothing', () => {
  const paths = seedPersona();
  saveSelection(paths, { bySession: { s1: 'ghost' }, active: '' });
  setPaths(paths);
  assert.equal(renderPersona({}), '');
  assert.equal(renderPersona({ agent: {} }), '');
  assert.equal(renderPersona(assembly({ id: 's1', header: {} })), '');
});

test('renderPersona: a corrupt store never throws into a turn', () => {
  const paths = createPaths(tmpHome());
  paths.ensure();
  writeJsonAtomic(paths.file('agents.json'), { not: 'an array' });
  writeJsonAtomic(paths.file('selection.json'), { bySession: { s1: 'a' }, active: 'a' });
  setPaths(paths);
  assert.equal(renderPersona(assembly({ id: 's1', header: {} })), '');
});
