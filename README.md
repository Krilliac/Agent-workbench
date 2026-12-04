# Agent Workbench

Reusable working procedures, skills, agents, hooks, commands, and small diagnostic scripts for AI-assisted software work, kept in parity across Claude Code, Codex/ChatGPT, Gemini CLI/Antigravity, GitHub Copilot and Cursor.

## What is here

- `procedures/` — the canonical, tool-neutral working rules (verification, model routing, review loop, Git, fleets, builds, shells, safety, and more), each with dated provenance.
- `adapters/` — per-tool instruction files generated from `procedures/` and `agents/` (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, Antigravity and Cursor rules, Copilot instructions, Codex/Copilot/Antigravity agents, a ChatGPT digest).
- `skills/` — focused, triggerable workflows for C++, build systems, debugging, documentation, Git, performance, and agent operations.
- `agents/` — reusable role prompts: the implementer / test-author / build-runner / reviewer / deep-solver loop, CI triage, and review, diagnosis, planning and skill-authoring specialists.
- `commands/` — command-oriented workflows that can be adapted to either assistant.
- `hooks/` — optional guard hooks (Git guardrails, test-run zero-match guard, routing reminder) with self-tests and wiring for each tool, plus PowerShell hooks for linting, session context, and local event logging.
- `scripts/` — standalone Python and PowerShell utilities for repository analysis, build triage, fleet preflight, and skill scaffolding.
- `docs/` — the sources inventory (which file each tool reads), the parity matrix, and every resolved rule conflict.

The material is intentionally tool-agnostic where possible. Paths and installation details use placeholders so the repository can be cloned on another machine without importing a personal home directory or runtime state.

## Cross-tool parity

Each rule has one home in [`procedures/`](procedures/README.md). [`scripts/gen_adapters.py`](scripts/gen_adapters.py) renders them into every tool's format under [`adapters/`](adapters/README.md), so the tools cannot drift apart; `--check` fails when an adapter is stale. [`docs/sources-inventory.md`](docs/sources-inventory.md) maps the equivalent surfaces (`CLAUDE.md` ↔ `AGENTS.md` ↔ `GEMINI.md` ↔ Antigravity rules; skills ↔ prompts; hooks), [`docs/parity-matrix.md`](docs/parity-matrix.md) shows which tool had which rule before, and [`docs/resolved-conflicts.md`](docs/resolved-conflicts.md) lists every contradiction that was settled (newest dated rule wins).

## Adaptive orchestration

For substantial coding and unattended goal runs, start with [`procedures/model-routing.md`](procedures/model-routing.md), [`procedures/fleets.md`](procedures/fleets.md) and the triggerable [`adaptive-orchestration`](skills/adaptive-orchestration/SKILL.md) skill. Shared-tree mechanics are in [`parallel-fanout`](skills/parallel-fanout/SKILL.md).

## Install or adapt

Install the generated instruction files from [`adapters/`](adapters/README.md) (its README has a per-tool table), then copy the skills, agents and hooks you want into the corresponding user or project configuration location. Review each script before enabling it as a hook.

Most Python utilities use only the standard library. PowerShell scripts target Windows PowerShell 5.1 or PowerShell 7 unless their header says otherwise.

## Safety boundary

This repository contains templates and tools, not a complete assistant runtime backup. It deliberately excludes credentials, tokens, session transcripts, conversation history, SQLite databases, caches, logs, personal memories, machine-specific settings, allowlists, and generated artifacts. Do not add those files in future commits.

Scripts that can change system state are documented as optional and should be reviewed before use. Nothing here should be treated as a substitute for repository-specific tests, security review, or human approval of destructive operations.

## Contributing

Keep skills self-contained, trigger-rich, and explicit about when they should not run. Prefer small, composable scripts with dry-run behavior and clear exit codes. Change rules in `procedures/`, never in `adapters/`. Before opening a pull request run `python scripts/gen_adapters.py --check` and `python scripts/privacy_scan.py --diff origin/main` (this repository is public; see [`SECURITY.md`](SECURITY.md)).
