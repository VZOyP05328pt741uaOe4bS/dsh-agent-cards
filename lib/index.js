import fs from 'node:fs';

import { PACKAGE_ID, paths as defaultPaths, createPaths } from './host/paths.js';
import { registerRoutes } from './host/routes.js';
import { loadAgents, loadSelection, promptFor } from './host/store.js';

export const name = PACKAGE_ID;

/* Private to this plugin. A duplicate section name makes the host throw, so this
 * string must never match a builtin (`deployment:persona-prefix`, `plan:policy`)
 * or a neighbour (`soul:persona`, `soul:memory`). */
export const SECTION_NAME = 'agent-cards:persona';
/* Ahead of the builtin persona prefix but behind nothing else that matters: a
 * small positive order keeps us as a distinct, early section without trying to
 * outrank the host's own composition rules. */
export const SECTION_ORDER = 0.05;

/* mtime+size keyed cache. An assembly runs on every turn, and re-reading two
 * small JSON files each time is avoidable. The size is part of the key so an
 * edit within the same millisecond still invalidates. */
let agentsCache = { key: null, value: null };
let selectionCache = { key: null, value: null };
let activePaths = defaultPaths;

export function setPaths(paths) {
  activePaths = paths;
  agentsCache = { key: null, value: null };
  selectionCache = { key: null, value: null };
}

function fileKey(file) {
  try {
    const stat = fs.statSync(file);
    return `${stat.mtimeMs}:${stat.size}`;
  } catch {
    return 'missing';
  }
}

function cached(file, slot, loader) {
  const key = fileKey(file);
  if (slot.key === key && slot.value) return slot.value;
  slot.key = key;
  slot.value = loader();
  return slot.value;
}

export function readAgentsCached(paths = activePaths) {
  return cached(paths.file('agents.json'), agentsCache, () => loadAgents(paths));
}

export function readSelectionCached(paths = activePaths) {
  return cached(paths.file('selection.json'), selectionCache, () => loadSelection(paths));
}

/**
 * Resolve the persona text for one assembly, or '' when nothing is injected.
 *
 * Precedence is what the user sees in the picker: an explicit per-conversation
 * choice, then the global default, then nothing.
 *
 * `agent.session.id` identifies the conversation. `agent.session.header.origin`
 * being `subagent` marks a delegated child: it must not inherit the parent's
 * persona by default, or every small subtask would be rewritten in the parent's
 * voice and cost tokens for no benefit.
 */
export function renderPersona(assembly) {
  try {
    const agent = assembly && assembly.agent;
    if (!agent) return '';
    const session = agent.session;
    if (!session || typeof session !== 'object') return '';

    const origin = session.header && session.header.origin;
    if (origin === 'subagent') return '';

    const sid = typeof session.id === 'string' ? session.id : '';
    const selection = readSelectionCached();
    const chosen = (sid && selection.bySession[sid]) || selection.active || '';
    if (!chosen) return '';

    return promptFor(readAgentsCached(), chosen);
  } catch {
    /* A persona must never break a turn: every failure means "inject nothing". */
    return '';
  }
}

/**
 * Host half. Capability-guarded throughout: a missing service must never bubble
 * an exception into the DSH startup sequence.
 */
export function apply(ctx) {
  try {
    const paths = createPaths(process.env.DSH_AGENT_CARDS_HOME || undefined);
    try {
      paths.ensure();
    } catch {
      /* read-only home: routes still serve and simply report empty data */
    }
    setPaths(paths);

    if (!ctx || typeof ctx.inject !== 'function') {
      console.warn(`[${PACKAGE_ID}] host init skipped: ctx.inject unavailable`);
      return;
    }

    ctx.inject(['webServer'], (sctx) => {
      if (!sctx || typeof sctx.effect !== 'function' || !sctx.webServer) {
        console.warn(`[${PACKAGE_ID}] host init skipped: webServer service unavailable`);
        return;
      }
      sctx.effect(() => registerRoutes(sctx.webServer, { paths }));
    });

    ctx.inject(['systemPrompt'], (sctx) => {
      if (!sctx || typeof sctx.effect !== 'function' || !sctx.systemPrompt) {
        console.warn(`[${PACKAGE_ID}] persona section skipped: systemPrompt service unavailable`);
        return;
      }
      sctx.effect(() => {
        /* Three rules this section lives by, each one a conflict avoided:
         *  - `name` is private: a duplicate registration throws at startup;
         *  - `complete` is never set: two effective complete sections make
         *    assembly fail, and the memory plugin can set it from its config;
         *  - `interpolate` is off: a user prompt may contain literal `{{...}}`,
         *    which the renderer would treat as an unresolved variable and throw
         *    on. Persona text is prose, never a template. */
        const dispose = sctx.systemPrompt.section({
          name: SECTION_NAME,
          order: SECTION_ORDER,
          interpolate: false,
          text: renderPersona
        });
        return () => {
          if (typeof dispose === 'function') dispose();
        };
      });
    });
  } catch (err) {
    console.warn(`[${PACKAGE_ID}] host init skipped:`, err && err.message);
  }
}
