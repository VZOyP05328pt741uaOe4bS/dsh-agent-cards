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
  assert.equal(moduleExports.BUILD, '0.1.7');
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

test('each agent row exposes boxed "设置" and "删除" text actions', () => {
  assert.ok(clientSource.includes("'list.edit'"));
  assert.ok(clientSource.includes("'list.delete'"));
  /* Boxed text chips, not icon-only glyphs (the blank-square regression). */
  assert.ok(clientSource.includes('dac-chipbtn'));
  assert.ok(clientSource.includes("}, t('list.edit'))"));
  assert.ok(clientSource.includes("}, t('list.delete'))"));
  assert.equal(clientSource.includes('ICON_EDIT'), false);
  assert.equal(clientSource.includes('dac-iconbtn'), false);
  assert.ok(clientSource.includes('openEditor(entry)'));
  assert.ok(clientSource.includes('setConfirmId(entry.id)'));
});

test('the list header no longer renders the hint paragraph', () => {
  assert.equal(/h\('div',\s*\{\s*className:\s*'dac-hint'/.test(clientSource), false);
  assert.equal(clientSource.includes('dac-hint'), false);
});

test('popover keeps an equal left/right gutter that host button rules cannot widen', () => {
  /* Symmetric panel padding: 6px on every side, rows inherit it via width:100%. */
  assert.ok(clientSource.includes('flex-direction:column;padding:6px;border:0;'));
  /* Every rule is scoped so a host `button`/`input` rule of equal specificity
   * cannot add padding to a chip and push the row past the panel padding. */
  assert.ok(clientSource.includes('.dac-pop .dac-chipbtn{'));
  assert.ok(clientSource.includes('.dac-pop .dac-item{'));
  assert.ok(clientSource.includes('.dac-pop .dac-new{'));
  assert.ok(clientSource.includes('.dac-root .dac-btn{'));
  assert.ok(clientSource.includes('appearance:none;-webkit-appearance:none'));
  assert.ok(clientSource.includes('background-color:transparent'));
  /* Chips keep their intrinsic width; only the name is allowed to shrink. */
  assert.ok(clientSource.includes('.dac-pop .dac-item-actions{display:inline-flex;flex:0 0 auto'));
  assert.ok(clientSource.includes('.dac-pop .dac-item-name{flex:1 1 auto;min-width:0;overflow:hidden'));
});

test('a long agent name truncates and reveals the full name on hover', () => {
  assert.ok(/className: 'dac-item-name', title: entry\.name/.test(clientSource));
  assert.ok(clientSource.includes('text-overflow:ellipsis;white-space:nowrap'));
});

test('popover portals to a body-level layer so the seat transform cannot offset it', () => {
  /* DSH 0.3.0 marks the composer seat `will-change: transform`, making it the
   * containing block for fixed descendants; a fixed popover left inside the
   * seat moves by the seat's origin. Portaling to body restores viewport math. */
  assert.ok(clientSource.includes("require('react-dom')"));
  assert.ok(clientSource.includes("typeof ReactDOM.createPortal === 'function'"));
  assert.ok(clientSource.includes("el.className = 'dac-layer'"));
  /* The fixed layer is its own stacking context; without a z-index the
   * composer paints over the popover. */
  assert.ok(clientSource.includes('z-index:2147483000;'));
  assert.ok(clientSource.includes('document.body.appendChild(el)'));
  assert.ok(clientSource.includes('createPortal(popover, layer)'));
  assert.ok(clientSource.includes('layer.parentNode.removeChild(layer)'));
  /* Second choice: the host root's useDocumentPortal prop; last resort keeps
   * the previous in-place rendering. */
  assert.ok(clientSource.includes('props.useDocumentPortal'));
  assert.ok(clientSource.includes('h(hostPortal, null, popover)'));
});

test('editor supports editing an existing agent by name and prompt', () => {
  assert.ok(clientSource.includes("'action.edit'"));
  assert.ok(clientSource.includes('initialName'));
  assert.ok(clientSource.includes('initialPrompt'));
  assert.ok(clientSource.includes('entry.id !== editing.id'));
  assert.ok(clientSource.includes("key: 'c', cx: '12'"));
});

test('delete asks for confirmation before calling onDelete', () => {
  /* The confirm state swaps the row actions for 取消 / 确定 chips and only the
   * explicit 确定 runs remove(); the plain delete click just arms the state. */
  assert.ok(clientSource.includes('function remove(entry)'));
  assert.ok(clientSource.includes('setConfirmId(entry.id)'));
  assert.ok(clientSource.includes("t('action.confirm')"));
  assert.ok(clientSource.includes("t('action.cancel')"));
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
