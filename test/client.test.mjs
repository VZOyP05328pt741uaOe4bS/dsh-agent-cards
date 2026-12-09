import { test } from 'node:test';
import assert from 'node:assert/strict';

/* The client bundle is a browser module: it talks to `window.__ModuleLoader__`
 * and grabs React from the host module table. Both are stubbed here so the
 * registration path can be exercised without a browser. */

const captured = {};

globalThis.window = {
  __ModuleLoader__: {
    load(spec) {
      captured.spec = spec;
    }
  },
  innerHeight: 800,
  addEventListener() {},
  removeEventListener() {}
};

globalThis.document = {
  head: { appendChild() {} },
  getElementById() {
    return null;
  },
  createElement() {
    return { id: '', textContent: '' };
  },
  addEventListener() {},
  removeEventListener() {}
};

globalThis.fetch = async () => ({
  ok: true,
  status: 200,
  json: async () => ({ ok: true })
});

await import('../lib/client.js');

const fakeReact = {
  createElement: () => null,
  useState: () => [null, () => {}],
  useRef: () => ({ current: null }),
  useEffect: () => {},
  useCallback: (fn) => fn
};

const moduleExports = captured.spec.factory((name) => (name === 'react' ? fakeReact : {}));

test('client module loads under the package id', () => {
  assert.equal(captured.spec.id, 'dsh-agent-cards');
  assert.equal(typeof moduleExports.apply, 'function');
  assert.equal(moduleExports.BUILD, '0.1.3');
});

/* The rest of the harness stubs React, so the component tree cannot be
 * rendered here. These source-level checks pin the UI contract instead: the
 * DSH-style tokens, the per-row settings/delete actions, and edit support. */

import { readFileSync } from 'node:fs';
const clientSource = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

test('control styles use DSH design tokens with Canvas fallbacks', () => {
  for (const token of [
    '--dsw-radius-sm',
    '--dsw-alias-interactive-bg-hover',
    '--dsw-alias-label-primary',
    '--dsw-specific-menu',
    '--dsw-elevation-prominent'
  ]) {
    assert.ok(clientSource.includes(token), `missing DSH token ${token}`);
  }
  assert.ok(clientSource.includes('Canvas'));
  assert.ok(clientSource.includes('CanvasText'));
});

test('trigger button carries a chevron affordance', () => {
  assert.ok(clientSource.includes('dac-chevron'));
  assert.ok(clientSource.includes("'M7 10l5 5 5-5'"));
});

test('each agent row exposes an edit and a delete icon action', () => {
  assert.ok(clientSource.includes("'list.edit'"));
  assert.ok(clientSource.includes("'list.delete'"));
  assert.ok(clientSource.includes('ICON_EDIT'));
  assert.ok(clientSource.includes('ICON_DELETE'));
  assert.ok(clientSource.includes('openEditor(entry)'));
  assert.ok(clientSource.includes('setConfirmId(entry.id)'));
});

test('editor supports editing an existing agent by name and prompt', () => {
  assert.ok(clientSource.includes("'action.edit'"));
  assert.ok(clientSource.includes('initialName'));
  assert.ok(clientSource.includes('initialPrompt'));
  assert.ok(clientSource.includes('entry.id !== editing.id'));
  assert.ok(clientSource.includes("key: 'c', cx: '12'"));
});

test('delete asks for confirmation before calling onDelete', () => {
  assert.ok(clientSource.includes("'action.confirmDelete'"));
  assert.ok(clientSource.includes("replace('{name}', entry.name)"));
  assert.ok(clientSource.includes('function remove(entry)'));
});

test('popover flips between upward and downward placement', () => {
  assert.ok(clientSource.includes('spaceAbove'));
  assert.ok(clientSource.includes('spaceBelow'));
  assert.ok(clientSource.includes("top: Math.round(rect.bottom + gap) + 'px'"));
  assert.ok(clientSource.includes("bottom: Math.max(8, Math.round(vh - rect.top + gap)) + 'px'"));
});

test('the client declares its slots dependency so apply runs against a resolved service', () => {
  assert.deepEqual(moduleExports.inject, ['slots']);
});

test('apply degrades to a no-op without a context', () => {
  assert.doesNotThrow(() => moduleExports.apply(undefined));
  assert.doesNotThrow(() => moduleExports.apply({}));
});

test('apply registers the composer seat and the hero seat', () => {
  const seats = [];
  const registrations = [];
  const slots = {
    inject(name, factory) {
      seats.push(name);
      factory();
      return () => {};
    },
    register(spec) {
      registrations.push(spec);
      return () => {};
    }
  };

  moduleExports.apply({ slots });

  assert.deepEqual(seats, ['conversation.input.left', 'conversation.hero.options']);
  assert.equal(registrations.length, 2);
  for (const spec of registrations) {
    // A `list` seat rejects `key`: the host validates `options.id`.
    assert.equal(spec.key, undefined);
    assert.ok(String(spec.id).startsWith('dsh-agent-cards'));
    assert.equal(typeof spec.order, 'number');
  }
});

test('the seat id is unique per seat, so two seats cannot overwrite each other', () => {
  const ids = [];
  const slots = {
    inject(name, factory) {
      factory();
      return () => {};
    },
    register(spec) {
      ids.push(spec.id);
      return () => {};
    }
  };
  moduleExports.apply({ slots });
  assert.equal(new Set(ids).size, ids.length);
});

test('a missing slots service does not throw', () => {
  assert.doesNotThrow(() => moduleExports.apply({ slots: null }));
  assert.doesNotThrow(() => moduleExports.apply({ slots: { inject: 'not-a-function' } }));
});

test('apply prefers the scoped context handed to ctx.inject over a pending ctx.slots proxy', () => {
  const seats = [];
  const scoped = {
    inject(name, factory) {
      seats.push(name);
      factory();
      return () => {};
    },
    register() {
      return () => {};
    }
  };
  // A pending proxy answers every property with a function, so the immediate
  // path looks usable but silently registers nothing.
  const pending = { inject: () => undefined, register: () => undefined };
  const ctx = {
    slots: pending,
    inject(_deps, callback) {
      callback({ slots: scoped });
      return () => {};
    }
  };

  moduleExports.apply(ctx);

  assert.deepEqual(seats, ['conversation.input.left', 'conversation.hero.options']);
});
