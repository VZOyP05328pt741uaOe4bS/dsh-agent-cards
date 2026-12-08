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
  assert.equal(moduleExports.BUILD, '0.1.2');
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
