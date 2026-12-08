# Sources inventory: instruction surfaces per tool

This maps where each agent tool reads its instructions, and which surface in one tool is the equivalent of a surface in another. It was compiled on 2026-12-03 from one Windows workstation running Claude Code, Codex (CLI and desktop), Antigravity, GitHub Copilot CLI, Cursor and Qwen Code. Paths are written relative to `<user-home>`.

The procedures in [`../procedures/`](../procedures/) are the canonical, tool-neutral rules. [`../scripts/gen_adapters.py`](../scripts/gen_adapters.py) renders them into each tool's format under [`../adapters/`](../adapters/). [`parity-matrix.md`](parity-matrix.md) records which tool had which rule before this repository took over as the source.

## Equivalence table

| Concept | Claude Code | Codex / ChatGPT | Gemini CLI / Antigravity | GitHub Copilot CLI | Cursor |
|---|---|---|---|---|---|
| Global instructions | `~/.claude/CLAUDE.md` | `~/.codex/AGENTS.md`; ChatGPT: Settings > Custom instructions (1,500 characters per field) or a Project's instructions | Global `GEMINI.md` (on the machine surveyed, `~/.gemini/config/GEMINI.md`) | `~/.copilot/copilot-instructions.md` | User rules live in the app's settings store, not on disk |
| Per-repo instructions | `CLAUDE.md` (can pull in `AGENTS.md` with an `@AGENTS.md` import) | `AGENTS.md` (walks up to the repo root) | `GEMINI.md` or `AGENTS.md` in any directory, walking up to the repo root; no front matter, always on | `.github/copilot-instructions.md` | `.cursor/rules/*.mdc` |
| Conditional rules | Detail docs that the global file points to, opened by trigger | Same pattern: pointers from `AGENTS.md` | `.agents/rules/*.md` with `trigger: always_on` or `trigger: model_decision` + `description` | None | `.mdc` front matter: `description`, `globs`, `alwaysApply` |
| Size limits | None hard; the global file loads every turn, so keep it short | ChatGPT custom instructions: 1,500 characters | 24,000 bytes per rule file (truncated beyond); 20,000-token budget shared by always-on rules, overflow demoted to path pointers | None documented | None documented |
| Skills | `~/.claude/skills/<name>/SKILL.md` (front matter `name`, `description`) | `~/.codex/skills/<name>/SKILL.md`, optional `agents/openai.yaml` for display and implicit invocation | `skills/<name>/SKILL.md` with the same front matter (global and `.agents/skills/`); workflows are deprecated in favour of skills; skills become slash commands | `~/.copilot/skills/<name>` | `~/.cursor/skills`, `.cursor/skills` |
| Commands / prompts | `~/.claude/commands/*.md` | Skills; older Codex builds also read `~/.codex/prompts/*.md` | Skills as slash commands | `~/.copilot/commands/*.md` | Built-in commands |
| Subagents | `~/.claude/agents/*.md`: `name`, `description`, `model`, `tools`, `disallowedTools`, `maxTurns`, `skills` | `~/.codex/agents/*.toml`: `name`, `description`, `model`, `model_reasoning_effort`, `developer_instructions` | Plugin/user `agents/*.md`: `name`, `description`, `mainAgent`, `subagent`, `tools` (explicit native list required; omitting `tools` silently drops to a 5-tool read-only default), optional `commandExecutionPolicy` | `~/.copilot/agents/*.agent.md`: `name`, `description`, `tools` | `~/.cursor/agents` |
| Hooks | `settings.json` `hooks` (PreToolUse, PostToolUse, SessionStart, Stop, Notification, ...) | `~/.codex/hooks.json` | `.agents/hooks.json` or a plugin's `hooks.json`: `PreToolUse`, `PostToolUse`, `PreInvocation` | None configured | `~/.cursor/hooks.json` (`beforeShellExecution` and others) |
| Command allow/deny policy | `settings.json` `permissions` | `~/.codex/rules/*.rules` (`prefix_rule(..., decision=...)`) plus `config.toml` sandbox and approval policy | The app's permission preset and allow grants | `config.json` | `permissions.json` |
| Durable memory | `~/.claude/projects/<project>/memory/` (one fact per file + `MEMORY.md` index) | `~/.codex/memories` (enabled by a `config.toml` feature flag) | Knowledge items (`antigravity/knowledge/`); per-conversation `brain/` scratch | Session store (opaque) | Per-project transcripts |
| MCP servers | `settings.json` / `.mcp.json` | `config.toml` `[mcp_servers.*]` | `mcp_config.json` | `config.json` | `mcp.json` |

Permission posture is deliberately not part of parity. Each user chooses their own sandbox, approval and allow-list settings per tool; this repository ships rules and adapters, never a permission preset (see [`../procedures/permissions-safety.md`](../procedures/permissions-safety.md)).

## What was found on the surveyed machine

| Tool | Instruction state found | Notes |
|---|---|---|
| Claude Code | Hand-edited global file (last change 2026-11-30) plus about 13 detail docs, 22 agents, 37 skills, 6 active hooks with self-tests, and per-project feedback memories | The most current source. Most dated rules originate here. |
| Codex | Hand-edited global `AGENTS.md` (last change 2026-11-16), 15 agents (all with a Claude counterpart), 34 skills, hooks mirrored from Claude (5 wired), and an exec-policy rules file | A second `AGENTS.md` at the user-home root was a mechanical copy of the Claude file with tool names replaced; it pointed at folders that do not exist and still said Codex was unavailable (2026-10-25), although it came back on 2026-11-13. |
| Antigravity | Global `GEMINI.md` generated once on 2026-09-23 from the Claude and Codex files and never refreshed; a hand-edited plugin rules file (2026-11-25); 36 global skills (mostly byte-identical copies of Claude's); 18 plugin agents; one `PreInvocation` context-guard hook | The generated file said "regenerate, do not hand-edit", but no generator existed. A duplicate global `AGENTS.md` was removed on 2026-11-24 because both loaded every turn. |
| GitHub Copilot CLI | `copilot-instructions.md` byte-identical to the Antigravity `GEMINI.md`; 12 agents; 4 commands; 68 skills | Produced by a one-off migration on 2026-09-22/23; 71 days stale at survey time. Missing the role agents (implementer, test-author, build-runner, reviewer, deep-solver). |
| Cursor | No user rules on disk; one `beforeShellExecution` hook; skills are third-party packs and Cursor built-ins | No user-authored doctrine. |
| Qwen Code | Only an auto-generated reply-language rule | No user-authored doctrine. |
| ChatGPT | No custom instructions or data export stored locally | Covered here by the generated 1,500-character digest. |
| Other installed shells (two Grok clients, a chat front end, VS Code) | No instruction files; no `.cline`, `.continue`, `.roo`, `.windsurf` or `.aider*` homes | Nothing to mine. |

Chat histories mined (read-only, paraphrased, never copied): Claude Code prompt history and recent session transcripts, Claude Code feedback memories, Codex session rollouts from late 2026-11, and Antigravity per-conversation scratch. The Codex prompt history file was empty, and Antigravity's `brain/` folders held no user-stated rules beyond what the Claude-side notes already recorded.

## Skills and agents drift found

- Skills present in Claude Code but missing elsewhere: a Codex-lane intake skill, a merge-train skill and a Sonder gate runner (all project-specific, so not published here). Present only in the Codex and Antigravity copies: `hatch-pet` (already in this repo).
- Agents: Copilot had 12 of Claude's 22. Codex had 15, and its `deep-solver` still excluded LLM-runtime work, which was allowed from 2026-11-14. Antigravity's agents lacked model and tool-restriction metadata.
- Hooks: Codex's copy of the test-run guard lacked the `dotnet test` zero-match check that the Claude copy has.

This repository now carries the role agents in [`../agents/`](../agents/) and renders Codex TOML, Copilot `.agent.md` and Antigravity agent files from them, so agent parity is generated rather than copied by hand.
