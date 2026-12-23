# Parity matrix

Which tool carried each canonical rule **before** this repository became the source, surveyed on 2026-12-03 (see [`sources-inventory.md`](sources-inventory.md)). Cells: `yes` the tool's global instructions had the rule; `partial` some of it or an older form; `stale` an outdated version that a newer dated rule replaces; `no` absent. Copilot's file was a byte-identical copy of the Antigravity `GEMINI.md`; the Gemini/AG column also counts Antigravity's hand-edited plugin rules file, so it can be ahead of Copilot. No ChatGPT custom instructions were stored locally.

**After:** every row is carried by every tool through the generated files in [`../adapters/`](../adapters/) (`python scripts/gen_adapters.py`; `--check` fails if any procedure lacks a row here or an adapter is stale). ChatGPT gets only the headlines of procedures marked `chat: true`, because its field holds 1,500 characters.

## Summary per procedure

| Procedure | Core rules | Claude Code yes/partial/stale/no | Codex yes/partial/stale/no | Gemini/AG yes/partial/stale/no | Copilot yes/partial/stale/no | ChatGPT yes/partial/stale/no |
|---|---|---|---|---|---|---|
| [Working style](../procedures/working-style.md) | 8 | 3/0/0/5 | 1/2/0/5 | 2/1/1/4 | 2/1/1/4 | 0/0/0/8 |
| [Verification](../procedures/verification.md) | 7 | 5/2/0/0 | 0/4/0/3 | 2/2/0/3 | 2/1/0/4 | 0/0/0/7 |
| [Permissions and safety](../procedures/permissions-safety.md) | 8 | 2/4/0/2 | 2/3/0/3 | 2/1/0/5 | 2/1/0/5 | 0/0/0/8 |
| [Model routing and delegation](../procedures/model-routing.md) | 7 | 6/0/0/1 | 1/3/0/3 | 0/1/0/6 | 0/0/0/7 | 0/0/0/7 |
| [Review loop](../procedures/review-loop.md) | 7 | 2/2/0/3 | 1/3/0/3 | 0/1/0/6 | 0/1/0/6 | 0/0/0/7 |
| [Git, worktrees, PRs and merge trains](../procedures/git-worktree.md) | 8 | 5/3/0/0 | 2/2/0/4 | 1/3/0/4 | 1/2/0/5 | 0/0/0/8 |
| [Parallel agent fleets, RAM preflight and orchestration limits](../procedures/fleets.md) | 7 | 6/1/0/0 | 1/2/1/3 | 1/1/1/4 | 1/1/1/4 | 0/0/0/7 |
| [Windows shells, paths and exit codes](../procedures/shells.md) | 7 | 6/0/0/1 | 3/1/0/3 | 0/0/0/7 | 0/0/0/7 | 0/0/0/7 |
| [MSVC, CMake and compiler-cache builds on Windows](../procedures/builds-msvc.md) | 6 | 6/0/0/0 | 2/3/0/1 | 0/0/0/6 | 0/0/0/6 | 0/0/0/6 |
| [Unreal Engine builds and automation](../procedures/builds-unreal.md) | 5 | 5/0/0/0 | 0/2/0/3 | 0/0/0/5 | 0/0/0/5 | 0/0/0/5 |
| [Bulk work through scripts](../procedures/scripts-bulk.md) | 5 | 5/0/0/0 | 4/0/0/1 | 0/0/0/5 | 0/0/0/5 | 0/0/0/5 |
| [Sonder local-model offload](../procedures/sonder.md) | 6 | 5/1/0/0 | 3/3/0/0 | 4/0/1/1 | 4/0/1/1 | 0/0/0/6 |
| [Delegating to other agent tools](../procedures/external-agents.md) | 6 | 6/0/0/0 | 0/5/0/1 | 0/1/1/4 | 0/1/1/4 | 0/0/0/6 |
| [Memory, self-improvement, backups and instruction-file upkeep](../procedures/memory-maintenance.md) | 5 | 4/0/0/1 | 2/0/2/1 | 1/1/0/3 | 1/1/0/3 | 0/0/0/5 |
| **All** | 92 | **66/13/0/13** | **22/33/3/34** | **13/12/4/63** | **13/9/4/66** | **0/0/0/92** |

## Rule by rule

### [Working style](../procedures/working-style.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Act when clear; ask at forks | yes | yes | yes | yes | no |
| Fix what you encounter | yes | no | no | no | no |
| Failure ledger for every failure | no | no | no | no | no |
| Build the seam; wire up orphans | no | no | no | no | no |
| No hardcoded user paths/drives | no | no | stale | stale | no |
| Goal ceilings; no new lanes near cap | no | partial | partial | partial | no |
| Static reasoning is not test proof | yes | partial | yes | yes | no |
| Plain-language first; °F alongside °C | no | no | no | no | no |

### [Verification](../procedures/verification.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| A stopped check reads as pass | yes | partial | yes | yes | no |
| Counts are floors; 0/1 tells | yes | no | no | no | no |
| State which proof you hold | yes | partial | yes | yes | no |
| RED/GREEN proof; stale binary | yes | no | partial | no | no |
| Zero-test run is not a pass | yes | partial | partial | partial | no |
| Tests that lie; PASS is a claim | partial | partial | no | no | no |
| Cheap-first, differential, adversarial | partial | no | no | no | no |

### [Permissions and safety](../procedures/permissions-safety.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Never weaken security; no bypass flags | yes | yes | yes | yes | no |
| Broadening needs authorisation; recovery | partial | yes | yes | yes | no |
| Secrets never to remote/cloud models | partial | partial | partial | partial | no |
| Destructive actions need approval | yes | partial | no | no | no |
| External writes need go-ahead | partial | no | no | no | no |
| Upstream bug reports vs. PR gate | no | no | no | no | no |
| Presets per user, never shipped | no | partial | no | no | no |
| Downloads: name file/source/size, then ask unless authorised | partial | no | no | no | no |

### [Model routing and delegation](../procedures/model-routing.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Orchestrator plans, delegates, integrates | yes | partial | no | no | no |
| Set model explicitly on delegation | yes | partial | no | no | no |
| Fit model and effort to task | yes | no | no | no | no |
| Escalate on risk; Ultra for divisibility | no | yes | no | no | no |
| Security/RE route, advisers text-only | yes | no | no | no | no |
| UX work to top creative model | yes | no | no | no | no |
| Confirm answering model from transcript | yes | partial | partial | no | no |

### [Review loop](../procedures/review-loop.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Plan-implement-test-build-review loop | yes | partial | no | no | no |
| Independent read-only reviewer verdict | yes | yes | partial | partial | no |
| Red-team lane for risky areas | no | no | no | no | no |
| Model output is a draft | partial | partial | no | no | no |
| Read all PR comments, bot first | no | no | no | no | no |
| Local gates when hosted CI capped | no | no | no | no | no |
| 2 cycles; security exception | partial | partial | no | no | no |

### [Git, worktrees, PRs and merge trains](../procedures/git-worktree.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Never commit to main | yes | partial | partial | partial | no |
| Stage explicit paths, no add -A | yes | yes | yes | yes | no |
| Never git stash multi-worktree | yes | yes | partial | no | no |
| Subagents push, coordinator opens PR | yes | no | no | no | no |
| Read all PR comments before merge | partial | no | no | no | no |
| Hosted CI blocked: local + reviewer | partial | no | no | no | no |
| Fresh worktree: copy ignored artifacts, base | yes | no | partial | partial | no |
| Force-push lease; touch restored files | partial | partial | no | no | no |

### [Parallel agent fleets, RAM preflight and orchestration limits](../procedures/fleets.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| RAM preflight GO/CAUTION/STOP | yes | yes | yes | yes | no |
| Ownership lists; one dispatcher suite | yes | partial | partial | partial | no |
| Concurrent builds and live-server cap | yes | stale | stale | stale | no |
| Agent watch every 30 min | yes | no | no | no | no |
| Turn caps, brief sizing, successors | yes | no | no | no | no |
| Resume: message OR continue | yes | no | no | no | no |
| Checkpoints; speculative parallelism | partial | partial | no | no | no |

### [Windows shells, paths and exit codes](../procedures/shells.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Check child exit code inside shell | yes | yes | no | no | no |
| No Windows drive paths to POSIX tools | yes | no | no | no | no |
| Heredoc backslash collapse; file tool | yes | no | no | no | no |
| wsl.exe -e, not outer $? | yes | no | no | no | no |
| PS 5.1 PSModulePath and UTF-16LE logs | yes | partial | no | no | no |
| Never MSYS find / | yes | yes | no | no | no |
| Output under ~100 KB | no | yes | no | no | no |

### [MSVC, CMake and compiler-cache builds on Windows](../procedures/builds-msvc.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| vcvars wrapper, CC/CXX=cl, raw command | yes | partial | no | no | no |
| Ninja MC; no bare /m | yes | yes | no | no | no |
| CMP0141/Z7 before project() | yes | partial | no | no | no |
| Stale sccache objects, RECACHE | yes | no | no | no | no |
| No-error-line build = toolchain problem | yes | yes | no | no | no |
| CTest TIMEOUT; no unbuilt IDE auto-fix | yes | partial | no | no | no |

### [Unreal Engine builds and automation](../procedures/builds-unreal.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| UHT masks C++ errors | yes | partial | no | no | no |
| Installed engine refuses client targets | yes | partial | no | no | no |
| Keep -ExecCmds quotes; timeout; kill tree | yes | no | no | no | no |
| Verdict from log, Found N | yes | no | no | no | no |
| Broken build deletes the gate | yes | no | no | no | no |

### [Bulk work through scripts](../procedures/scripts-bulk.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Over ~15 files, script it | yes | yes | no | no | no |
| Check script registry first | yes | yes | no | no | no |
| Stdlib, streaming, JSONL, dry-run | yes | yes | no | no | no |
| Bounded roots and timeouts | yes | yes | no | no | no |
| Throwaway scanner beats per-finding builds | yes | no | no | no | no |

### [Sonder local-model offload](../procedures/sonder.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Transformation vs recall | yes | partial | yes | yes | no |
| Private code on local tiers | yes | yes | yes | yes | no |
| Audit as junior's draft, record outcomes | yes | yes | yes | yes | no |
| Security models text-only advisers | yes | partial | stale | stale | no |
| Confirm which model answered / restart stale | yes | partial | no | no | no |
| Dogfood authority | partial | yes | yes | yes | no |

### [Delegating to other agent tools](../procedures/external-agents.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| External agents untrusted, READ-ONLY block | yes | partial | partial | partial | no |
| Verifier PASS is only a claim | yes | partial | no | no | no |
| AG commits only on prefixed branch | yes | no | no | no | no |
| Send success not delivery; step count | yes | partial | no | no | no |
| Codex via wrapper, quota, read-only | yes | partial | stale | stale | no |
| Security help: draft, no secrets | yes | partial | no | no | no |

### [Memory, self-improvement, backups and instruction-file upkeep](../procedures/memory-maintenance.md)

| Rule | Claude Code | Codex | Gemini/AG | Copilot | ChatGPT |
|---|---|---|---|---|---|
| Two memory systems | yes | stale | partial | partial | no |
| Self-improvement bar and no escalation | yes | stale | no | no | no |
| Backups automatic, runtime drive | yes | yes | yes | yes | no |
| Never hand-delete session history | yes | yes | no | no | no |
| Per-tool files in parity (gen_adapters) | no | no | no | no | no |
