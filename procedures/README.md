# Procedures

The canonical, tool-neutral working rules for AI coding agents. Each file is the single home for one area; every supported tool's instruction file is generated from these by [`../scripts/gen_adapters.py`](../scripts/gen_adapters.py) into [`../adapters/`](../adapters/).

| Procedure | Always on | Covers |
|---|---|---|
| [working-style](working-style.md) | yes | Autonomy, fixing what you encounter, reporting, stop conditions |
| [verification](verification.md) | yes | "A check that stops checking…", counts as floors, RED/GREEN proofs, exit codes |
| [permissions-safety](permissions-safety.md) | yes | Never weakening security, secrets, destructive and external actions, recovery |
| [model-routing](model-routing.md) | yes | Role-based model and effort routing, security and UX routes, which model answered |
| [review-loop](review-loop.md) | yes | Plan, implement, test, build, independent review; escalation; PR comments |
| [git-worktree](git-worktree.md) | yes | Branches, worktrees, stash hazards, who opens and merges PRs, CI gating |
| [fleets](fleets.md) | no | RAM preflight, concurrency limits, file ownership, agent watch, turn caps |
| [shells](shells.md) | no | PowerShell, Git Bash, cmd and WSL quirks on Windows |
| [builds-msvc](builds-msvc.md) | no | MSVC/CMake through a wrapper, compiler cache, stale objects |
| [builds-unreal](builds-unreal.md) | no | Unreal Engine build and automation traps |
| [scripts-bulk](scripts-bulk.md) | no | Jobs over ~15 files go to a script |
| [sonder](sonder.md) | no | Offloading to the Sonder local-model runtime |
| [external-agents](external-agents.md) | no | Delegating to Antigravity, Codex, Gemini or Claude Code lanes |
| [memory-maintenance](memory-maintenance.md) | no | Memory, self-improvement, backups, keeping instruction files in parity |

"Always on" procedures load in full in rule-based tools (Antigravity `trigger: always_on`, Cursor `alwaysApply: true`); the others load when their description matches.

## Format

Front matter (parsed by `gen_adapters.py`; one `key: value` per line, lists as `  - item`):

- `id` (the file name), `title`, `summary`, `order`, `always`, `chat`, `headline` (for the ChatGPT digest)
- `core`: the must-carry rules that go verbatim into every tool's global file
- `claude`, `codex`, `gemini`, `antigravity`, `cursor`: optional tool-only bullets

The body holds the full rules with their mechanics, per-tool notes, resolved conflicts and generalised sources.

## Provenance

Each rule ends with where it came from: _(Nathan, YYYY-MM-DD)_ for an instruction the repository owner gave an agent, _(lesson, YYYY-MM-DD)_ for a recorded incident or measurement, _(policy, 2026-09-06)_ for this repository's earlier orchestration policy, or _(undated)_. Where rules conflicted, the newest dated one won; every such decision is listed in [`../docs/resolved-conflicts.md`](../docs/resolved-conflicts.md).

## Changing a rule

1. Edit the procedure. Keep `core` short: the generated Antigravity global file must stay under 24,000 bytes.
2. Run `python scripts/gen_adapters.py` to regenerate the adapters.
3. If you added a core rule, add its row to [`../docs/parity-matrix.md`](../docs/parity-matrix.md).
4. Run `python scripts/gen_adapters.py --check` and `python scripts/privacy_scan.py --staged` before committing.
