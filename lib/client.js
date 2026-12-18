/* dsh-agent-cards · browser half
 *
 * Single file on purpose: the host publishes the client bundle from this file's
 * mtime/size, so a second front-end file would never be shipped.
 *
 * Conflict rules baked into this file:
 *  - React comes from the host module table via require('react'). Never bundle a
 *    second copy and never load one from a CDN.
 *  - Every CSS class is prefixed `dac-` and every rule is scoped under one of our
 *    own roots, so the host's hashed class names cannot be hit.
 *  - The seat key is the package name, which no other plugin uses.
 */
window.__ModuleLoader__.load({
  id: 'dsh-agent-cards',
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var React = require('react');
    var h = React.createElement;

    /* DSH 0.3.0 marks the composer seat `will-change: transform`, which makes
     * the seat the containing block for position:fixed descendants: an
     * in-place popover gets offset by the seat's own origin. The host's own
     * menus portal to the document body for the same reason. Use react-dom's
     * portal when the module table exposes it, fall back to in-place rendering
     * otherwise (older DSH builds where fixed already resolves to the viewport). */
    var ReactDOM = null;
    try { ReactDOM = require('react-dom'); } catch (err) { ReactDOM = null; }
    var createPortal = ReactDOM && typeof ReactDOM.createPortal === 'function'
      ? ReactDOM.createPortal
      : null;

    var PACKAGE_ID = 'dsh-agent-cards';
    var BRIDGE = '/api/dsh-agent-cards';
    var BUILD = '0.1.7';

    var SEAT_COMPOSER = 'conversation.input.left';
    var SEAT_HERO = 'conversation.hero.options';
    var SEAT_KEY = PACKAGE_ID;
    var SEAT_ORDER = 10;

    var BUILTIN_ID = 'builtin:default';
    var STYLE_ID = PACKAGE_ID + '-styles';

    /* ---------------- i18n ---------------- */

    var MESSAGES = {
      zh: {
        'btn.title': '智能体',
        'btn.label': '智能体',
        'popover.title': '智能体',
        'popover.hint': '与系统「智能体预设」不同，这里管理的是对话身份（名称 + 提示词）。',
        'list.default': '默认',
        'list.empty': '还没有自定义智能体',
        'list.current': '当前使用',
        'list.delete': '删除',
        'list.edit': '设置',
        'action.new': '新增智能体',
        'action.edit': '编辑智能体',
        'action.save': '保存',
        'action.cancel': '取消',
        'action.back': '返回',
        'action.confirm': '确定',
        'action.confirmDelete': '确定删除「{name}」吗？',
        'form.name': '名称',
        'form.namePlaceholder': '例如：代码审阅',
        'form.prompt': '提示词 / 身份卡',
        'form.promptPlaceholder': '描述这个智能体是谁、如何回答。这段文字会加入每轮对话的系统提示词。',
        'form.required': '名称和提示词都不能为空',
        'form.duplicate': '已存在同名智能体',
        'state.loading': '加载中…',
        'state.error': '加载失败',
        'state.retry': '重试',
        'state.saving': '保存中…'
      },
      en: {
        'btn.title': 'Agent',
        'btn.label': 'Agent',
        'popover.title': 'Agents',
        'popover.hint': 'Different from the system "agent presets": these are conversation identities (a name and a prompt).',
        'list.default': 'Default',
        'list.empty': 'No custom agents yet',
        'list.current': 'In use',
        'list.delete': 'Delete',
        'list.edit': 'Settings',
        'action.new': 'New agent',
        'action.edit': 'Edit agent',
        'action.save': 'Save',
        'action.cancel': 'Cancel',
        'action.back': 'Back',
        'action.confirm': 'Confirm',
        'action.confirmDelete': 'Delete "{name}"?',
        'form.name': 'Name',
        'form.namePlaceholder': 'e.g. Code reviewer',
        'form.prompt': 'Prompt / persona',
        'form.promptPlaceholder': 'Describe who this agent is and how it answers. This text is added to the system prompt of every turn.',
        'form.required': 'Name and prompt are both required',
        'form.duplicate': 'An agent with this name already exists',
        'state.loading': 'Loading…',
        'state.error': 'Failed to load',
        'state.retry': 'Retry',
        'state.saving': 'Saving…'
      }
    };

    function detectLocale() {
      try {
        var lang = (typeof navigator !== 'undefined' && (navigator.language || navigator.userLanguage)) || '';
        return String(lang).toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
      } catch (err) {
        return 'zh';
      }
    }

    var LOCALE = detectLocale();

    function t(key) {
      var table = MESSAGES[LOCALE] || MESSAGES.zh;
      if (table[key] !== undefined) return table[key];
      if (MESSAGES.zh[key] !== undefined) return MESSAGES.zh[key];
      return key;
    }

    /* ---------------- styles ---------------- */

    /* Style contract: mirror DSH's native agent-preset seat (`.seat`) and menu
     * (`.menu` / `.item`) using the host's `--dsw-*` design tokens. Every token
     * has a Canvas/CanvasText fallback so the control still renders outside the
     * host (tests, previews) and survives a token rename. No host class names
     * are touched — all rules stay scoped under our own `dac-` roots. */
    var CSS = [
      '.dac-root{position:relative;display:inline-flex;align-items:center;min-width:0}',
      /* The host shell ships global `button`/`input` rules. Every rule below is
       * scoped under .dac-root/.dac-pop so an equal-specificity host rule can
       * never add padding to a chip and push the row past the popover padding. */
      /* Geometry mirrors the host permission chip (PermissionSelect .trigger):
       * 28px tall, radius-sm, secondary ink, no border, hover fill only. */
      '.dac-root .dac-btn{display:inline-flex;align-items:center;gap:4px;height:28px;max-width:220px;padding:0 4px 0 8px;',
      'margin:0;appearance:none;-webkit-appearance:none;background-color:transparent;background-image:none;',
      'border:0;border-radius:var(--dsw-radius-sm,6px);outline:none;',
      'color:var(--dsw-alias-label-secondary,CanvasText);font:inherit;font-size:13px;line-height:20px;font-weight:500;',
      'white-space:nowrap;cursor:pointer;min-width:0}',
      '.dac-root .dac-btn:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}',
      '@media (hover:hover){.dac-root .dac-btn:not(:disabled):hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}}',
      '.dac-root .dac-btn[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}',
      '.dac-root .dac-btn[data-active="true"] .dac-btn-icon{color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-primary,CanvasText))}',
      '.dac-root .dac-btn-icon{width:16px;height:16px;flex:none;color:var(--dsw-alias-menu-icon,CanvasText)}',
      '.dac-root .dac-btn-name{min-width:0;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dac-root .dac-chevron{width:14px;height:14px;flex:none;color:var(--dsw-alias-label-caption,CanvasText)}',
      /* 6px padding all round: rows and the header share the same left/right
       * gutter, so the selected row never looks flush on one side. */
      '.dac-pop{position:fixed;z-index:2147483000;box-sizing:border-box;width:300px;max-width:calc(100vw - 16px);',
      'max-height:min(400px,60vh);display:flex;flex-direction:column;padding:6px;border:0;',
      '--dsw-elevation-stroke-color:var(--dsw-alias-border-l1,rgba(128,128,128,.28));',
      'border-radius:var(--dsw-radius-lg,12px);background:var(--dsw-specific-menu,Canvas);color:CanvasText;',
      'box-shadow:var(--dsw-elevation-prominent,0 8px 28px rgba(0,0,0,.22));font-family:inherit;font-size:13px;overflow:hidden}',
      '.dac-pop .dac-head{flex:none;padding:4px 8px 2px}',
      '.dac-pop .dac-head-row{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.dac-pop .dac-title{font-size:11px;font-weight:500;line-height:16px;color:var(--dsw-alias-label-tertiary,CanvasText)}',
      '.dac-pop .dac-list{flex:1 1 auto;min-height:0;overflow-y:auto;padding:0}',
      '.dac-pop .dac-item{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;min-height:34px;padding:6px 8px;',
      'margin:0;appearance:none;-webkit-appearance:none;background-color:transparent;background-image:none;',
      'border:0;border-radius:var(--dsw-radius-md,8px);color:var(--dsw-alias-label-primary,CanvasText);',
      'font:inherit;font-size:13px;line-height:20px;text-align:left;cursor:pointer}',
      '.dac-pop .dac-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}',
      '.dac-pop .dac-item[data-current="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}',
      '.dac-pop .dac-tick{display:inline-flex;flex:none;width:14px;justify-content:center;opacity:0;color:var(--dsw-alias-menu-icon,CanvasText);font-size:12px}',
      '.dac-pop .dac-item[data-current="true"] .dac-tick{opacity:1}',
      '.dac-pop .dac-item-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dac-pop .dac-item-actions{display:inline-flex;flex:0 0 auto;align-items:center;gap:4px;margin-left:auto}',
      /* Boxed text action, same chip family as the composer's permission
       * trigger: outlined, radius-sm, secondary ink, 24px so it fits a 34px
       * menu row without growing it. Long names eat the slack; chips never do. */
      '.dac-pop .dac-chipbtn{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;height:24px;',
      'margin:0;padding:0 8px;appearance:none;-webkit-appearance:none;box-sizing:border-box;',
      'border:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));',
      'border-radius:var(--dsw-radius-sm,6px);background-color:transparent;background-image:none;',
      'color:var(--dsw-alias-label-secondary,CanvasText);font:inherit;font-size:12px;line-height:1;',
      'white-space:nowrap;cursor:pointer;outline:none}',
      '@media (hover:hover){.dac-pop .dac-chipbtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14));',
      'color:var(--dsw-alias-label-primary,CanvasText);border-color:var(--dsw-alias-border-l2,rgba(128,128,128,.45))}}',
      '.dac-pop .dac-chipbtn:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}',
      '.dac-pop .dac-chipbtn[data-danger="true"]:hover{color:var(--dsw-alias-state-error-primary,#c0392b);',
      'border-color:var(--dsw-alias-state-error-primary,#c0392b);background:transparent}',
      '.dac-pop .dac-empty{padding:14px 8px;text-align:center;font-size:12px;color:var(--dsw-alias-label-tertiary,CanvasText)}',
      '.dac-pop .dac-foot{flex:none;padding:4px 0 0;border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2))}',
      '.dac-pop .dac-new{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;min-height:34px;padding:6px 8px;',
      'margin:0;appearance:none;-webkit-appearance:none;background-color:transparent;background-image:none;',
      'border:0;border-radius:var(--dsw-radius-md,8px);',
      'color:var(--dsw-alias-label-primary,CanvasText);font:inherit;font-size:13px;line-height:20px;cursor:pointer}',
      '.dac-pop .dac-new:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}',
      '.dac-pop .dac-form{flex:1 1 auto;min-height:0;padding:8px;display:flex;flex-direction:column;gap:8px;overflow-y:auto}',
      '.dac-pop .dac-field{display:flex;flex-direction:column;gap:4px}',
      '.dac-pop .dac-label{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,CanvasText)}',
      '.dac-pop .dac-input,.dac-pop .dac-area{width:100%;box-sizing:border-box;margin:0;',
      'border:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));',
      'border-radius:var(--dsw-radius-md,8px);background-color:var(--dsw-alias-bg-layer-2,transparent);',
      'color:var(--dsw-alias-label-primary,CanvasText);font:inherit;font-size:13px;padding:6px 8px;outline:none}',
      '.dac-pop .dac-input:focus,.dac-pop .dac-area:focus{border-color:var(--dsw-alias-state-business-primary,var(--dsw-alias-label-primary,CanvasText))}',
      '.dac-pop .dac-area{min-height:120px;resize:vertical;line-height:1.5}',
      '.dac-pop .dac-actions{display:flex;gap:8px;justify-content:flex-end}',
      '.dac-pop .dac-primary{min-height:28px;padding:0 12px;margin:0;appearance:none;-webkit-appearance:none;box-sizing:border-box;',
      'border:0;border-radius:var(--dsw-radius-sm,6px);',
      'background-color:var(--dsw-alias-state-business-primary,rgba(128,128,128,.32));background-image:none;color:CanvasText;',
      'font:inherit;font-size:12px;cursor:pointer}',
      '.dac-pop .dac-primary:hover{filter:brightness(1.08)}',
      '.dac-pop .dac-primary:disabled{opacity:.45;cursor:default}',
      '.dac-pop .dac-ghost{min-height:28px;padding:0 12px;margin:0;appearance:none;-webkit-appearance:none;box-sizing:border-box;',
      'border:0.5px solid var(--dsw-alias-border-l1,rgba(128,128,128,.35));',
      'border-radius:var(--dsw-radius-sm,6px);background-color:transparent;background-image:none;',
      'color:var(--dsw-alias-label-primary,CanvasText);font:inherit;font-size:12px;cursor:pointer}',
      '.dac-pop .dac-ghost:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.14))}',
      '.dac-pop .dac-error{font-size:11px;line-height:1.5;color:var(--dsw-alias-state-error-primary,#c0392b)}'
    ].join('');

    function ensureStyles() {
      if (typeof document === 'undefined') return;
      if (document.getElementById(STYLE_ID)) return;
      var el = document.createElement('style');
      el.id = STYLE_ID;
      el.textContent = CSS;
      (document.head || document.documentElement).appendChild(el);
    }

    /* ---------------- bridge ---------------- */

    function readJson(res) {
      return res.json().then(function (body) {
        if (!res.ok || body.ok === false) {
          var err = new Error((body && body.error) || 'HTTP ' + res.status);
          err.code = body && body.error;
          err.status = res.status;
          throw err;
        }
        return body;
      });
    }

    function getJson(path) {
      return fetch(BRIDGE + path, {
        credentials: 'same-origin',
        headers: { accept: 'application/json' }
      }).then(readJson);
    }

    function postJson(path, body) {
      return fetch(BRIDGE + path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body)
      }).then(readJson);
    }

    /* ---------------- data ---------------- */

    function newId() {
      return 'card-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }

    function useAgentData() {
      var [state, setState] = React.useState({
        status: 'loading',
        agents: [],
        agentsRevision: 0,
        selection: { revision: 0, bySession: {}, active: '' },
        error: null
      });

      var aliveRef = React.useRef(true);
      React.useEffect(function () {
        aliveRef.current = true;
        return function () { aliveRef.current = false; };
      }, []);

      var load = React.useCallback(function () {
        return Promise.all([getJson('/agents'), getJson('/selection')])
          .then(function (res) {
            if (!aliveRef.current) return;
            setState({
              status: 'ready',
              agents: res[0].agents || [],
              agentsRevision: res[0].revision || 0,
              selection: {
                revision: res[1].revision || 0,
                bySession: res[1].bySession || {},
                active: res[1].active || ''
              },
              error: null
            });
          })
          .catch(function (err) {
            if (!aliveRef.current) return;
            setState(function (prev) {
              return Object.assign({}, prev, { status: 'error', error: String((err && err.message) || err) });
            });
          });
      }, []);

      React.useEffect(function () { load(); }, [load]);

      return { state: state, setState: setState, load: load };
    }

    /* ---------------- components ---------------- */

    function svgIcon(className, children, extra) {
      var spec = {
        className: className,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true'
      };
      if (extra) Object.assign(spec, extra);
      return h('svg', spec, children);
    }

    var ICON = svgIcon('dac-btn-icon', [
      h('circle', { key: 'c', cx: '12', cy: '8', r: '3.2' }),
      h('path', { key: 'p', d: 'M5.5 20a6.5 6.5 0 0 1 13 0' })
    ]);
    var CHEVRON = svgIcon('dac-chevron', h('path', { d: 'M7 10l5 5 5-5' }));

    function AgentEditor(props) {
      var [name, setName] = React.useState('');
      var [prompt, setPrompt] = React.useState('');
      var [busy, setBusy] = React.useState(false);
      var [error, setError] = React.useState(null);
      var nameRef = React.useRef(null);
      var mountedRef = React.useRef(true);

      React.useEffect(function () {
        mountedRef.current = true;
        return function () { mountedRef.current = false; };
      }, []);

      React.useEffect(function () {
        if (nameRef.current && typeof nameRef.current.focus === 'function') nameRef.current.focus();
      }, []);

      /* Seed the form when switching between "new" and "edit" views. */
      React.useEffect(function () {
        if (!mountedRef.current) return;
        setName(typeof props.initialName === 'string' ? props.initialName : '');
        setPrompt(typeof props.initialPrompt === 'string' ? props.initialPrompt : '');
        setError(null);
      }, [props.initialName, props.initialPrompt]);

      function submit() {
        var trimmedName = name.trim();
        var trimmedPrompt = prompt.trim();
        if (!trimmedName || !trimmedPrompt) {
          setError(t('form.required'));
          return;
        }
        setBusy(true);
        setError(null);
        props.onSave(trimmedName, trimmedPrompt)
          .then(function () {
            if (mountedRef.current) setBusy(false);
          })
          .catch(function (err) {
            if (!mountedRef.current) return;
            setBusy(false);
            var code = err && err.code;
            setError(code === 'duplicate_name' ? t('form.duplicate') : String((err && err.message) || err));
          });
      }

      return h('div', { className: 'dac-form' },
        h('div', { className: 'dac-field' },
          h('label', { className: 'dac-label' }, t('form.name')),
          h('input', {
            ref: nameRef,
            className: 'dac-input',
            value: name,
            maxLength: 64,
            placeholder: t('form.namePlaceholder'),
            onChange: function (e) { setName(e.target.value); }
          })
        ),
        h('div', { className: 'dac-field' },
          h('label', { className: 'dac-label' }, t('form.prompt')),
          h('textarea', {
            className: 'dac-area',
            value: prompt,
            maxLength: 20000,
            placeholder: t('form.promptPlaceholder'),
            onChange: function (e) { setPrompt(e.target.value); }
          })
        ),
        error ? h('div', { className: 'dac-error' }, error) : null,
        h('div', { className: 'dac-actions' },
          h('button', {
            type: 'button',
            className: 'dac-ghost',
            disabled: busy,
            onClick: props.onCancel
          }, t('action.cancel')),
          h('button', {
            type: 'button',
            className: 'dac-primary',
            disabled: busy,
            onClick: submit
          }, busy ? t('state.saving') : t('action.save'))
        )
      );
    }

    function AgentPopover(props) {
      var popRef = React.useRef(null);
      var [view, setView] = React.useState('list');
      var [editing, setEditing] = React.useState(null);
      var [confirmId, setConfirmId] = React.useState(null);
      var state = props.state;
      var selection = state.selection;
      var sessionId = props.sessionId || '';
      var currentId = (sessionId && selection.bySession[sessionId]) || selection.active || BUILTIN_ID;
      var custom = state.agents.filter(function (a) { return a.id !== BUILTIN_ID; });

      function choose(agentId) {
        var nextBySession = Object.assign({}, selection.bySession);
        if (agentId && agentId !== BUILTIN_ID) nextBySession[sessionId] = agentId;
        else delete nextBySession[sessionId];
        return props.onSelect(nextBySession).then(function () {
          props.onClose();
        }).catch(function () {
          /* the control already surfaced the failure through its own state */
        });
      }

      function openEditor(entry) {
        setEditing(entry || null);
        setView('editor');
      }

      function backToList() {
        setConfirmId(null);
        setEditing(null);
        setView('list');
      }

      function save(name, prompt) {
        var now = Date.now();
        var next;
        if (editing) {
          /* Keep id/order/createdAt stable; only name + prompt are editable. */
          next = custom.map(function (entry) {
            if (entry.id !== editing.id) return entry;
            return {
              id: entry.id,
              name: name,
              prompt: prompt,
              order: typeof entry.order === 'number' ? entry.order : 0,
              createdAt: entry.createdAt,
              updatedAt: now
            };
          });
        } else {
          next = custom.concat([{
            id: newId(),
            name: name,
            prompt: prompt,
            order: custom.length,
            createdAt: now,
            updatedAt: now
          }]);
        }
        next = next.map(function (entry, index) {
          return {
            id: entry.id,
            name: entry.name,
            prompt: entry.prompt,
            order: typeof entry.order === 'number' ? entry.order : index,
            createdAt: entry.createdAt,
            updatedAt: entry.updatedAt
          };
        });
        return props.onCreate(next).then(function () {
          backToList();
        });
      }

      function remove(entry) {
        var result = props.onDelete(entry.id);
        setConfirmId(null);
        if (result && typeof result.catch === 'function') {
          result.catch(function () { /* control state reports it */ });
        }
      }

      function rows() {
        var items = [h('button', {
          key: BUILTIN_ID,
          type: 'button',
          className: 'dac-item',
          'data-current': String(currentId === BUILTIN_ID),
          onClick: function () { choose(BUILTIN_ID); }
        },
          h('span', { className: 'dac-tick' }, '✓'),
          h('span', { className: 'dac-item-name' }, t('list.default'))
        )];

        custom.forEach(function (entry) {
          var confirming = confirmId === entry.id;
          items.push(h('div', {
            key: entry.id,
            className: 'dac-item',
            'data-current': String(currentId === entry.id),
            role: 'button',
            tabIndex: 0,
            onClick: function () { if (!confirming) choose(entry.id); },
            onKeyDown: function (e) { if (!confirming && e.key === 'Enter') choose(entry.id); }
          },
            h('span', { className: 'dac-tick' }, '✓'),
            h('span', { className: 'dac-item-name', title: entry.name }, entry.name),
            h('span', { className: 'dac-item-actions' },
              confirming
                ? [
                    h('button', {
                      key: 'no',
                      type: 'button',
                      className: 'dac-chipbtn',
                      onClick: function (e) { e.stopPropagation(); setConfirmId(null); }
                    }, t('action.cancel')),
                    h('button', {
                      key: 'yes',
                      type: 'button',
                      className: 'dac-chipbtn',
                      'data-danger': 'true',
                      onClick: function (e) { e.stopPropagation(); remove(entry); }
                    }, t('action.confirm'))
                  ]
                : [
                    h('button', {
                      key: 'edit',
                      type: 'button',
                      className: 'dac-chipbtn',
                      title: t('list.edit'),
                      'aria-label': t('list.edit') + ' - ' + entry.name,
                      onClick: function (e) { e.stopPropagation(); openEditor(entry); }
                    }, t('list.edit')),
                    h('button', {
                      key: 'del',
                      type: 'button',
                      className: 'dac-chipbtn',
                      'data-danger': 'true',
                      title: t('list.delete'),
                      'aria-label': t('list.delete') + ' - ' + entry.name,
                      onClick: function (e) { e.stopPropagation(); setConfirmId(entry.id); }
                    }, t('list.delete'))
                  ]
            )
          ));
        });

        if (custom.length === 0) {
          items.push(h('div', { key: 'empty', className: 'dac-empty' }, t('list.empty')));
        }
        return items;
      }

      if (view === 'editor') {
        return h('div', {
          ref: popRef,
          className: 'dac-pop',
          style: props.position,
          role: 'dialog',
          'aria-label': editing ? t('action.edit') : t('action.new')
        },
          h('div', { className: 'dac-head' },
            h('div', { className: 'dac-head-row' },
              h('span', { className: 'dac-title' }, editing ? t('action.edit') : t('action.new')),
              h('button', {
                type: 'button',
                className: 'dac-ghost',
                style: { minHeight: '24px', padding: '0 8px' },
                onClick: backToList
              }, t('action.back'))
            )
          ),
          h(AgentEditor, {
            key: editing ? editing.id : 'new',
            initialName: editing ? editing.name : '',
            initialPrompt: editing ? editing.prompt : '',
            onSave: save,
            onCancel: backToList
          })
        );
      }

      return h('div', {
        ref: popRef,
        className: 'dac-pop',
        style: props.position,
        role: 'dialog',
        'aria-label': t('popover.title')
      },
        h('div', { className: 'dac-head' },
          h('div', { className: 'dac-head-row' },
            h('span', { className: 'dac-title' }, t('popover.title'))
          )
        ),
        state.status === 'loading'
          ? h('div', { className: 'dac-empty' }, t('state.loading'))
          : state.status === 'error'
            ? h('div', { className: 'dac-form' },
                h('div', { className: 'dac-error' }, t('state.error') + '：' + state.error),
                h('button', {
                  type: 'button',
                  className: 'dac-primary',
                  onClick: props.onRetry
                }, t('state.retry'))
              )
            : h('div', { className: 'dac-list' }, rows()),
        h('div', { className: 'dac-foot' },
          h('button', {
            type: 'button',
            className: 'dac-new',
            onClick: function () { openEditor(null); }
          }, '+ ' + t('action.new'))
        )
      );
    }

    function AgentControl(props) {
      var sessionId = props.sessionId || '';
      var [open, setOpen] = React.useState(false);
      var [position, setPosition] = React.useState({});
      var [busy, setBusy] = React.useState(false);
      var btnRef = React.useRef(null);
      var layerRef = React.useRef(null);
      var data = useAgentData();

      /* Body-level portal host (zero-sized, out of flow so a flex body cannot
       * reflow around it). Theme tokens live on :root/body, so the popover
       * keeps every --dsw-* variable once it leaves the composer subtree. */
      function ensureLayer() {
        if (!createPortal || typeof document === 'undefined' || !document.body) return null;
        if (layerRef.current && layerRef.current.parentNode) return layerRef.current;
        var el = document.createElement('div');
        el.className = 'dac-layer';
        /* The layer is position:fixed, so Chromium makes it a stacking context
         * of its own. Without a z-index the popover's own z-index is trapped
         * inside an auto-level context and the composer (a later, positioned
         * sibling with its own stacking context) paints on top of it. Raise
         * the layer to the same top band as the popover. */
        el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;';
        document.body.appendChild(el);
        layerRef.current = el;
        return el;
      }
      var state = data.state;

      var selection = state.selection;
      var currentId = (sessionId && selection.bySession[sessionId]) || selection.active || BUILTIN_ID;
      var current = state.agents.filter(function (a) { return a.id === currentId; })[0];
      var label = current && current.name ? current.name : t('btn.label');
      var active = currentId !== BUILTIN_ID;

      /* The host also publishes a root `useDocumentPortal` prop to slot entries;
       * use it as the second choice when the module table has no react-dom.
       * Both branches are constant for the component's lifetime, so the hook
       * (when present) is called unconditionally or not at all. */
      var hostPortal = null;
      if (!createPortal && typeof props.useDocumentPortal === 'function') {
        try { hostPortal = props.useDocumentPortal(); } catch (err) { hostPortal = null; }
      }

      /* Prefer opening upward (the composer sits near the bottom of the
       * screen), but flip downward when there is not enough room above — the
       * hero seat lives near the top. Keeps the popover inside the viewport. */
      function measure() {
        var btn = btnRef.current;
        if (!btn || typeof btn.getBoundingClientRect !== 'function') return;
        var rect = btn.getBoundingClientRect();
        var vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
        var vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        var desired = 400;
        var gap = 8;
        var spaceAbove = rect.top - gap;
        var spaceBelow = vh - rect.bottom - gap;
        var left = Math.max(8, Math.min(Math.round(rect.left), Math.round(vw - 308)));
        if (spaceAbove >= Math.min(desired, 260) || spaceAbove >= spaceBelow) {
          setPosition({
            left: left + 'px',
            bottom: Math.max(8, Math.round(vh - rect.top + gap)) + 'px',
            maxHeight: Math.max(160, Math.min(desired, Math.round(spaceAbove))) + 'px'
          });
        } else {
          setPosition({
            left: left + 'px',
            top: Math.round(rect.bottom + gap) + 'px',
            maxHeight: Math.max(160, Math.min(desired, Math.round(spaceBelow))) + 'px'
          });
        }
      }

      function toggle() {
        if (open) {
          setOpen(false);
          return;
        }
        ensureLayer();
        measure();
        setOpen(true);
      }

      React.useEffect(function () {
        if (!open) return undefined;

        function onPointerDown(event) {
          var target = event.target;
          if (btnRef.current && btnRef.current.contains(target)) return;
          if (target && typeof target.closest === 'function' && target.closest('.dac-pop')) return;
          setOpen(false);
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') setOpen(false);
        }
        function onViewportChange() { measure(); }

        document.addEventListener('mousedown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('resize', onViewportChange);
        window.addEventListener('scroll', onViewportChange, true);
        return function () {
          document.removeEventListener('mousedown', onPointerDown, true);
          document.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('resize', onViewportChange);
          window.removeEventListener('scroll', onViewportChange, true);
          var layer = layerRef.current;
          if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
          if (layerRef.current === layer) layerRef.current = null;
        };
      }, [open]);

      function applySelection(nextBySession) {
        setBusy(true);
        return postJson('/selection', {
          bySession: nextBySession,
          active: selection.active,
          expectedRevision: selection.revision
        })
          .then(function (body) {
            data.setState(function (prev) {
              return Object.assign({}, prev, {
                selection: {
                  revision: body.revision,
                  bySession: body.bySession || {},
                  active: body.active || ''
                }
              });
            });
            setBusy(false);
          })
          .catch(function (err) {
            setBusy(false);
            if (err && err.code === 'revision_conflict') return data.load();
            throw err;
          });
      }

      function createAgents(nextAgents) {
        return postJson('/agents', {
          agents: nextAgents,
          expectedRevision: state.agentsRevision
        })
          .then(function (body) {
            data.setState(function (prev) {
              return Object.assign({}, prev, {
                agents: body.agents || [],
                agentsRevision: body.revision || 0
              });
            });
          })
          .catch(function (err) {
            if (err && err.code === 'revision_conflict') return data.load().then(function () {
              throw err;
            });
            throw err;
          });
      }

      function deleteAgent(agentId) {
        var nextAgents = state.agents
          .filter(function (a) { return a.id !== BUILTIN_ID && a.id !== agentId; })
          .map(function (entry, index) {
            return {
              id: entry.id,
              name: entry.name,
              prompt: entry.prompt,
              order: index,
              createdAt: entry.createdAt,
              updatedAt: entry.updatedAt
            };
          });
        return createAgents(nextAgents);
      }

      var popover = open ? h(AgentPopover, {
        sessionId: sessionId,
        state: state,
        position: position,
        onClose: function () { setOpen(false); },
        onRetry: data.load,
        onSelect: applySelection,
        onCreate: createAgents,
        onDelete: deleteAgent
      }) : null;

      /* Portal the popover above the document body so it escapes the composer
       * seat's transformed containing block; keep it inline when the host does
       * not hand us react-dom (then fixed already resolves to the viewport). */
      var layer = open && createPortal ? ensureLayer() : null;
      var popoverNode = popover;
      if (popover) {
        if (hostPortal) popoverNode = h(hostPortal, null, popover);
        else if (createPortal && layer) popoverNode = createPortal(popover, layer);
      }

      return h('div', { className: 'dac-root' },
        h('button', {
          ref: btnRef,
          type: 'button',
          className: 'dac-btn',
          'data-active': String(active),
          title: t('btn.title') + (current && current.name ? '：' + current.name : ''),
          'aria-haspopup': 'dialog',
          'aria-expanded': String(open),
          'aria-busy': String(busy),
          onClick: toggle
        },
          ICON,
          h('span', { className: 'dac-btn-name' }, label),
          CHEVRON
        ),
        popoverNode
      );
    }

    /* ---------------- registration ---------------- */

    /* Diagnostics survive a silent failure: the last registration attempt stays
     * readable from the console as `window.__agentCardsDiag`. */
    function mark(step, detail) {
      try {
        var box = (window.__agentCardsDiag = window.__agentCardsDiag || { steps: [] });
        box.steps.push(Object.assign({ at: new Date().toISOString(), step: step }, detail || {}));
        if (box.steps.length > 20) box.steps.shift();
      } catch (err) { /* diagnostics must never throw */ }
    }

    /* `ctx.slots` on the base context can still be a pending proxy at apply
     * time; the scoped context handed to `ctx.inject` is the resolved one. */
    function pickSlots(source) {
      if (!source) return null;
      var found = null;
      try { found = source.slots; } catch (err) { found = null; }
      if (!found && typeof source.get === 'function') {
        try { found = source.get('slots'); } catch (err) { found = null; }
      }
      return found || null;
    }

    function usable(slots) {
      return !!slots && typeof slots.inject === 'function' && typeof slots.register === 'function';
    }

    /* Rendered instead of AgentControl when React supports class components.
     * A throw inside our own tree must never take the host's composer down. */
    var GuardedControl = AgentControl;
    function ensureGuard() {
      var Base = React && React.Component;
      if (typeof Base !== 'function' || GuardedControl !== AgentControl) {
        if (typeof Base !== 'function') mark('guard', { ok: false, err: 'no-React.Component' });
        return;
      }
      var Boundary = class extends Base {
        constructor(props) {
          super(props);
          this.state = { failed: false };
        }
        static getDerivedStateFromError() {
          return { failed: true };
        }
        componentDidCatch(err) {
          mark('render', { ok: false, err: String((err && err.message) || err) });
        }
        render() {
          if (this.state.failed) return null;
          return this.props.children;
        }
      };
      GuardedControl = function (props) {
        return h(Boundary, null, h(AgentControl, props));
      };
    }

    function apply(ctx) {
      var disposers = [];
      try {
        ensureStyles();
        ensureGuard();

        var register = function (slots) {
          if (!usable(slots)) {
            mark('register', { ok: false, err: 'service-missing' });
            console.error('[' + PACKAGE_ID + '] slots service unavailable: the 智能体 button was not mounted');
            return function () {};
          }
          var cleanups = [];

          var injectSeat = function (seatName) {
            try {
              var off = slots.inject(seatName, function () {
                var registered = null;
                try {
                  registered = slots.register({
                    name: seatName,
                    id: SEAT_KEY + ':' + seatName,
                    order: SEAT_ORDER
                  }, GuardedControl);
                  mark('seat', { ok: true, seat: seatName });
                } catch (err) {
                  mark('seat', { ok: false, seat: seatName, err: String((err && err.message) || err) });
                  console.error('[' + PACKAGE_ID + '] register failed for ' + seatName + ':', err && err.message);
                  return null;
                }
                if (typeof registered === 'function') cleanups.push(registered);
                return registered;
              });
              if (typeof off === 'function') cleanups.unshift(off);
            } catch (err) {
              console.warn('[' + PACKAGE_ID + '] inject failed for ' + seatName + ':', err && err.message);
            }
          };

          injectSeat(SEAT_COMPOSER);
          injectSeat(SEAT_HERO);

          return function () {
            for (var i = 0; i < cleanups.length; i++) {
              try { cleanups[i](); } catch (err) { /* never bubble on dispose */ }
            }
            cleanups.length = 0;
          };
        };

        if (!ctx) {
          mark('apply', { ok: false, err: 'no-context' });
          return function () {};
        }

        if (typeof ctx.inject === 'function') {
          try {
            var off = ctx.inject(['slots'], function (scoped) {
              disposers.push(register(pickSlots(scoped) || pickSlots(ctx)));
            });
            if (typeof off === 'function') disposers.push(off);
            mark('apply', { ok: true, via: 'ctx.inject' });
          } catch (err) {
            mark('apply', { ok: false, via: 'ctx.inject', err: String((err && err.message) || err) });
            disposers.push(register(pickSlots(ctx)));
          }
        } else {
          disposers.push(register(pickSlots(ctx)));
          mark('apply', { ok: true, via: 'immediate' });
        }
      } catch (err) {
        mark('apply', { ok: false, err: String((err && err.message) || err) });
        console.warn('[' + PACKAGE_ID + '] client init degraded:', err && err.message);
      }

      return function () {
        for (var i = 0; i < disposers.length; i++) {
          try { if (typeof disposers[i] === 'function') disposers[i](); } catch (err) { /* never bubble on dispose */ }
        }
        disposers.length = 0;
      };
    }

    exports.apply = apply;
    exports.inject = ['slots'];
    exports.BUILD = BUILD;
    return module.exports;
  }
});
