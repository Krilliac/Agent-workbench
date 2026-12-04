---
id: memory-maintenance
title: Memory, self-improvement, backups and instruction-file upkeep
summary: How durable memory and session continuity are kept apart, how agents improve their own config safely, and how backups, cleanup and per-tool parity work.
order: 70
always: false
chat: false
core:
  - Keep two memory systems apart: durable facts as one fact per file plus an index; session continuity as a rolling buffer. Never duplicate a durable fact into the buffer, and do not save what the repo already records. (undated)
  - Convert relative dates to absolute ones when saving a memory; reconcile moved, duplicated or missing memories without losing provenance; entering another project mid-session means reading its memory index. (lesson, 2026-10-19)
  - Self-improvement is a standing authorisation: apply an improvement to your own config when clearly beneficial, safe and reversible, back it up first, log it. Never auto-apply privilege escalation or security weakening; surface it. (Nathan, standing)
  - New lessons go in the relevant detail doc, not the always-loaded instruction file, which holds routing and hard rules with pointers. Keep each per-tool instruction file generated from the shared procedures, not hand-edited. (lesson, 2026-10-19)
  - Backups are automatic (daily mirror, secrets excluded, target drive resolved at runtime, never hardcoded). Never hand-delete session history; routine cleanup is automatic. (undated)
---
# Memory, self-improvement, backups and instruction-file upkeep

Open this when: saving or reading a memory; changing your own instructions, hooks, skills or scripts; editing a global instruction file; asking about backups or cleanup; a per-tool instruction file looks stale or out of sync.

## Rules

### Two memory systems
- **Durable facts and session continuity are separate systems with separate jobs.** Durable facts live in file memory under a per-project memory folder: one fact per file plus a `MEMORY.md` index, persisting indefinitely. Session continuity is a rolling buffer (a plugin) for picking work back up. Put a lasting fact in file memory and do not duplicate it into the buffer. _(undated)_
- **Do not save what the repo already records.** Code structure, git history, build/test commands in docs and anything derivable from the tree belong in the repo; memory holds user preferences, standing rules, lessons and decisions that the repo cannot show. _(undated)_
- **One fact per file, indexed.** Each memory is a small file with a one-line index entry (title, link, one-line hook) in `MEMORY.md`; the index is what gets auto-loaded, so keep entries short. _(undated)_
- **Convert relative dates to absolute dates when saving** ("Thursday", "next week" -> a calendar date), so the memory stays interpretable later; give a rule its provenance (who said it, when). _(undated)_
- **Entering a project mid-session means reading that project's `MEMORY.md`.** Only the start folder's index is auto-loaded; a whole project's memory went unread in a session that started in a scratch folder. _(lesson, 2026-10-19)_
- **A feedback memory records a standing user rule so it survives context resets** (for example the agent-watch rule); a lesson goes in the relevant detail doc, not the always-loaded instruction file. _(Nathan, 2026-11-08)_
- **Memory hygiene and reconciliation.** An on-demand maintenance command handles moved profiles, duplicated or missing memories without losing provenance. _(undated)_
- **Disable a continuity-buffer plugin whose PostToolUse hook spins CPU under many concurrent agents** (33 hooks spun at once from a per-byte stdin read plus quadratic string concatenation). A patch is reverted by a plugin update, so report upstream; "remember"-style plugins run in external-data mode when the launch cwd is not writable. Never edit a third-party plugin's managed cache; update, reinstall or disable is the owner's decision. _(lesson, 2026-10-28; Nathan, 2026-07-27)_
- **Context window.** Keep the 1M window (so one large read never hard-fails) but auto-compact at ~400k so stale context is summarised away; raise per-session only for a genuinely long investigation. _(Nathan, 2026-10-10)_
- **Checkpoints are the in-project form of memory.** After a milestone write decisions/invariants, changed files, risks, exact tests and next steps (see the fleets procedure). _(undated)_

### Self-improvement (standing authorisation)
- **Apply improvements to your own agent home proactively,** then log what changed in the home change log and mention it in the reply: a useful command, a rule that would have prevented a mistake you just hit, a hook, a missing memory, a statusline or skill tweak. Never change it silently. _(Nathan, standing; 2026-07)_
- **The auto-apply bar is beneficial, safe, reversible, logged.** A file edit with a backup qualifies. Changes that escalate privilege or weaken security (permission allow wildcards, execution-policy bypass, disabling hooks/sandbox/classifier, broad network or file access) are NEVER auto-applied; surface them for one-click approval. Exact-command allow rules (no wildcard) can be added at the user's request. Permission broadening needs the user's current explicit authorisation; prior access is not authority. _(Nathan, standing; 2026-11-01)_
- **Back up before changing a shared or global file.** Take a timestamped backup (`CLAUDE.md.bak-<date>`, `settings.json.bak-<date>-<reason>`, `script.bak-<date>`) so the change is reversible byte for byte; keep a self-test next to a script (RED against the backup, GREEN against the change). _(lesson, 2026-10-10 to 2026-11-28; 2026-11-15)_
- **Log every lesson with a dated one-line entry** in the home change log naming the files changed and why; the log is the primary evidence of when rules changed. When a lane works around a lost scheduler or CI quirk, record it the same way. _(undated)_
- **New lessons go in the right detail doc, not the always-loaded file.** The instruction file keeps routing and hard rules with pointers; each doc's first lines list its full trigger set so it opens when needed. The 2026-10-19 compression cut 11,550 -> ~5,900 bytes this way (backup first). Routing text at the end of a long file was ignored; it was moved to the second section as an explicit role table and a hook backstops it. _(lesson, 2026-10-19)_
- **A one-line model instruction given mid-task is about that moment's work;** confirm before writing it into standing routing. An "everything on the top model, permanent" instruction was reverted the same afternoon and the agent definitions restored byte for byte from backups. _(lesson, 2026-11-12)_
- **When project rules are skipped, call it out explicitly:** name the rule, where it lives and where in the current work it applies; long prose-heavy files bury trigger-action rules at the end. _(Nathan, 2026-06-06)_
- **Skill authoring.** Every `SKILL.md` passes a linter (frontmatter parses, `name` matches the folder, `description` has TRIGGER and DO-NOT cues and >= 120 chars, a Provenance section or date stamp, no placeholder tokens, referenced scripts exist; exit 0 clean / 1 warnings / 2 errors). Reusable ops tooling belongs in the repository, not in a deploy folder or scratch area. _(lesson, 2026-08-23; Nathan, 2026-10-13)_
- **Scheduled tasks and unrelated infrastructure are the owner's call.** Adding a scheduled task or reviving a GPU-running scheduled job: report the finding instead. Downloading or running a vendor installer needs the owner's OK and verification (official link, valid signature, SHA-256 recorded, per-user install). Portable or user-scope tools needing no elevation are fine. _(lesson, 2026-11-15; Nathan, 2026-11-03)_

### Backups and routine cleanup
- **Backups are automatic.** The session-start maintenance hook runs a daily mirror (`robocopy`) of the agent home to a backup folder on the largest-free non-system fixed drive, with the system drive as fallback. Resolve the target drive at runtime; never hardcode it. Exclude secrets (the credentials file) and ephemera. Force one manually with the backup script; status is in `.last-backup` and `backup.log`. _(undated)_
- **Routine cleanup is automatic at session start** (prune stale per-session state: security-warning files, old shell snapshots on 7/14-day thresholds). The on-demand maintenance command adds a disk report, a heavier prune (needs approval) and memory reconciliation. _(undated)_
- **Never hand-delete session-record directories** (`projects/`, `file-history/`) without asking; they are the only record of past sessions. Archiving a finished desktop session is fine, except the session whose cwd is your own working directory (archiving cleans up its worktree). _(undated; lesson, 2026-10-16)_
- **A cleanup script's bar is proof of reversibility, not speed.** Never delete a worktree with unlanded local commits; back it up to a branch first (see git-worktree). _(lesson, 2026-11-19)_
- **A monthly model refresh runs from session-start maintenance** and warns when a probe is due; do the probe before the next lane that needs that model. Model ids are kept current by script and the generated block wins over any older name in a doc or memory. _(Nathan, 2026-11-11)_

### Keeping per-tool instruction files in parity
- **One canonical source, rendered per tool.** The shared procedures in this repository are the source; `scripts/gen_adapters.py` renders the per-tool global instruction files (Claude Code, Codex, Gemini/Antigravity, Copilot) from each procedure's `core` and tool-specific bullets, checks Antigravity's 24 KB per-file cap, and `--check` reports stale or missing adapters. Edit the procedure, regenerate, never hand-edit a generated file. _(undated)_
- **A mirror file for another agent product is not edited by search-and-replace from this side.** A mechanical rename of a global file produced nonexistent paths, a nonsense compiler variable and a "product unavailable" sentence applied to itself; stale copies lose to the newest source and are regenerated, not patched. A byte-identical duplicate global rules file wasted ~5K tokens per turn and was removed after backup. _(lesson, 2026-11-13 / 2026-11-24)_
- **Do not ship permission presets or per-user paths as defaults.** Permission allow-lists are per user; instruction files carry no absolute user-profile paths, account names, hostnames or drive letters (resolve at runtime). _(Nathan, 2026-05-19 / 2026-07-02)_

## Per-tool notes
| Tool | How this applies |
|---|---|
| Claude Code | File memory under `projects/<slug>/memory/`; a continuity buffer plugin; the maintenance hook runs backups, cleanup and the monthly model refresh; hooks and settings changes take effect in new sessions; `autoCompactWindow` sets the compact threshold. |
| Codex / ChatGPT | Codex keeps its own `memories` folders; its global file was a lossy hand port with broken paths and a stale memory location. Regenerate it from the procedures. |
| Gemini CLI / Antigravity | Global rules in `GEMINI.md`/`AGENTS.md` (no frontmatter, always on, 24 KB per-file cap); the supported migration skill imports skills, MCP servers and instruction files into one plugin; a duplicate global rules file must not be left alongside. |
| GitHub Copilot | `copilot-instructions.md` was a byte copy of the Gemini file; render it from the same procedures. |

## Resolved conflicts
- **Source of truth for per-tool files:** hand-edited Codex global (2026-07/08, with memory in a previous profile's folder and a self-improvement target pointing at the wrong home) and a search-and-replace "home copy" (about 2026-11-14) and a Gemini/Copilot copy generated 2026-09-23 vs Claude's own file (hand-edited, current to 2026-11-30) and the generated adapters from these procedures -> the generated adapters win; stale hand copies are replaced, not patched.
- **Memory location in older copies:** file memory in a previous profile's slug plus a `.remember` buffer (Codex global, 2026-07/08) vs the current profile layout with Codex's own memory folders (2026-11) -> the current layout; resolve the project slug at runtime.
- **Self-improvement target:** "improve `~/.claude`" in the Codex global vs "improve `~/.Codex`" in the mechanical home copy (nonexistent directory, 2026-11) -> each tool improves its own real home and logs the change there; the home-copy wording is invalid.
- **Model-routing refresh cadence:** weekly with 7 probe candidates (earlier) -> monthly with 4 candidates, both 2026-11-11 (Nathan set the final form); a later "once a week is enough" remark (2026-11-11) does not change the monthly script.

## Sources
Claude Code global instructions and the home-maintenance doc (memory, self-improvement, backups, cleanup, context window); Codex global AGENTS.md; Gemini/Antigravity global rules and the adapter-parity notes; memory feedback notes; prompt history 2026-05 to 2026-12.
