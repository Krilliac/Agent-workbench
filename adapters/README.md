# Adapters

Generated per-tool copies of [`../procedures/`](../procedures/) and [`../agents/`](../agents/). Do not edit these files by hand: change the canonical file and run

```
python scripts/gen_adapters.py          # regenerate
python scripts/gen_adapters.py --check  # exit 1 if anything here is stale, orphaned or over a size limit
```

## Where each file goes

| Tool | Generated file | Install to |
|---|---|---|
| Claude Code | `claude/CLAUDE.md` | `~/.claude/CLAUDE.md` (user) or `<repo>/CLAUDE.md`; copy `procedures/` to `~/.claude/docs/procedures/` |
| Codex | `codex/AGENTS.md` | `~/.codex/AGENTS.md` (user) or `<repo>/AGENTS.md`; copy `procedures/` to `~/.codex/docs/procedures/` |
| Codex | `codex/agents/*.toml` | `~/.codex/agents/` |
| Gemini CLI / Antigravity | `gemini/GEMINI.md` | The global `GEMINI.md` your build reads, or `<repo>/GEMINI.md`; stays under Antigravity's 24,000-byte rule-file cap |
| Antigravity | `antigravity/rules/*.md` | `<repo>/.agents/rules/` (`trigger: always_on` or `model_decision`). Use these **instead of** `gemini/GEMINI.md` in a repo, not as well, or the rules load twice against the 20,000-token rules budget |
| Antigravity | `antigravity/agents/*.md` | A plugin's `agents/` folder (or `~/.gemini/config/agents/`). Generated agents always emit explicit native `tools:` (omitting `tools:` falls back to a 5-tool read-only set) and leave `commandExecutionPolicy` unset so your own approval preset governs execution |
| GitHub Copilot | `copilot/copilot-instructions.md` | `~/.copilot/copilot-instructions.md` or `<repo>/.github/copilot-instructions.md` |
| GitHub Copilot | `copilot/agents/*.agent.md` | `~/.copilot/agents/` |
| Cursor | `cursor/rules/*.mdc` | `<repo>/.cursor/rules/` |
| ChatGPT | `chatgpt/custom-instructions.md` | Paste the block into Settings > Personalization > Custom instructions, or a Project's instructions |

The global files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `copilot-instructions.md`) carry every procedure's core rules; the full mechanics stay in the procedure files they point to. Agent model fields map Claude aliases to Codex models through `CODEX_MODEL_MAP` in the generator, unless an agent sets `codex_model` / `codex_effort`. Read-only roles get a "do not edit files" line in tools that cannot enforce tool restrictions.

Hooks are not generated: see [`../hooks/README.md`](../hooks/README.md) for wiring the guard hooks into each tool. Permission presets (sandbox, approval and allow-list settings) are deliberately not shipped; they stay per user. Codex agent files cannot set a sandbox (settings such as `sandbox_mode` in a custom agent file do not override the parent session, and instructions cannot create a read-only sandbox), so run read-only work from a parent session started with a read-only sandbox.

## Merging with your own instructions

The generated global file is meant to be the shared base. Keep machine- or project-specific rules (paths, hosts, private projects) in a separate local file that you append or import, never in this repository.
