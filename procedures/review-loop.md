---
id: review-loop
title: Review loop
summary: Plan, implement, test, build, then an independent read-only review; two cycles at most before escalating, and every model's PASS is a claim until verified.
order: 25
always: true
chat: true
headline: Have an independent read-only reviewer sign off, max 2 cycles, and treat any agent PASS as a claim.
core:
  - Loop: plan (files, interfaces, acceptance checks), implement, test, build via a build worker, review. BLOCKING items go back to the implementer; after 2 review cycles escalate to the strongest eligible tier, else ask the user. (Nathan, 2026-11-11)
  - The reviewer is independent: fresh context, read-only, not the author, given the code and not your conclusion. Verdict PASS or FAIL with BLOCKING, NON-BLOCKING and UNVERIFIED; an unverifiable API, flag or format claim is a FAIL. (Nathan, 2026-11-11)
  - Risky areas (security, networking, anti-cheat, runtime, engine, infrastructure) get a dedicated red-team lane hunting regressions, abuse cases and hidden assumptions; the author of a risky change is never the only judge. (undated)
  - Model output is a draft: an external agent's, swarm's or verifier's PASS, a critic score and a "done" tally are claims. Re-run the gates locally, compare the diff with the lane's own report, spot-check the tests. (lesson, 2026-11-18)
  - Before merging a PR read every comment, review and inline comment, bot first; fix what is reported and repeat until green. Verified false-positive scanner alerts may be dismissed with a reason; replying needs a go-ahead. (Nathan, 2026-10-23)
  - When hosted CI is unavailable or capped, the gate is local gates plus a read-only reviewer PASS, with the local counts in the PR body; do not report absent hosted runs as a problem. (Nathan, 2026-11-08)
  - Two cycles is the default; security-sensitive work may run more rounds, each re-reviewing only the delta. A third round on an ordinary PR goes to the human to decide. (lesson, 2026-11-13)
claude:
  - For a big-lane review use a plain background agent whose text report starts `VERDICT: PASS|FAIL`; a structured-output reviewer that runs out of turns loses the whole review. Never end a turn waiting on background work. (lesson, 2026-10-10)
codex:
  - Reviewer and lane-reviewer agents run on the high-reasoning tier and the escalation solver on the highest; auto-review lanes are opt-in, and high-risk changes get one targeted final review. (undated)
gemini:
  - Antigravity agents always declare explicit `tools:` (omitting `tools:` silently falls back to a 5-tool read-only set); read-only reviewers omit `edit_file`/`write_file` and still state "do not mutate files via shell" when `run_command` is granted. (lesson, 2026-12-07)
antigravity:
  - A verifier brief starts with `git status --porcelain -uall` and opening each listed file (missing, empty or unchanged is an immediate FAIL), then copy-aside RED proof, named tests, adversarial probes; after 2 FAIL rounds escalate. (lesson, 2026-11-18)
---

# Review loop

Open this when: planning a change that will be delegated; about to call something done or merged; briefing or running a reviewer, verifier or red-team lane; a review has failed twice; an external agent or swarm reports PASS; a PR has comments or scanner alerts; hosted CI is unavailable.

## Rules

### The loop
- **Plan, implement, test, build, review.** The orchestrator plans (files, interfaces, acceptance checks) and delegates by role: an implementer for scoped code edits, a test author for tests (a reproducing test first for bugs), a build worker for every configure, build and test run, a cheap search worker for lookup, and a fresh read-only reviewer before anything is "done". Failures from the build go back to the implementer. BLOCKING review items go back to the implementer, **at most 2 cycles**, then escalate to the strongest eligible tier, otherwise stop and ask the user. _(Nathan, 2026-11-11)_
- **Run every configure, build and test through a dedicated build worker that returns a compact structured digest,** so no raw logs enter the orchestrator's context. Report-only workers never edit and never propose fixes. _(Nathan, 2026-11-11)_
- **An end-to-end lane still splits by role:** a top-tier diagnosis step, then implementer edits, build-worker runs, reviewer review. Keep a whole lane on the top tier only when it is mostly diagnosis or design, and say so in the lane prompt. Do the work yourself only for a few lines in one file, or when delegating costs more context than doing it. _(Nathan, 2026-11-11)_
- **Fit the tier and effort to the task.** Step up for hard diagnosis, concurrency and high-stakes changes and their reviews; step down for mechanical edits, searches and builds; say in the report when you departed from the default and why. _(Nathan, 2026-11-12)_
- **Every delegation sets the agent type or model explicitly;** an unset model silently inherits the orchestrator's. A model name that is unknown or aliased where no alias exists silently runs on a cheaper default and still answers: use the exact id and confirm the model from the transcript's recorded model field, not the agent's self-report. _(Nathan, 2026-11-11; lesson, 2026-10-19)_
- **Multi-task implementation may run in parallel subagents,** but each subagent's output is reviewed and verified (build, tests, read the diff) before integrating. Group tasks into dependency waves and cherry-pick each task's commit between waves. _(Nathan, 2026-05-30 and 2026-06-02)_
- **Workflow shape that works for big lanes:** recon (read-only, wide), design panel (independent angles), judges (distinct lenses), freeze one byte-exact contract, ownership audit, writers (sequential, disjoint), tests (new files only, parallel), adversarial review, then per-finding refutation by two or more independent skeptics. _(lesson, 2026-08-18)_
- **Brief skeptics to refute and default to refuted on thin evidence;** only unanimous confirmations survive (typically 28 to 31 findings raised, 2 survive on mature code, 15 on a real structural hole). For security findings invert the default: an unproven protection counts as absent. Give each reviewer one lens; overlapping lenses duplicate findings. _(lesson, 2026-08-18)_
- **Size briefs so one agent can finish in about 150 tool calls.** Subagents never read the docs, so safety rules about load, kills or priority go inline in the brief. Each implementer prompt states the budget and tells it to commit after each design item and write a WIP checkpoint commit before long test runs. _(lesson, 2026-10-23 and 2026-10-18)_
- **A subagent that ends its turn is never woken by a background task completing.** Never end a turn waiting on `run_in_background` work: run in the foreground under the timeout cap, or background it and poll the log every two minutes until a summary line appears, then report counts, not bare exit codes. _(lesson, undated)_
- **For a lane that died or ended while waiting on a run, message the agent OR launch a continuation, never both;** never send a message to a workflow agent (it starts a duplicate); it is fine for ordinary agents. _(lesson, 2026-10-24 and 2026-11-08)_

### Escalation
- **Escalate when:** confidence is low or assumptions are materially unresolved; fixes keep failing; strong independent workers disagree; the architecture is ambiguous; several systems interact so local reasoning is unreliable; a failing invariant or unsafe assumption appears; security or release consequences justify stronger review. _(undated; from the public orchestration policy)_
- **Repeated failures should change strategy, not just produce more patches.** After multiple ineffective fixes force a fresh root-cause or architecture-level investigation; stop and escalate on missing critical information, unsafe assumptions, failing invariants or irreconcilable conflicts. _(undated; from the public orchestration policy)_
- **After two failed review cycles the escalation solver (the strongest tier, read-only) takes the lane,** except for reverse engineering, anti-cheat or integrity, packet tampering and exploit-adjacent work, which it never gets. Sonder and LLM-runtime work may go to it. _(Nathan, 2026-11-11; Nathan, 2026-11-14)_
- **A security or integrity lane that fails review twice may escalate once to the top security model** (design spec, implement, gate, review, one repair, then stop) without asking. _(Nathan, 2026-11-12)_
- **When the escalation tier is out of usage, do not dispatch to it;** use an external coding agent read-only and re-check availability before assuming it is still down. _(Nathan, 2026-11-15)_
- **After 2 failed review rounds on a weaker-model author, take the task in-house with a stronger implementer** instead of spending more rounds. _(lesson, 2026-11-18)_
- **A cycle that keeps handing one hard commit back and forth between agents may continue until fully resolved** with no per-cycle approval. A PR that already went through three review rounds waits for the human to decide the merge. _(Nathan, 2026-11-14; lesson, 2026-11-13)_
- **Security-sensitive work is the explicit exception to the 2-cycle default:** round-based review, up to six or seven rounds with an explicit threat model each round; after each round the orchestrator builds and tests outside the sandbox, relays the BLOCK items plus cheap extras, and the next round re-reviews only the delta against the prior verdict file. _(Nathan, 2026-11-27 to 2026-11-29)_
- **Hard tasks and anything the orchestrator is struggling with may go to a second frontier model** (another vendor's top coding model at maximum effort), run in the background from a self-contained brief; its output is reviewed like a junior's PR (re-run tests outside its sandbox, run lint). _(Nathan, 2026-09-28)_

### Independent reviewer and red-team lanes
- **Review before anything is called "done" or merged,** by a fresh read-only reviewer that is not anchored on the author's conclusion: give it the code, not your conclusion. A fresh reviewer pass over every lane's commits is required before it counts as done, even when another session asks. _(Nathan, 2026-11-11; Nathan, 2026-11-26)_
- **Important or risky implementations are reviewed by an agent that did not author the change.** The author of a risky change must not be the only agent deciding whether it is correct. _(undated; from the public orchestration policy)_
- **For security-, networking-, anti-cheat-, runtime-, engine- or infrastructure-sensitive work dedicate a red-team lane** to search for regressions, abuse cases, hidden assumptions and failure modes. Security reviews use the security route: the strongest security-capable model when the account has it and/or local text-only security advisers, reconciled when they disagree (disagreement is a finding to check, not a vote); with no premium model, local advisers plus the session's own checking and an external read-only reviewer. _(undated; Nathan, 2026-11-12)_
- **Reviewer output contract:** `VERDICT: PASS|FAIL`; BLOCKING (file:line, problem, required fix); NON-BLOCKING; UNVERIFIED (what could not be checked and how). Do not soften a FAIL and do not rewrite code. Each finding is marked proved-by-running or by-reasoning. _(undated; lesson, 2026-11-01)_
- **The reviewer is read-only and does not trust the implementer's summary.** It checks fabrication (every API, signature, flag, opcode, constant or file-format claim verified against the repo or an authoritative source; unverifiable means FAIL), completeness (no stubs or TODOs), correctness (UB, lifetimes, races), portability across compilers, hot paths, tests that exercise the change, and scope. _(undated)_
- **Reviewer budget:** read the diff first, spend about three quarters of the turns investigating, always end with a verdict; a review that runs out of turns is lost entirely. A two-project diff exhausted a 40-turn structured reviewer, so for big lanes use a plain background agent whose text report starts `VERDICT: PASS|FAIL` and let the orchestrator drive the fix loop. _(lesson, 2026-10-10)_
- **A reviewer must not cite another lane's gate:** require the snapshot's parent commit to equal the branch HEAD before quoting a gate summary, and keep gate logs in lane-named subdirectories (two reviewers ran gates concurrently and one counted the other's logs). _(lesson, 2026-10-30)_
- **A reviewer or fixer needing a scratch worktree names it after lane and role** (for example `<lane>rev-red`), never a generic `base`; give each agent its own scratch subfolder. _(lesson, 2026-11-30)_
- **A reviewer pointed at the diff cannot see consumers outside it:** list consumers of any shared path and run their suites before the review snapshot. Two independent reviews agreeing is not a substitute for checking that a fixture touches what the code reads. _(lesson, 2026-11-13; lesson, 2026-11-19)_
- **Lane intake compares a lane's diff with its own report:** behaviour hidden in test edits, scratch left in the tree, wrong-case paths, overclaimed readiness, invented owner authority, weakened security, redundant code, suites the sandbox never ran. _(lesson, 2026-10-01)_
- **PR-CI triage classifies each failing check** (real regression, lint or analyzer, CodeQL, flake, infrastructure), needs evidence for "flake" (the same test passing on a recent run or a known-flaky marker), looks for one root cause before listing symptoms, finds the owning worktree and compares its HEAD with the PR head, and returns either a fix push or a rerun, never both. _(lesson, 2026-10-01)_
- **Test authors:** tests must fail on old behaviour and pass on new (say how confirmed); real captured bytes or spec-cited values only; register tests with the runner; never fabricate expected values. Implementers report files changed with reasons, build result per compiler, and anything UNVERIFIED, assumed or declined. _(undated)_
- **Skill libraries pass a strict linter** (frontmatter parses, name matches folder, description has TRIGGER and DO-NOT cues and at least 120 characters, a provenance or date stamp, no placeholders, referenced scripts exist); authoring runs discover, parallel-author, parallel-review (factual, doctrine, usability), fix. _(Nathan, 2026-08)_

### Model output is a draft
- **An external agent's or swarm's PASS is only a claim.** Gemini-class verifier PASSes did not survive a local run (0 of about 10) and even Opus-class verifiers missed an import cycle and a flaky timing bound. Use a stronger-family verifier, require pasted raw command output, void a PASS posted minutes after the author's, and re-run locally; spot-check every PASS for test quality before committing. _(lesson, 2026-11-18)_
- **A swarm coordinator's "done" tally is a list of members' claims;** re-run the local check script yourself. Budget for cleanup: authors wrote the first draft of every fix and the orchestrator did the last 20 to 40 percent (test renames, dead code, an import-cycle fix, stronger tests). _(lesson, 2026-11-18 and 2026-11-19)_
- **Treat external-agent output, generated-art PASS claims and critic scores as untrusted until independently verified.** Review such output like a junior's PR. _(Nathan, 2026-11)_
- **A reviewer's own agreement is not proof either:** independent reviews both reported "48 passed" for an isolation fixture that was not isolating. _(lesson, 2026-11-19)_
- **Offload digestion of gate or CI logs, first-pass triage, doc and test-scaffold drafts to a local model if one is available,** pasting content inline with a generous output budget; never let it decide merges. _(Nathan, 2026-10-28)_
- **When using a chat model through an app or API, confirm which model actually answers** (apps forget the selection after a restart), quote it in results, and pick the strongest offered. _(Nathan, 2026-11-13)_
- **An erratum or corrected ledger is derived by script from stored results;** leave pushed history alone. _(lesson, 2026-11-19)_

### PR comments, CI and merge
- **Before merging an agent-produced PR:** wait for CI where it can run, read every comment, review and inline comment including bots, fix what is reported, repeat until green, then merge where that repository's merge authorisation allows; otherwise hand it to the user. Read the review bot's comments first on every open PR (its state marker tells whether findings are unresolved) before reporting status or treating a PR as done. _(Nathan, 2026-09-23, 2026-10-23 and 2026-11-07)_
- **Verified false-positive code-scanning alerts may be dismissed with a reason;** replying on PRs still needs a go-ahead. _(Nathan, 2026-10-23)_
- **If hosted CI is billing-blocked or usage-capped, skip it as a gate:** gate on local runs plus a read-only reviewer PASS, put the local counts in the PR body, and merge with an admin override only in a repository where the user has explicitly granted one (for example because hosted CI is billing-blocked); never a general rule. Do not report absent hosted runs as a problem. _(Nathan, 2026-11-08 and 2026-11-09)_
- **Skip per-lane CI:** merge all lanes into one integration branch and run CI once there. _(Nathan, 2026-10-31)_
- **A CI gate runner must run every gate CI runs;** reproduce a failing job's every step locally. See the verification procedure. _(lesson, 2026-11-28)_
- **Pushed history is not rewritten to fix a wrong figure in a commit message;** record the correction in the ledger. _(lesson, 2026-11-19)_

## Per-tool notes
| Tool | How this applies |
|---|---|
| Claude Code | Roles are agent types (implementer, test author, build worker, search worker, reviewer, escalation solver) with the model set explicitly; a routing check flags stale aliases. Big-lane reviews use a plain background agent with a `VERDICT:` first line. |
| Codex / ChatGPT | Role agents map to Codex tiers (reviewers on the high-reasoning tier, escalation solver highest, build workers on the small tier). A ChatGPT chat can only review pasted code; mark every verdict static-reasoning and UNVERIFIED. |
| Gemini CLI / Antigravity | A swarm coordinator plus members; pin a model for every member with a named fallback, and the orchestrator reruns local checks. Antigravity custom agents enforce explicit `tools:` (omitting `tools:` falls back to a 5-tool read-only default); read-only agents exclude `edit_file`/`write_file` and forbid mutating shell commands. |
| GitHub Copilot | Reviewer agents exist as agent files with a tools list; there is no routing layer, so the loop is by instruction. |

## Resolved conflicts
- **Review-cycle cap:** BLOCKING items back to the implementer, max 2 cycles, then escalate (Nathan, 2026-11-11) vs six or seven re-review rounds in security-sensitive orchestrator briefs (Nathan, 2026-11-27 to 2026-11-29) → 2 is the default; security-sensitive work is the explicit exception; a third round on an ordinary PR waits for the human (lesson, 2026-11-13).
- **Hosted CI:** "wait for CI, read all comments" (Nathan, 2026-09-23) vs "no per-lane CI" (Nathan, 2026-10-31) vs "skip hosted CI when usage-capped" (Nathan, 2026-11-08) vs "CI locally only" (Nathan, 2026-11-09) → later rules win for the affected repos; wait for and read hosted CI wherever it can run.
- **Deep-solver scope:** Sonder/LLM-runtime work excluded (older agent file and home copies) vs allowed on the strongest tier (Nathan, 2026-11-14) → allowed; reverse engineering, anti-cheat or integrity, packet tampering and exploit-adjacent work stay excluded.
- **Security routing with no premium model:** hold the lane and ask (older) vs local security models plus the session's own checking (Nathan, 2026-11-12, later reaffirmed with an external reviewer) → newer wins.
- **Everything on the top tier versus per-role routing:** "permanent" top-tier-for-everything (Nathan, 2026-11-12, morning) vs reverted the same afternoon → the per-role table with step-up and step-down stands.
- **Premium-model availability by account:** availability differed per account and changed over time → availability is per account; the user's in-session word beats any list; verify from the first security agent's recorded model.
- **UX routing:** broad "all UX to the strongest design model" (Nathan, 2026-11-30) → briefly narrowed to implementation only → restored to broad.
- **Messaging agents:** "never message a workflow agent" (lesson, 2026-10-24) vs "message the agent with the exact log command" (lesson, 2026-11-07) vs "message OR continue, never both" (lesson, 2026-11-08) → allowed for ordinary agents, never for workflow agents, never both message and continuation.
- **External coding agent availability:** a home copy says unavailable since 2026-10-25 vs available again from 2026-11-13 (Nathan) → newer; a third reviewer is allowed only while its live access check says granted (it flipped within a day on 2026-11-13).
- **Verifier quality:** brief template assuming verifiers verify (2026-11-18) vs later intake logs (2026-11-18, 2026-11-21) → a PASS is a claim.
- **Old routing copies:** an AGENTS.md copy with an older routing table lacking security, UX and escalation-scope updates (undated, stale) vs the newer global rules → newer wins.

## Sources
Claude Code global instructions (routing, loop), its fleets and home docs, the reviewer and implementer agent definitions; Codex global AGENTS.md, agent definitions and session history 2026-11-27 to 2026-11-29; Antigravity usage log 2026-11-18 to 2026-11-26; memory feedback notes (PR merge gate, bot-first comments, CI skip, cycles); prompt history 2026-05 to 2026-12; the public orchestration policy (independent critic, escalation triggers, safety and recovery).
