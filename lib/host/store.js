import fs from 'node:fs';
import path from 'node:path';

export const AGENTS_VERSION = 1;
export const SELECTION_VERSION = 1;

/* The builtin entry is a constant, not a stored row: it can never be edited or
 * deleted, and selecting it means "inject nothing", which is the same state as
 * a fresh install. Keeping it out of agents.json means a user can never end up
 * with zero choices or a rename that silently changes behaviour. */
export const BUILTIN_ID = 'builtin:default';

export const MAX_AGENTS = 100;
export const MAX_SESSIONS = 1000;
export const NAME_MAX = 64;
export const PROMPT_MAX = 20000;

function isPlain(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function fail(status, code) {
  return Object.assign(new Error(code), { status, code });
}

/** Single-line text: control characters collapse to spaces, then trim + cap. */
export function cleanText(value, limit) {
  if (typeof value !== 'string') return '';
  const trimmed = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return trimmed.length > limit ? trimmed.slice(0, limit) : trimmed;
}

/** Multi-line prompt: keep newlines, drop only the unusable control bytes. */
export function cleanPrompt(value) {
  if (typeof value !== 'string') return '';
  const normalised = value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  return normalised.length > PROMPT_MAX ? normalised.slice(0, PROMPT_MAX) : normalised;
}

export function readJson(file, fallback) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return fallback;
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

/** Atomic replace: write a unique sibling temp file, then rename. */
export function writeJsonAtomic(file, value) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(
    dir,
    `.${path.basename(file)}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const data = `${JSON.stringify(value, null, 2)}\n`;
  try {
    fs.writeFileSync(tmp, data, { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // best effort cleanup
    }
  }
}

/** Optimistic concurrency: a stale expectedRevision is a 409, never a merge. */
export function withRevision(file, next, expectedRevision) {
  const current = readJson(file, null);
  const revision = current && typeof current.revision === 'number' ? current.revision : 0;
  if (typeof expectedRevision === 'number' && expectedRevision !== revision) {
    throw fail(409, 'revision_conflict');
  }
  const produced = typeof next === 'function' ? next(current) : next;
  if (!isPlain(produced)) throw fail(400, 'bad_json');
  const value = { ...produced, revision: revision + 1 };
  writeJsonAtomic(file, value);
  return value.revision;
}

/* ---------------- agents ---------------- */

export function defaultAgents() {
  return { version: AGENTS_VERSION, revision: 0, agents: [] };
}

export function builtinAgent() {
  return { id: BUILTIN_ID, name: '', prompt: '', builtin: true, order: -1 };
}

/**
 * Shape the file for reading. Duplicate ids and names are dropped here instead
 * of throwing, because a file edited by hand must not brick the plugin; the
 * write path rejects them first so this path only ever sees good data.
 */
export function normalizeAgents(raw) {
  const base = defaultAgents();
  if (!isPlain(raw)) return base;

  const agents = [];
  const seenIds = new Set();
  const seenNames = new Set();
  const list = Array.isArray(raw.agents) ? raw.agents : [];

  for (const entry of list) {
    if (!isPlain(entry)) continue;
    const id = cleanText(entry.id, 64);
    if (!id || id === BUILTIN_ID || seenIds.has(id)) continue;
    const name = cleanText(entry.name, NAME_MAX);
    if (!name) continue;
    const nameKey = name.toLowerCase();
    if (seenNames.has(nameKey)) continue;
    seenIds.add(id);
    seenNames.add(nameKey);
    const createdAt = Number.isFinite(entry.createdAt) ? entry.createdAt : Date.now();
    agents.push({
      id,
      name,
      prompt: cleanPrompt(entry.prompt),
      order: Number.isFinite(entry.order) ? Math.trunc(entry.order) : agents.length,
      createdAt,
      updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : createdAt
    });
    if (agents.length >= MAX_AGENTS) break;
  }

  return {
    version: AGENTS_VERSION,
    revision: Number.isFinite(raw.revision) ? raw.revision : 0,
    agents
  };
}

/** Reject a payload before it reaches disk, so the client gets a clear reason. */
export function assertWritableAgents(raw) {
  if (!isPlain(raw) || !Array.isArray(raw.agents)) throw fail(400, 'bad_agents');
  if (raw.agents.length > MAX_AGENTS) throw fail(400, 'too_many_agents');

  const ids = new Set();
  const names = new Set();
  for (const entry of raw.agents) {
    if (!isPlain(entry)) throw fail(400, 'bad_agents');

    const id = cleanText(entry.id, 64);
    if (!id) throw fail(400, 'id_required');
    if (id === BUILTIN_ID) throw fail(400, 'reserved_id');
    if (ids.has(id)) throw fail(409, 'duplicate_id');
    ids.add(id);

    const name = cleanText(entry.name, NAME_MAX);
    if (!name) throw fail(400, 'name_required');
    const nameKey = name.toLowerCase();
    if (names.has(nameKey)) throw fail(409, 'duplicate_name');
    names.add(nameKey);
  }
}

export function loadAgents(paths) {
  return normalizeAgents(readJson(paths.file('agents.json'), null));
}

export function saveAgents(paths, next, expectedRevision) {
  assertWritableAgents(next);
  const file = paths.file('agents.json');
  const revision = withRevision(file, (current) => {
    const normalized = normalizeAgents(next);
    const shaped = { version: AGENTS_VERSION, agents: normalized.agents };
    if (isPlain(current) && typeof current.revision === 'number') shaped.revision = current.revision;
    return shaped;
  }, expectedRevision);
  return { revision, data: loadAgents(paths) };
}

/* ---------------- selection ---------------- */

export function defaultSelection() {
  return { version: SELECTION_VERSION, revision: 0, bySession: {}, active: '' };
}

export function normalizeSelection(raw) {
  const base = defaultSelection();
  if (!isPlain(raw)) return base;

  const incoming = isPlain(raw.bySession) ? raw.bySession : {};

  // Validate first, then cap, so a malformed entry can never consume one of the
  // slots that a valid session would otherwise have kept.
  const pairs = [];
  for (const key of Object.keys(incoming)) {
    if (!key || key.length > 128) continue;
    const value = incoming[key];
    if (typeof value !== 'string' || !value || value.length > 64) continue;
    pairs.push([key, value]);
  }
  // Insertion order is the only age signal the JSON keeps, so when the map
  // outgrows its cap the newest entries survive and stale sessions fall away.
  // A stale entry is harmless anyway: an unknown id renders nothing.
  const kept = pairs.slice(-MAX_SESSIONS);

  const bySession = {};
  for (const [key, value] of kept) bySession[key] = value;

  // `active` is the fallback for a session that has not chosen anything yet:
  // a new conversation inherits it, an explicit per-session choice overrides it.
  const active = typeof raw.active === 'string' && raw.active.length <= 64 ? raw.active : '';

  return {
    version: SELECTION_VERSION,
    revision: Number.isFinite(raw.revision) ? raw.revision : 0,
    bySession,
    active
  };
}

export function loadSelection(paths) {
  return normalizeSelection(readJson(paths.file('selection.json'), null));
}

export function saveSelection(paths, next, expectedRevision) {
  if (!isPlain(next)) throw fail(400, 'bad_selection');
  const file = paths.file('selection.json');
  const revision = withRevision(file, (current) => {
    const normalized = normalizeSelection(next);
    const shaped = { version: SELECTION_VERSION, bySession: normalized.bySession, active: normalized.active };
    if (isPlain(current) && typeof current.revision === 'number') shaped.revision = current.revision;
    return shaped;
  }, expectedRevision);
  return { revision, data: loadSelection(paths) };
}

/** The prompt to inject for one agent id, or '' when nothing should be added. */
export function promptFor(agentsFile, agentId) {
  if (!agentId || agentId === BUILTIN_ID) return '';
  const card = agentsFile.agents.find((entry) => entry.id === agentId);
  return card ? card.prompt : '';
}
