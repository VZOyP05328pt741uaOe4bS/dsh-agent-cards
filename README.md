# dsh-agent-cards

User-defined agent personas for DeepSeek Harness. Name a persona, write its
prompt, and switch it per conversation from a small control that sits just right
of the permission switch in the composer.

> **Not the same project as `cr-cy/dsh-agents-cards`.** That one manages
> `AGENTS.md` instruction files with Markdown cards. This one is a DSH plugin
> that injects a chosen persona into the system prompt of a conversation.

## What it does

- One button in the composer bar, next to the permission and plan switches.
- A picker listing the built-in **Default** plus your own agents.
- New agents are created inline: a name and a prompt. Nothing else.
- The choice is **per conversation**. A new conversation falls back to the
  default, which is "inject nothing" until you pick an agent.
- The selected prompt is added as one system-prompt section on every turn.

## Install

```
dsh plugin add dsh-agent-cards
```

Or from source:

```
npm install
# then point DSH at this folder, or pack and install the tarball
npm pack
```

## Where data lives

```
~/.dsh/dsh-agent-cards/agents.json      your agents
~/.dsh/dsh-agent-cards/selection.json   which agent each conversation uses
```

Atomic writes, an optimistic `revision` on every save, and nothing outside this
one directory. No cloud sync, no telemetry, no network calls from the host half.

## Sharing the host with other plugins

Two things are deliberately kept apart, because getting either wrong breaks
someone else's session:

- **The prompt section is named `agent-cards:persona`** and never sets
  `complete`. The host fails assembly when two complete sections are effective,
  and a persona plugin can set that flag from its own config.
- **The section disables interpolation.** A persona is prose; a literal `{{`
  inside it would otherwise be parsed as a variable reference and throw.

The memory plugin (`dsh-hierarchical-fishmemory`) also injects a persona under
`soul:persona`. Both can be installed at once, but if you enable both you will
get two persona paragraphs in one prompt. Pick one, or leave this plugin on
**Default**.

Delegated child sessions (`session.header.origin === 'subagent'`) never inherit
the parent's persona: a small subtask should not be rewritten in the parent's
voice.

## Uninstall

Removing the plugin disposes its route, its prompt section and its seats. Your
JSON files stay behind so a reinstall keeps your agents; delete
`~/.dsh/dsh-agent-cards/` to remove them.

## License

MIT.
