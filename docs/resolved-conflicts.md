# Resolved conflicts

Every contradiction found while merging the per-tool rules into [`../procedures/`](../procedures/) (88 in all). Policy: the newest dated rule wins; an explicit instruction from the user beats an undated or generated rule of the same date; a later lesson that refines rather than reverses an earlier rule is merged in; the user's word inside a session beats a document's per-account list. Each procedure repeats its own conflicts under "Resolved conflicts". "Policy, 2026-09-06" means this repository's earlier `docs/orchestration-policy.md`.

## [Working style](../procedures/working-style.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Goal ceilings vs open-ended/max-lanes requests | open-ended, no agent cap (Nathan, 2026-05-20/06-16); mandatory ceilings (Codex global, undated) | time-boxed goal, maximum-lanes request (Nathan, 2026-12-01/12-02) | User's stated end is that goal's ceiling; max-lanes lifts the fan-out cap for that session only; otherwise default ceiling + 2-infra-failure stop |
| No-cap speed vs usage cap | "maximum speed, no cap" (history, 2026-06-16) | no new lanes at ~90% usage (Nathan, 2026-11-12) | Newer wins above threshold |
| Hardcoded drive vs temp on secondary drive | no hardcoded drive letters (Nathan, 2026-07-02) | all temp/gate/log output on large secondary drive (Nathan, 2026-11-21) | Resolve drive at runtime via env/flags; letter never committed |
| Autonomy vs paused task | general act-when-clear (undated) | do not substitute a model for a paused task (Nathan, 2026-11-27) | Specific instruction wins |
| Stale global copies | Gemini/Copilot global generated 2026-09-23; Codex home copy search-and-replaced | hand-edited Claude global (2026-11-30) | Newer wins; procedure supersedes all copies |

## [Verification](../procedures/verification.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Restore by copy | touch after Copy-Item (lesson, 2026-09-25) | prefer git checkout (2026-10-11); harness touches every restored file (2026-11-26) | Do both: git-aware restore AND touch; print LastWriteTime |
| Opposite exit-code hazards | killed process exits 0 (lesson, 2026-08-18) | Start-Process -PassThru null code (lesson, 2026-11-18) | Log is the verdict; wrappers write UNKNOWN |
| Waiting on long runs | foreground slot commands (2026-10-24); detached start/wait pair (2026-10-25) | foreground cannot pass 10-min cap; max timeout + poll log (lesson, 2026-11-07) | Newest: max timeout, poll log ~2 min, never end turn with unread run |
| Test-run guard coverage | Codex copy lacks dotnet check (undated) | Claude hook has dotnet check (lesson, 2026-10-10) | dotnet check applies everywhere |
| Build invocation | pre-wrapper vcbuild command (stale) | build wrapper already wraps env (Nathan, 2026-07-13) | Wrapper; never pre-wrap |
| Verifier trust | brief assuming verifiers verify (2026-11-18) | verifier PASSes failed intake (2026-11-18, 2026-11-21) | PASS is a claim; re-run locally |

## [Permissions and safety](../procedures/permissions-safety.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Downloads | list file/source/size then ask (global, undated) | pre-authorisation scoped to the Sonder work (Nathan, 2026-11-28); portable tools OK (2026-11-03) | Global rule stays ask-first; 2026-11-28 permission is project-scoped (moved to sonder); drivers/system settings/elevated/vendor installers always need OK |
| Documented posture vs a user's own config | follow target tool's sandbox, no allow-lists (Codex global, undated) | a user's own permissive config | Config is one user's choice, not shipped; prose rule + hooks are shared policy |
| Presets vs never-weaken | permissive tool presets (auto-execution, allow-all, unrestricted approval) | never-weaken hard limit (Nathan, undated) | Parity of rules != parity of posture; presets per user, never default |
| AG and security work | security kept away from AG (pre-2026-11-19); content screen (lesson, 2026-11-19) | anti-cheat allowed (Nathan, 2026-11-19); Sonder security + local commits (Nathan, 2026-11-21) | Newest; draft/read-only review only, never reviewer of record |
| AG git writes | no git writes at all (lesson, 2026-11-18) | commits on pre-created branch (Nathan, 2026-11-21) | Commits on that branch only; stash/push/PR banned |
| Stash | AG verifier recipe used stash (2026-11-18) | guardrail denies bare stash; recipe replaced by copy-aside | `stash push -u -m <tag>` only |
| Security with no premium model | hold lane and ask (older) | local security models + own checking (Nathan, 2026-11-12) | Newer route; availability per account, user's word beats list |
| Generated-code safety | sandboxed model-written Python (lesson, 2026-11-01) | closed recording, trusted replay (lesson, 2026-11-16) | Newer design; old sandbox facts only for trusted replay; opt-out not authorised |
| Public vs private PR rules | public policy: automatic PR/CI repair, merge-when-green | private: subagent PR creation is denied external write (lesson, 2026-10-01) | Different contexts; coordinator opens, and merges where authorised; blocked write reported |
| Cloud-tier opt-in vs local-only security | Gemini/Copilot global allows cloud tiers after opt-in (2026-09-23) | security on local models (Nathan, 2026-11-12) | Opt-in, non-secret, public context only |
| External coding agent availability | home copy: unavailable since 2026-10-25 | available again (Nathan, 2026-11-13) | Newer; only live access check authoritative |

## [Model routing and delegation](../procedures/model-routing.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Security with no strongest model | hold the lane and ask (CLAUDE.md, undated) | local security models plus own checking (Nathan, 2026-11-12); reaffirmed with cyber-access reviewer and AG (2026-11-13, 2026-11-27) | fallback route stands |
| Deep-solver and Sonder/LLM-runtime work | excluded (Codex deep-solver toml, project AGENTS.md copy, undated) | allowed (Nathan, 2026-11-14) | allowed; RE/anti-cheat/exploit stay excluded; Codex toml stale |
| UX routing | all UX to top creative model (2026-11-30) then narrowed to implementation | restored broad (Nathan, 2026-11-30) | broad rule |
| Everything on top model, permanent | Nathan instruction 2026-11-12 | reverted same afternoon | per-role table stands |
| Strongest-model availability by account | a fixed per-account list / probes | the user's in-session statement | user's in-session word beats list; verify transcript |
| Headless CLI and Mythos | early note CLI answers (self-report) | corrected 2026-11-11 | CLI falls back silently |
| Model refresh cadence | weekly, 7 probes (2026-11-11) | monthly, 4 probes (Nathan, 2026-11-11) | monthly/4 |
| Policy "Astra Max for security-sensitive reasoning" | orchestration-policy.md, 2026-09-06 | security route and deep-solver exclusions (Nathan, 2026-11-12+) | newer route governs RE/anti-cheat/exploit; escalation tier still ok for ordinary security design |
| Default Codex owner effort | policy: Astra High (2026-09-06) | codex config default astra ultra (undated) | unresolved by date; both kept with scope |
| Codex availability | "no longer available 2026-10-25" mirrors (stale) | available again (Nathan, 2026-11-13) | available |
| Delegation direction | Gemini file: Claude is an approved offload lane | Claude rules: Claude orchestrates, AG untrusted drafter | tool-neutral phrasing |

## [Review loop](../procedures/review-loop.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Review-cycle cap | max 2 cycles (Nathan, 2026-11-11) | 6-7 rounds for security work (Nathan, 2026-11-27..29) | 2 default; security exception; 3rd PR round to human (2026-11-13) |
| Hosted CI | wait for CI, read comments (2026-09-23) | no per-lane CI (2026-10-31); skip when capped (2026-11-08); local only (2026-11-09) | Later rules for affected repos; wait wherever CI can run |
| Deep-solver scope | LLM-runtime excluded (older agent file/copies) | allowed (Nathan, 2026-11-14) | Allowed; RE/anti-cheat/exploit stay excluded |
| Everything on top tier | permanent all-top-tier (Nathan, 2026-11-12 am) | reverted same afternoon | Per-role table with step-up/down |
| Premium-model availability by account | a fixed per-account list | the user's in-session statement | Per account; user's word beats list; verify from transcript |
| UX routing | all UX to strongest design model (Nathan, 2026-11-30) | narrowed to implementation, then restored broad | Broad |
| Messaging agents | never message workflow agent (2026-10-24) | message the agent (2026-11-07); message OR continue (2026-11-08) | Ordinary agents only; never both |
| Verifier quality | brief assuming verifiers verify (2026-11-18) | intake failures (2026-11-18, 2026-11-21) | PASS = claim |
| Old routing copies | AGENTS.md copy with old routing table (stale) | newer global rules (2026-11) | Newer wins |

## [Git, worktrees, PRs and merge trains](../procedures/git-worktree.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Who opens/merges PRs | public policy: auto-repair and merge-when-green where permitted, silent on who opens (undated) | subagents push, coordinator opens/queues (lesson, 2026-10-01); bypass pathway + merge train statements (Nathan, 2026-11-27) | Subagents push; coordinator opens/queues; merge-when-green only under per-repo authorisation with green checks on current head, never covering security review |
| Hosted CI gating | wait for CI, read all comments (Nathan, 2026-09-23); no per-lane CI (Nathan, 2026-10-31) | skip hosted CI when usage-capped (Nathan, 2026-11-08); CI locally only (Nathan, 2026-11-09) | Read all comments always; hosted CI gates only where it can run; else local gates + read-only reviewer PASS; lanes get CI once at integration |
| Restore by copy | touch after Copy-Item (lesson, 2026-09-25); prefer git checkout, never copy a backup (lesson, 2026-10-11) | harness must touch every restored file (lesson, 2026-11-26) | Prefer git restore AND touch every restored file |
| Never commit to main vs dogfood authority | standing commit/push authority for a tool repo (Codex global, undated) | use branch, PR, merge train (Codex memories, 2026-11-16) | Branch + PR/train; never main |
| Review-cycle cap | max 2 cycles (undated) | 6-7 rounds on security work (briefs 2026-11-27..29); third round waits for human (lesson, 2026-11-13) | 2 default; security work explicit exception; round 3 human decides |

## [Parallel agent fleets, RAM preflight and orchestration limits](../procedures/fleets.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Kernel pool in preflight | blocking; process launches "ruled out" as leak source (Oct 2026) | advisory/CAUTION (lesson, 2026-08-06); GPU-driver per-exit leak (2026-11-16); hidden-commit leak (2026-11-27) | Advisory only; diagnose which leak first |
| Concurrent builds 2 vs 3, live-server case | at most 2 (Codex global, Gemini copy, undated) | ~3, engine build double (Claude, verified 2026-08-17); live cap 2->3 (Nathan, 2026-10-12); slot gate 3 but 1 slot while live (Nathan, 2026-10-25) | ~3 locally; with a live server <=3 lanes (2026-10-12), 1 local slot (2026-10-25), back to 2 lanes on tick overruns; older 2 stale |
| RAM hold floor with live server | hold builds only below ~2 GB, "build anyway" over 5 GB hold (Nathan, 2026-10-13) | slot gate waits for 5000 MB while live after memory pressure froze live world (Nathan, 2026-10-25) | 2 GB floor without live server; 5000 MB gate with live server |
| Bounded waves vs max lanes | <=16 children/wave, no continuous fill (Codex global, undated); no new lanes near 90% usage (Nathan, 2026-11-12) | explicit maximum-lanes requests (Nathan, 2026-11-27, 2026-12-01/02) | Later requests lift bound for that session only |
| Turn caps | implementer 60, reviewer 40->80 | 200 (Nathan, 2026-10-15); big lanes still die ~200 (lesson, 2026-10-18, 2026-11-08) | Raised caps stand; brief sizing ~150 calls + chained successors |
| Subagent background vs foreground | foreground slot commands (lesson, 2026-10-24); detached start/wait (2026-10-25) | foreground cannot hold past 10-min cap (lesson, 2026-11-07) | Max timeout then foreground log polling; start/wait pair allowed |
| SendMessage | never message workflow agent (2026-10-24) | message agent with log command (2026-11-07); message OR continue, never both (2026-11-08) | Ordinary agents ok; never workflow agents; never both paths |

## [Windows shells, paths and exit codes](../procedures/shells.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Heredocs | quoted heredoc collapses backslashes, use file tool (shells doc, 2026-08-31) | send remote script on stdin via quoted heredoc (shells doc, 2026-11-16) | both hold: heredoc only for backslash-free text; else file tool; verify landed bytes |
| Python on Git Bash | put python3 shim on PATH (shells doc, 2026-09-23) | bare python3 -c can block, avoid fallback chain (2026-09-30); write hooks in Node (2026-10-01) | avoid stub via real interpreter path; shim only for third-party scripts |
| Exit codes | killed process exits 0 (verification) | Start-Process -PassThru ExitCode null (shells doc, 2026-11-18) | log/tool evidence is the verdict |
| PS 5.1 UTF-8 | -Encoding utf8 as log fix (shells doc, 2026-10-13) | Set-Content -Encoding utf8 adds BOM breaking strict parsers (memory, 2026-07-01) | utf8 for grep-read logs; Python/editor tool for source files |
| Stale Codex home copy | mangled-path Codex copy (tool-generated, undated) | Claude docs | Claude docs win |

## [MSVC, CMake and compiler-cache builds on Windows](../procedures/builds-msvc.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| CMP0141 placement | set policy default phrasing (builds doc, 2026-08-18) | CMAKE_POLICY_DEFAULT after min-required <3.25 is ineffective (2026-11-19) | guarded cmake_policy(SET CMP0141 NEW) before project() |
| Poisoned-object remedy | report-only, manual delete (2026-09-30) | wrapper auto-remedy (2026-11-26); repo script has none (2026-11-27) | newest wins; use global wrapper |
| Build entry point | always vcvars with CC/CXX pinned (Codex global, 2026-07-09) | only via wrapper (Claude global, undated) | wrapper does vcvars; pass raw command only (memory, 2026-07-13) |
| Repo /Z7 advice | repo doc without before-project() requirement (undated) | lessons 2026-08-18, 2026-11-19 | specific newer lessons win |

## [Bulk work through scripts](../procedures/scripts-bulk.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Offload capacity | 3 slots, -n 6 (2026-09-29) | 5 slots, -n 4, local slots (2026-09-30) | newer wins |
| Repo scripts doc | dry-run with diff (repo, undated) | plus verification/shrink-floor (undated) | merged, repo doc was a subset |

## [Sonder local-model offload](../procedures/sonder.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Dogfood push vs never commit to main | Codex global standing push authority (undated) | branch/PR/merge-train (lesson, 2026-11-16) | branch via PR |
| Runtime policy edits | do not edit live policy (earlier) | allowed via admin with backup (Nathan, 2026-11-30) | allowed with backup |
| Loaded-model limit | 1 (2026-10-08 / guard) | 2 (Nathan, 2026-11-14) | 2 |
| Learned-offload model | 2026-10-08 morning trial (7B legacy, CPU) | evening rebind (GPU tiers) | rebind |
| Security 9B quant | Q8_0 default | Q4_K_M (Nathan, 2026-11-13) | Q4_K_M |
| Inference backends | multiple backends | one in-house runtime (Nathan, 2026-11-27) | one runtime |
| Single code tier in Gemini/Copilot copies | 2026-09-23 copies | tiers + security models (2026-11) | newer wins |
| Downloads | global ask-first download rule (undated) | pre-authorisation for the Sonder work's downloads (Nathan, 2026-11-28) | Scoped to that project only; global rule unchanged |

## [Delegating to other agent tools](../procedures/external-agents.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Codex availability | project mirror/Gemini/Copilot copies (2026-09-23, 2026-10-25) | Nathan, 2026-11-13 | available |
| Security-program access | granted 2026-09-27; banner not granted | granted again 2026-11-13 | only live check counts |
| AG and integrity work | kept from AG; content screen (2026-11-19) | anti-cheat allowed (Nathan 2026-11-19), security + commits (Nathan 2026-11-21) | newest wins; draft never reviewer of record |
| AG git writes | no git writes at all (2026-11-18) | commits on pre-created branch (Nathan, 2026-11-21) | commits allowed there; stash/push banned |
| AG step status 8 | possibly dead (2026-11-08) | still generating (2026-11-18) | still generating |
| AG model names | short names / UI-only (2026-11-08) | full ids work (2026-11-18) | full ids |
| AG verifier quality | brief assumed verifiers verify (2026-11-18) | PASSes failed intake (2026-11-18, 2026-11-21) | PASS is a claim |
| AG Claude quota | use Opus/Sonnet in AG (2026-11-18) | quota exhausted ~35 min (2026-11-21, 2026-11-26) | short bursts, Gemini fallback |
| Codex retry/hang diagnosis | hang inside Codex, retrying burns session (2026-10-11 am) | TEMP-size root cause + wrapper retry option | newer |
| Stash in verifier recipe | stash-based RED proof (2026-11-18) | copy-aside (2026-11-18 later) | copy-aside; stash banned |
| Delegation direction | Gemini file approved offload lane | Claude orchestrator | tool-neutral |

## [Memory, self-improvement, backups and instruction-file upkeep](../procedures/memory-maintenance.md)

| Topic | Older | Newer | Resolution |
|---|---|---|---|
| Source of per-tool files | Codex global 2026-07/08, home copy ~2026-11-14, Gemini/Copilot copy 2026-09-23 | Claude file current to 2026-11-30; generated adapters | Generated adapters win; stale copies replaced |
| Memory location in older copies | previous profile slug + .remember buffer (Codex global, 2026-07/08) | current profile layout + Codex memory folders (2026-11) | Current layout; resolve slug at runtime |
| Self-improvement target | improve ~/.claude (Codex global) vs ~/.Codex (home copy, nonexistent) | each tool's real home (2026-11) | Each tool improves its own real home and logs there |
| Model refresh cadence | weekly, 7 probes | monthly, 4 probes (Nathan, 2026-11-11) | Monthly |
