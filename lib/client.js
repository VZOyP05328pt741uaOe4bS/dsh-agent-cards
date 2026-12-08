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

    var PACKAGE_ID = 'dsh-agent-cards';
    var BRIDGE = '/api/dsh-agent-cards';
    var BUILD = '0.1.1';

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
        'action.new': '新增智能体',
        'action.save': '保存',
        'action.cancel': '取消',
        'action.back': '返回',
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
        'action.new': 'New agent',
        'action.save': 'Save',
        'action.cancel': 'Cancel',
        'action.back': 'Back',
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

    var CSS = [
      '.dac-root{position:relative;display:inline-flex;align-items:center}',
      '.dac-btn{display:inline-flex;align-items:center;gap:5px;height:26px;max-width:150px;padding:0 8px;',
      'border:1px solid rgba(128,128,128,.3);border-radius:13px;background:transparent;color:inherit;',
      'font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap;overflow:hidden}',
      '.dac-btn:hover{background:rgba(128,128,128,.14)}',
      '.dac-btn[data-active="true"]{border-color:rgba(128,128,128,.55);background:rgba(128,128,128,.1)}',
      '.dac-btn-icon{width:13px;height:13px;flex:none;opacity:.85}',
      '.dac-btn-name{overflow:hidden;text-overflow:ellipsis;max-width:110px}',
      '.dac-pop{position:fixed;z-index:2147483000;width:300px;max-height:min(420px,60vh);display:flex;flex-direction:column;',
      'background:Canvas;color:CanvasText;border:1px solid rgba(128,128,128,.35);border-radius:12px;',
      'box-shadow:0 8px 28px rgba(0,0,0,.22);font-family:inherit;font-size:13px;overflow:hidden}',
      '.dac-head{padding:10px 12px 8px;border-bottom:1px solid rgba(128,128,128,.2)}',
      '.dac-head-row{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.dac-title{font-weight:500;font-size:13px}',
      '.dac-hint{margin-top:4px;font-size:11px;line-height:1.5;opacity:.62}',
      '.dac-list{overflow-y:auto;padding:6px;flex:1 1 auto}',
      '.dac-item{display:flex;align-items:center;gap:8px;width:100%;padding:7px 8px;border:0;border-radius:8px;',
      'background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}',
      '.dac-item:hover{background:rgba(128,128,128,.14)}',
      '.dac-item[data-current="true"]{background:rgba(128,128,128,.18)}',
      '.dac-tick{width:14px;flex:none;opacity:0;font-size:12px}',
      '.dac-item[data-current="true"] .dac-tick{opacity:1}',
      '.dac-item-name{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dac-del{flex:none;border:0;background:transparent;color:inherit;opacity:.45;cursor:pointer;font-size:12px;padding:2px 4px;border-radius:6px}',
      '.dac-del:hover{opacity:1;background:rgba(128,128,128,.18)}',
      '.dac-empty{padding:14px 10px;text-align:center;font-size:12px;opacity:.6}',
      '.dac-foot{border-top:1px solid rgba(128,128,128,.2);padding:6px}',
      '.dac-new{display:flex;align-items:center;gap:6px;width:100%;padding:8px;border:0;border-radius:8px;',
      'background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}',
      '.dac-new:hover{background:rgba(128,128,128,.14)}',
      '.dac-form{padding:10px 12px;display:flex;flex-direction:column;gap:8px;overflow-y:auto}',
      '.dac-field{display:flex;flex-direction:column;gap:4px}',
      '.dac-label{font-size:11px;opacity:.7}',
      '.dac-input,.dac-area{width:100%;box-sizing:border-box;border:1px solid rgba(128,128,128,.35);border-radius:8px;',
      'background:transparent;color:inherit;font:inherit;font-size:12px;padding:6px 8px;outline:none}',
      '.dac-input:focus,.dac-area:focus{border-color:rgba(128,128,128,.7)}',
      '.dac-area{min-height:120px;resize:vertical;line-height:1.5}',
      '.dac-actions{display:flex;gap:8px;justify-content:flex-end}',
      '.dac-primary{height:28px;padding:0 12px;border:0;border-radius:8px;background:rgba(128,128,128,.28);',
      'color:inherit;font:inherit;font-size:12px;cursor:pointer}',
      '.dac-primary:hover{background:rgba(128,128,128,.38)}',
      '.dac-primary:disabled{opacity:.45;cursor:default}',
      '.dac-ghost{height:28px;padding:0 12px;border:1px solid rgba(128,128,128,.3);border-radius:8px;',
      'background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}',
      '.dac-error{font-size:11px;line-height:1.5;color:var(--status-danger,#c0392b)}'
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

    var ICON = h('svg', {
      className: 'dac-btn-icon',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true'
    },
      h('circle', { cx: '12', cy: '8', r: '3.2' }),
      h('path', { d: 'M5.5 20a6.5 6.5 0 0 1 13 0' })
    );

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

      function save(name, prompt) {
        var order = custom.length;
        var next = custom.concat([{
          id: newId(),
          name: name,
          prompt: prompt,
          order: order,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }]).map(function (entry, index) {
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
          setView('list');
        });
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
          items.push(h('div', {
            key: entry.id,
            className: 'dac-item',
            'data-current': String(currentId === entry.id),
            role: 'button',
            tabIndex: 0,
            onClick: function () { choose(entry.id); },
            onKeyDown: function (e) { if (e.key === 'Enter') choose(entry.id); }
          },
            h('span', { className: 'dac-tick' }, '✓'),
            h('span', { className: 'dac-item-name' }, entry.name),
            h('button', {
              type: 'button',
              className: 'dac-del',
              title: t('list.delete'),
              onClick: function (e) {
                e.stopPropagation();
                var result = props.onDelete(entry.id);
                if (result && typeof result.catch === 'function') {
                  result.catch(function () { /* control state reports it */ });
                }
              }
            }, '×')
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
          style: props.position
        },
          h('div', { className: 'dac-head' },
            h('div', { className: 'dac-head-row' },
              h('span', { className: 'dac-title' }, t('action.new')),
              h('button', {
                type: 'button',
                className: 'dac-ghost',
                style: { height: '24px', padding: '0 8px' },
                onClick: function () { setView('list'); }
              }, t('action.back'))
            )
          ),
          h(AgentEditor, {
            onSave: save,
            onCancel: function () { setView('list'); }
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
          ),
          h('div', { className: 'dac-hint' }, t('popover.hint'))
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
            onClick: function () { setView('editor'); }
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
      var data = useAgentData();
      var state = data.state;

      var selection = state.selection;
      var currentId = (sessionId && selection.bySession[sessionId]) || selection.active || BUILTIN_ID;
      var current = state.agents.filter(function (a) { return a.id === currentId; })[0];
      var label = current && current.name ? current.name : t('btn.label');
      var active = currentId !== BUILTIN_ID;

      function measure() {
        var btn = btnRef.current;
        if (!btn || typeof btn.getBoundingClientRect !== 'function') return;
        var rect = btn.getBoundingClientRect();
        var viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;
        setPosition({
          left: Math.max(8, Math.round(rect.left)) + 'px',
          bottom: Math.max(8, Math.round(viewportHeight - rect.top + 8)) + 'px'
        });
      }

      function toggle() {
        if (open) {
          setOpen(false);
          return;
        }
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
          h('span', { className: 'dac-btn-name' }, label)
        ),
        open ? h(AgentPopover, {
          sessionId: sessionId,
          state: state,
          position: position,
          onClose: function () { setOpen(false); },
          onRetry: data.load,
          onSelect: applySelection,
          onCreate: createAgents,
          onDelete: deleteAgent
        }) : null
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
                  var registered = slots.register({
                    name: seatName,
                    key: SEAT_KEY + ':' + seatName,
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
