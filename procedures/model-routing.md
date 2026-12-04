---
id: model-routing
title: Model routing and delegation
summary: Route work by role to the cheapest model that reliably does it; set the model explicitly, escalate on risk not size, and verify which model answered.
order: 20
always: true
chat: false
headline: Delegate by role, set the model explicitly, escalate on risk, verify who answered.
core:
  - The orchestrator plans, splits, writes acceptance checks, delegates, integrates and decides; it edits itself only for a few lines in one file or when delegating costs more context than doing it. (undated)
  - Delegate by role and set the model or agent type explicitly on every delegation: an unset model silently inherits the orchestrator's most expensive model. (lesson, 2026-10-19)
  - Fit model and effort to the task: step up for hard diagnosis, concurrency, high-stakes changes and their reviews; step down for mechanical edits, searches, builds, test runs; say when you depart from the role table. (Nathan, 2026-11-12)
  - Escalate for uncertainty, risk, ambiguity or repeated failure, not for size; use Ultra or parallel workers for divisibility, not for difficulty. Cheap workers gather evidence first. (policy, 2026-09-06)
  - Security, RE, anti-cheat and exploit-adjacent work goes to a security-specialised model when the account has it and/or local security models as text-only advisers, never the escalation tier; check output against code. (Nathan, 2026-11-12)
  - All UX work (ideas, design, UI code, UX reviews) goes to the designated top creative model, keeping the role's agent type. (Nathan, 2026-11-30)
  - Confirm which model answered from the transcript's model field, never the model's self-report; an unknown model id silently runs on a weaker default and still answers. (lesson, 2026-11-11)
claude:
  - Use the aliases haiku / sonnet / opus / fable in agent definitions and delegation calls; never pin an older full id. A non-blocking PreToolUse hook reminds when an Agent call or a workflow agent() names no model. (Nathan, 2026-11-11)
  - The strongest security model (Mythos) is reachable only as a Workflow agent in a desktop session, with its full id, never an alias; the Agent tool's model enum and the headless CLI fall back silently. (lesson, 2026-11-11)
codex:
  - Codex role tiers in use: build-runner luna medium, implementer and test-author sol high, reviewer astra high, deep-solver astra ultra; sub-agent default sol high. (undated, agent files)
gemini:
  - Gemini CLI and Antigravity rule files carry no routing of their own; this table is the routing. In Antigravity pass full model ids, never short names or "pro", and check the real model via metadata. (lesson, 2026-11-18)
---

# Model routing and delegation

Open this when: delegating to any agent, subagent, workflow or external tool; choosing a model or effort level; a task looks hard, risky or security-related; a delegation result looks too cheap or too easy to be right; model ids look stale.

## Rules

### Orchestrator and roles
- **The orchestrator plans, splits work, writes acceptance checks, delegates, integrates and decides.** It does code edits itself only for a few lines in one file, or when delegating costs more context than doing it. _(undated)_
- **Delegate by role.** Scoped code edits go to an implementer (mid tier). Tests go to a test-author (mid tier), with a reproducing test first for bugs. Every configure, build and test run goes to a build-runner (cheapest tier) so raw logs never enter the orchestrator's context. Codebase search and file location go to a read-only explorer (cheapest tier). Review before anything is "done" or merged goes to a fresh, read-only reviewer (top tier). Escalation after two failed review cycles goes to a deep-solver (strongest reasoning, read-only). _(undated)_
- **An end-to-end lane (investigate, fix, test) still splits by role.** Orchestrator-tier diagnosis, then implementer edits, build-runner runs, reviewer review. Keep a whole lane on the top model only when it is mostly diagnosis or design, and say so in the lane prompt. _(undated)_
- **Standard loop:** plan (files, interfaces, acceptance checks), implementer, test-author for non-trivial changes, build-runner (failures go back to the implementer), reviewer (BLOCKING items go back to the implementer, maximum 2 cycles), deep-solver if eligible, otherwise stop and ask the human. A PR that went through a third review round waits for the human to decide the merge. _(undated; lesson, 2026-11-13)_
- **Default owner and effort when no role fits.** Interactive coding and unattended goal work default to the strong tier at high effort, with aggressive delegation when useful. Cheap tiers handle search, inventory, documentation, repetitive edits, simple tests, logs, classification and mechanical verification; the mid tier handles ordinary implementation, tests, routine refactors, migrations and known-pattern fixes; the strong tier at high or extra-high handles difficult implementation, debugging and integration-heavy subsystem work. _(policy, 2026-09-06)_

### Set the model explicitly
- **Every delegation names its model or agent type.** An unset model silently inherits the orchestrator's (most expensive) model. This overrides any generic advice from other skills to omit the model. _(lesson, 2026-10-19)_
- **Fit model and effort to the task.** The role table is a default, not a fixed assignment. Step up (stronger model, higher effort) for hard diagnosis, concurrency, protected or high-stakes changes and their reviews; step down for mechanical edits, searches, builds and test runs. Never put everything on one model. Say in the report when you departed from the table and why. _(Nathan, 2026-11-12)_
- **A one-line model instruction given mid-task is about that moment's work.** Confirm before writing it into standing routing. An "everything on the top model, permanent" instruction was reverted the same afternoon and the agent definitions were restored byte-for-byte from backups; the per-role table with step-up and step-down stands. _(lesson, 2026-11-12)_
- **Do not substitute a different model for a task the user paused "until model X resets" without asking.** _(Nathan, 2026-11-27)_
- **A model swap compares a separately tagged candidate on the same tasks before the default changes, and keeps a rollback.** _(Nathan, 2026-11)_
- **When the deep-solver tier is out of usage, do not dispatch to it.** Route that work read-only to the external coding agent and re-check availability before assuming it is still down. _(Nathan, 2026-11-15)_
- **Hard tasks and anything the orchestrator is struggling with may go to a second frontier model (another vendor's top coding model at maximum effort), run in the background from a self-contained brief.** Review its output like a junior's PR: re-run tests outside its sandbox, run lint. _(Nathan, 2026-09-28)_

### Escalation and parallelism
- **Escalate effort because of uncertainty, risk, ambiguity or repeated failure, not merely task size.** A huge mechanical migration can stay on cheap or mid tiers; a tiny but pathological race can deserve the strongest tier. _(policy, 2026-09-06)_
- **Escalate to Ultra (broad automatic parallel fan-out) because of parallelism and divisibility, not merely difficulty.** A huge, hard, divisible goal uses the strong tier for architecture and integration and Ultra or several workers for execution. _(policy, 2026-09-06)_
- **Escalation triggers:** low confidence or unresolved assumptions; repeated failed fixes; disagreement between strong independent workers; ambiguous architecture; several interacting systems that make local reasoning unreliable; a failing invariant or unsafe assumption; security or release consequences. The strongest effort tier (Astra Max in Codex) is for the hardest single reasoning bottlenecks, critical architecture choices, catastrophic or nondeterministic failures and final high-stakes review. _(policy, 2026-09-06)_
- **Repeated failures change strategy, not just the patch.** After multiple ineffective fixes force a fresh root-cause or architecture-level investigation. After two failed review rounds on a weaker-model author, take the task in-house with a stronger implementer instead of spending more rounds. _(policy, 2026-09-06; lesson, 2026-11-18)_
- **A security or integrity lane that fails review twice may escalate once to the top security model without asking** (design spec, implement, gate, review, one repair, then stop). _(Nathan, 2026-11-12)_
- **For hard problems with several plausible approaches, run 2 or 3 independent workers on different approaches** and let a stronger judge compare and select or synthesise. Read-only research and review lanes may overlap freely; concurrent writers get explicit file or module ownership. _(policy, 2026-09-06)_
- **Risky changes get an independent critic that did not author them.** Security-, networking-, anti-cheat-, runtime-, engine- or infrastructure-sensitive work gets a dedicated red-team lane. The author is never the only judge of correctness. _(policy, 2026-09-06)_
- **Use the lowest-cost model and effort that reliably satisfies the task, then escalate only on uncertainty, risk, ambiguity, failure or parallelism.** Interactive work may bias to lower latency; unattended goal work may bias to stronger reasoning, broader verification and parallel execution. _(policy, 2026-09-06)_

### Evidence before frontier reasoning
- **Do not spend strong-model reasoning on mechanical discovery a cheaper worker can retrieve reliably.** Cheap workers first gather and compress symbols and call graphs, TODO/FIXME/stub inventories, failing tests and CI output, logs and traces, dependency and API facts, docs and prior decisions, changed files and repository state. Strong models receive a distilled evidence packet instead of rediscovering the repo. _(policy, 2026-09-06)_
- **Use cheap-first verification** (lint, format, unit and regression tests, static analysis, grep and symbol checks, docs drift, CI inspection, packaging checks, build-log triage) and escalate only the failures that need judgment. Use differential testing for replacements and refactors, mutation or adversarial testing for risky systems, and acceptance tests before or alongside implementation for risky changes. _(policy, 2026-09-06)_

### Workspace routing and visibility
- **Where the environment supports it, the active model may open or move between chat and coding workspaces.** Prefer chat-side reasoning for architecture, planning, analysis and review when that saves coding-agent usage without lowering quality; prefer coding-side workers for repository execution, implementation, testing, debugging, verification and extra parallel lanes. Never pretend unsupported chat-management controls exist. _(policy, 2026-09-06)_
- **Meaningful routing changes are visible to the user.** A concise status line names the destination model and effort, whether work moves to chat, coding agent, Ultra or another lane, and why. Do not narrate trivial worker details. _(policy, 2026-09-06)_
- **Routing, briefs and rulings for external tools can be rewritten on the fly as measured quality data comes in.** No need to ask before re-routing an asset type or revising a queued brief. _(Nathan, 2026-11-03)_
- **When the user reports quota left on several agent products, spread lanes across them.** Explicit user requests for maximum parallel lanes were made on the user's turn to lift the usual fan-out bound for that session; usage near the cap means no new lanes. _(Nathan, 2026-11-27 and 2026-12-01)_

### UX work
- **All UX work (UI and UX ideas, design, UI code, UX reviews) goes to the designated top creative model, keeping the role's agent type** (implementer, reviewer and so on). The rule was narrowed to implementation only and then restored to the broad form in the same session. _(Nathan, 2026-11-30)_
- **Anything that involves viewing images needs an image-capable model in the verify step.** Gemini models inside Antigravity cannot see images (0 of 5 on the image task); tests passed while captures were missing content. _(lesson, 2026-11-18)_

### Security, reverse engineering and anti-cheat
- **Security, anti-cheat and integrity work, reverse engineering and exploit-adjacent work route to the strongest security-capable model when the account has it, and/or to local security-tuned models used as text-only advisers** (one at a time by name, or together through fan-out or ensemble). Use both sources when both are up. _(Nathan, 2026-11-12)_
- **When the security-specialised model is unavailable, the route is the local security models plus the orchestrator's own checking, plus the read-only cyber-access reviewer while its live access check says granted.** The older "hold the lane and ask" text is replaced. _(Nathan, 2026-11-12; Nathan, 2026-11-13; Nathan, 2026-11-27)_
- **Advisers are text in, text out.** Never a tool-using or code-running lane, reference lookup for facts, and nothing they say is acted on until checked against the code. A third reviewer (the cyber-access model, read-only) follows the same terms: its output is a draft. With a Mythos-class model, ask it and the local advisers the same question separately and reconcile; disagreement is a finding to check, not a vote. _(Nathan, 2026-11-12)_
- **The deep-solver tier never gets reverse engineering, anti-cheat or integrity bypass work, packet tampering or exploit-adjacent work.** These go to the security route. Ordinary security-sensitive design review may still use the escalation tier. _(undated; reconciled with policy, 2026-09-06)_
- **Local-runtime work (Sonder and similar LLM-runtime projects) may go to the deep-solver tier.** The earlier exclusion was lifted. _(Nathan, 2026-11-14)_
- **An IDE-agent lane (Antigravity) may help with anti-cheat and integrity work** for analysis, drafts and a read-only review, never receiving secrets, credentials or raw cheat evidence. Since 2026-11-21 it may also do the local-runtime project's security work and make local commits on its own prefixed branch; no pushes or PRs, and the orchestrator verifies, reviews and pushes. See the external-agents procedure. _(Nathan, 2026-11-19; Nathan, 2026-11-21)_
- **A security finding from any model is a draft until you verify it.** For security findings the default is inverted: an unproven protection counts as absent. Never accept a performance, complexity or security claim from a Gemini-class model without a check by a second model family and a measurement. _(lesson, 2026-08-18; lesson, 2026-11-18)_
- **Availability of the security-specialised model is per account and changed over days; a cached feature flag is not a pre-check, only the transcript is.** The user's statement in the session about availability beats any per-account list. On an account without it, never pass its id anyway (it would silently run on the default mid tier); use the local advisers. _(lesson, 2026-11-14; Nathan, 2026-11-15)_

### Confirming which model answered
- **An unknown model name silently runs on the default mid-tier model and the agent still answers.** Its self-report repeats the requested name. Read the model field from the transcript (for example `message.model`), never from the agent's statement; never use an alias or guessed id for a model that has no alias. _(lesson, 2026-11-11)_
- **A client-side fallback leaves a signature: two API-request records a fraction of a second apart,** the first naming the requested model, the second the fallback. Check a security lane's first agent transcript within minutes, before it can commit, and stop the whole workflow run if the model is wrong (a single workflow agent cannot be stopped by id). _(lesson, 2026-11-13)_
- **Flag availability does not prove a request was accepted or that a given model answered.** Record the actual request flag and the returned access or response metadata. _(lesson, 2026-11-16)_
- **For delegated chats in other tools, check the model per call.** Consumer chat apps forget the selection after restart: refuse to send unless the header shows the intended model, report model and model-after, and quote it in results. In Antigravity, read the planned model from the metadata command. _(Nathan, 2026-11-13; lesson, 2026-11-18)_

### Keeping model ids current
- **Role agents use aliases that resolve to the latest version; never pin an older full id.** A monthly script resolves each alias with one tiny call, rewrites a generated "current model ids" block, fixes stale pinned ids in agent definitions and logs changes. Where a prompt, doc or memory names an older version than the block, the block wins. _(Nathan, 2026-11-11)_
- **Probing for the next version is monthly with 4 candidates** (current, next minor, next major, a made-up control id), because each probe agent costs about 75k tokens; weekly with 7 candidates was replaced. A model with no alias takes its full id from the block. _(Nathan, 2026-11-11)_

### Delegation prompt hygiene
- **Workflow subagents also see the user's latest chat message** and may treat an older unrelated request as superseding their script task. Start every workflow prompt with a short CONTEXT paragraph saying this task is the user's request and the earlier request is complete; inspect the journal results' status and concerns fields (a "blocked ... task conflict" concern is this failure). _(lesson, 2026-10-01)_
- **Restate a user decision with its exact scope (the names or items) in every downstream prompt, never the bare quote.** A reviewer read "remove those beards" about 14 portraits as "all", and an import lane edited its source generator out of scope. Copy, import and verify lanes may not edit their sources; the reviewer checks the source tree is unchanged. _(lesson, 2026-11-04)_
- **Guard staged workflows against a usage-limit sentence coming back as an agent's result (or null).** A null, very short or limit-text result stops or falls back instead of feeding the next stage. _(lesson, 2026-11-12)_
- **Size each lane's brief so one agent can finish in about 150 tool calls.** Briefs that mention load, kills or priority state their safety rules inline, because subagents never read the docs. _(lesson, 2026-10-23)_
- **A subagent that ends its turn is never woken by a background task.** Run long work in the foreground under the timeout cap, or background it and poll the log in the foreground; report counts, not bare exit codes. _(lesson, undated)_

## Role tiers per tool
| Role | Claude Code | Codex | Gemini CLI / Antigravity | ChatGPT |
|---|---|---|---|---|
| Orchestrator | opus | astra at high (interactive and goal work, per policy); the global config default is astra at ultra | per AG model picker; coordinator or default author: neon-high | reasoning, planning, architecture and review work (chat side) |
| Implementer | sonnet | sol high | neon-high for well-specified fixes with a failing test; carbon-high for careful long-chain debugging; sonnet-class for exact-spec work | hand execution to a coding-agent worker |
| Test-author | sonnet | sol high | neon-high or sonnet-class | hand execution to a coding-agent worker |
| Build-runner | haiku | luna medium | hydrogen-high, mechanical chores only | not applicable |
| Search / explorer | haiku (read-only explorer) | luna medium or high | hydrogen-high | not applicable |
| Reviewer | opus (fresh, read-only) | astra high (read-only by sandbox) | opus-class for verifiers and adversarial, performance or security analysis; a verifier PASS is only a claim | review and analysis on the chat side |
| Escalation (deep-solver) | fable (read-only) | astra ultra | take the task in-house after 2 FAIL rounds on a Gemini author | not applicable |
| UX work | fable | the top creative tier per the UX rule | a Claude model for anything image-related | chat side design discussion only |
| Security / RE | Mythos as a Workflow agent when the account has it; local advisers | the cyber-access reviewer model at high plus local advisers | AG as drafter and read-only reviewer only | not applicable |
| Wide parallel goal | Workflow agents with explicit file ownership | sol Ultra (automatic fan-out), bounded waves | swarm with a pinned model per member and a named fallback | not applicable |

Notes on the table:
- Claude names are aliases (haiku, sonnet, opus, fable) resolved to the latest version; Mythos has no alias and takes its full id from the generated block.
- Codex mapping comes from the agent definition files (build-runner luna medium; implementer and test-author sol high; reviewer and lane reviewers astra high; deep-solver astra ultra; the CodeQL preflight agent uses the cyber-access model at high). The 2026-09-06 policy's Terra tier (mid, medium or high, for ordinary implementation) and its Luna medium or high for search and logs remain valid where no agent file fixes the tier. Luna-class stops at max effort; Ultra means automatic sub-agent fan-out.
- Antigravity ids are full ids such as a gemini-4 neon-high, carbon-high or hydrogen-high id, or a claude-opus-high id; extra-high thinking variants fail with HTTP 400; do not use the flash tier or the open-weights gpt-oss model. Claude models inside Antigravity share one fast-draining quota, so plan short bursts with a Gemini fallback.
- ChatGPT has no local custom-instruction file found; use this table as a pasted brief when routing by hand.

## Per-tool notes
| Tool | How this applies |
|---|---|
| Claude Code | Agent definitions carry model aliases, tools, disallowed tools and turn caps; frontmatter changes apply only to new sessions, and a new definition can read as "not found" for a few turns. Workflow `agent()` calls need explicit `agentType` or `model`. Mythos only through Workflow agents with the full id. A PreToolUse hook warns on unset models and stale ids. |
| Codex / ChatGPT | Role tiers live in the agent definition files; sandbox read-only enforces the reviewer role. The Codex global file lacked this routing; this procedure supplies it. Chat-side reasoning versus coding-side workers is the workspace routing above. |
| Gemini CLI / Antigravity | No routing in the global or plugin rule files before this procedure. Pin a model for every swarm member including narrator and monitor, and name a fallback. |
| GitHub Copilot | Cannot honour per-role model routing; treat the table as guidance for a human orchestrator. |

## Resolved conflicts
- **Security with no strongest model:** hold the lane and ask (undated) vs use the local security models plus own checking (Nathan, 2026-11-12), re-affirmed with an external cyber-access reviewer and AG as extra routes (Nathan, 2026-11-13, 2026-11-27) → the fallback route stands; no hold-and-ask.
- **Deep-solver and Sonder or LLM-runtime work:** excluded (Codex deep-solver agent file and older project copy, undated) vs allowed (Nathan, 2026-11-14) → allowed; RE, anti-cheat, packet tampering and exploit-adjacent work stay excluded. The Codex agent file wording is stale.
- **UX routing:** all UX to the top creative model (Nathan, 2026-11-30) → briefly narrowed to implementation only → restored broad the same session; broad rule stands.
- **"Everything on the top model, permanent" (Nathan, 2026-11-12) vs per-role routing:** reverted the same afternoon; the per-role table with step-up and step-down stands.
- **Strongest-model availability by account:** availability is per account and changes over time → the user's in-session word beats any list; confirm from the transcript's model field each session.
- **Headless CLI and the strongest model:** early note said the CLI also answers with it vs corrected (lesson, 2026-11-11) → it falls back silently; only Workflow agents in a desktop session reach it.
- **Model refresh cadence:** weekly with 7 probe candidates vs monthly with 4 (Nathan, 2026-11-11, same day) → monthly with 4.
- **Policy "Astra Max for security-sensitive reasoning" (2026-09-06) vs the security route and deep-solver exclusions (Nathan, 2026-11-12 and later):** the newer security route governs RE, anti-cheat and exploit-adjacent work; the escalation tier stays available for ordinary security-sensitive design and review.
- **Default Codex owner:** policy says Astra High for interactive and goal work (2026-09-06) vs the Codex global config default of Astra at ultra effort (undated) → unresolved by date; both are kept with scope (policy as the intended interactive level, config as the installed default); say which you used.
- **External coding-agent availability:** Codex unavailable since 2026-10-25 in older mirror files (stale) vs available again (Nathan, 2026-11-13) → available; the older "no longer available" lines in the project-level mirror and Gemini/Copilot copies lose.
- **Delegation direction:** one Gemini-side file calls the Claude lane an "approved parallel offload" while Claude-side rules make Claude the orchestrator and Antigravity an untrusted drafter → phrased tool-neutrally: the orchestrator delegates to workers; which vendor fills which role is per session.

## Sources
Claude Code global instructions and the home maintenance notes (model routing, UX, security routing, model-id refresh); fleets doc (model fallback, workflow context, offload lessons); Codex global AGENTS.md and agent definition files and the Codex config; the older orchestration policy document (2026-09-06); Antigravity notes (model ids and quota); memory feedback notes (second frontier model, deep-solver out of usage, rerouting); prompt history 2026-11.
