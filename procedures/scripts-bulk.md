---
id: scripts-bulk
title: Bulk work through scripts
summary: Jobs over about 15 files go to one streaming stdlib script with compact output; check the script registry first and keep scans bounded.
order: 55
always: false
chat: false
core:
  - For any job over about 15 files (exploration, extraction, analysis, mass edits) do not iterate one tool call per file. Write or reuse one script that does the sweep and read back only its compact output. (Nathan, 2026-07-02)
  - Check the script registry before writing a new script; keep general scripts in one permanent folder with a README and put task-specific throwaways in the session scratch directory. (undated)
  - Scripts are stdlib-only, stream line by line, write JSONL results plus a short stdout summary, use UTF-8 in and out, default to dry-run, and refuse to write when counts or sentinels look wrong. (undated)
  - Every recursive scan gets an explicit bounded root and a timeout; never run a root-wide MSYS find /. (lesson, 2026-07-21)
  - When a toolchain reports only the first offender of a class, a throwaway scanner that finds all of them beats one multi-minute build per finding. (lesson, 2026-08-18)
---
# Bulk work through scripts

Open this when: a task touches about 15 or more files, you need to find every instance of something, mass-rename or mass-edit, digest an unfamiliar repo, distill a large log, or want a reusable helper.

## Rules

### Script it instead of iterating
- **For any bulk job over about 15 files do not iterate one tool call per file.** Write or reuse a script that does the whole sweep in one pass and read back only its compact output. _(Nathan, 2026-07-02)_
- **Keep general scripts in one permanent folder with a README registry and check the registry before writing a new one;** task-specific throwaways go in the session scratch directory, not the repo. See `scripts/README.md` in this repository for the shipped set. _(undated)_
- **Symbol navigation stays with a code-intelligence server, text search with a bulk scanner, diffs with git;** do not script those. _(undated)_

### Script conventions
- **Stdlib-only, streaming, JSONL plus a short summary, UTF-8.** Stream line by line (never slurp trees), emit JSONL results and a short stdout summary, read and write UTF-8, and never round-trip files through Windows PowerShell 5.1 text cmdlets. Logs, reports, screenshots, caches and temporary build output belong outside the repository. _(undated)_
- **Rewrite tools default to dry-run and show a diff.** Guard any script that rewrites source with a verification step that refuses to write when the result looks wrong (count before and after, a sentinel such as "no double-qualification introduced"), plus a shrink-floor rule. Add a self-check when a tool rewrites source or configuration. _(undated)_
- **Python patch scripts must `assert s.count(old) == 1` before replacing,** and shell scripts are edited with an edit tool or checked for stray control bytes (a `\1` sed backreference was written as byte 0x01; test `s.count(chr(1))`). _(lesson, 2026-08-31)_
- **Document each utility's inputs, outputs, destructive behaviour, supported shells and a minimal example;** PowerShell tools use explicit paths, preserve meaningful exit codes and avoid hidden privilege escalation. _(undated)_
- **Never run a root-wide MSYS/Git-Bash `find /` on Windows** (nearly five million registry handles, over 1 GiB kernel pool). Use `rg --files <explicit-root>`, a bounded `Get-ChildItem -LiteralPath <root>`, or toolchain metadata; give every recursive scan a bounded root and a timeout. A hook denies it. _(lesson, 2026-07-21)_
- **Ad-hoc scanners are cheap.** When a toolchain reports only the first offender of a class, a throwaway scanner finds all of them in seconds (a reflection-macro-in-`#if` scan over 242 headers; a namespace-qualification scan confirming 0 remaining before spending a build). Write it to scratch, run once, discard, and include a self-check that the fix removed the site. _(lesson, 2026-08-18)_

### Reach for the right script by trigger
| Trigger | Script (in `scripts/`) |
|---|---|
| Landing in an unfamiliar repo | `repo_digest.py` (language, size and LOC inventory, one call) |
| Reading several related files | `ctx_pack.py` (one packed context with stable headers and line numbers) |
| "Find every X" | `bulk_scan.py` (streaming regex scan to JSONL) |
| Mass rename or edit | `bulk_edit.py` (regex replace, dry-run by default, unified diffs) |
| Noisy build or server log | `distill_log.py` (deduplicated errors and warnings) |
| Whole MSVC build | `build.ps1` (preflight, vcvars, distilled digest, real exit code; see builds-msvc) |
| RAM or commit check before a fleet | `fleet-preflight.ps1` |
| Where did disk space go | `dir_size_report.py` |
| Duplicate code for refactoring review | `find_dupes.py` |
| Kernel pool or "where did RAM go" | `pool-guardian.ps1` (read-only diagnostics; a sample showing pool 0 GiB or available 0 GiB is a broken read, not a reading) |
| Visual debugging on Windows | `screenshot.py` |
- _(Trigger table: lesson/undated, Claude scripts doc and Codex global; script names checked against `scripts/README.md`.)_

### Offload helpers and one-off tools
- **A remote-offload helper that runs a command against an exact snapshot of a local worktree** (including uncommitted and untracked files, built with a temporary `GIT_INDEX_FILE` so the real index is untouched) is useful for broad test runs when the workstation is loaded. Compare branch vs main on the same machine, never across machines. _(lesson, 2026-09-29)_
- **Lesson 1:** one shared remote directory per local tree let concurrent agents clobber each other and hang on git locks; give each invocation its own worktree and remove it afterwards. **Lesson 2:** unbounded concurrent `-n 12` suites piled up 366 orphaned pytest workers on a 16-thread node; cap concurrent runs with an atomic `mkdir` slot (reclaim leaked slots after about 2 hours) and cap `-n`. **Lesson 3:** killing by command line misses the real interpreter (a venv `python.exe` is a launcher whose child lacks the venv path); match the pytest/xdist worker signature and never let the matcher hit its own PowerShell process. _(lesson, 2026-09-29)_
- **Lesson 4:** polling slots over fresh SSH connections saturated the Windows sshd (`MaxStartups` default 10; about 20 waiting runs each opening an ssh every 10 s made every new connection die with `kex_exchange_identification: Connection reset`). Use exactly two connections per run: one git push with backoff, and one session running an `-EncodedCommand` script that creates the worktree, waits for a slot, runs the command and cleans up; retry exit 255 with backoff. Use an encoded diagnostic helper because nested bash/ssh/cmd/PowerShell quoting failed silently. _(lesson, 2026-09-29)_
- **To kill runaway MSYS script loops** walk `/proc/*/cmdline` and `/proc/*/ppid` and use MSYS `kill`; Windows `Stop-Process` on the parent PID misses them, and native `ssh.exe` does not appear in `/proc`. _(lesson, 2026-09-29)_
- **Offload capacity (current):** 5 remote slots and pytest `-n 4`; try up to 3 local slots first when at least 6 GB RAM is free (temporary worktree, a `.cmd` with the venv Scripts dir on PATH, slot dirs reclaimed after 90 minutes); print which machine ran; allow a force-remote variable for branch-vs-main comparisons; send toolchain-specific jobs only to the node that has the toolchain. _(lesson, 2026-09-30)_
- **Running a vendor's bundled llama-server standalone silently falls back to CPU** (VRAM does not move) unless both the CUDA backend directory is on `PATH` and `GGML_BACKEND_PATH` points to the CUDA DLL. Confirm that GPU memory jumps after load; vendor model blobs are plain GGUF files. _(lesson, 2026-09-29)_
- **With `--fit off` the Windows driver silently spills overflow VRAM into shared system RAM** instead of failing: `nvidia-smi` looks the same (15.8 GB at 64k, 80k and 100k ctx) while decode is 2-15x slower (1.3 tok/s at 72k). Check the per-process `\GPU Process Memory(*)\Shared Usage` counter (a few hundred MB normal, about 1 GB or more = spilled). Mismatched K/V cache types log "converting K and V to f16 (slow)". Measured config for a 27B Q3 model on a 16 GB card: ctx about 100k, K cache q8_0, V cache q5_1, flash-attn, 4 context checkpoints: 15.9 of 16.3 GB VRAM, decode about 30 tok/s short and 16 tok/s at 90k, prefill about 814 tok/s, a repeat 90k prompt reused 89,785 tokens in 1.0 s. _(lesson, 2026-09-29)_
- **Live .NET process memory dumps on a roughly 6 GB-working-set process:** only `dotnet-dump collect --type Full` works (`dotnet-gcdump` fails with "lossy buffering" before .NET 11 and a forced gen2 GC caused a 2.9 s tick hang; `--type Heap` fails E_INVALIDARG; `createdump <pid>` is unsupported). A Full dump suspends the process about a minute and is about 1.2x the working set on disk. Use a wrapper that refuses to run without enough disk and writes a heap/LOH-by-type summary; read with `dumpheap -stat` and `-stat -live` (a huge Free row = fragmentation; millions of LINQ `Grouping`/`Entry[]` = per-tick LINQ churn). _(lesson, 2026-10-11)_
- **A local 3D heap explorer (audited at a pinned commit; loopback only) cannot open a large world dump** (2 GiB upload cap, no override; about 360 B per object in its graph JSON), so use it only for small processes or a cut-down leak repro. Run it from a below-normal parent, delete each uploaded job (with its required header) before stopping the server because a killed server leaves the dump copy, session keys included, in the temp dir, and keep "include strings" off. _(lesson, 2026-10-12)_

## Per-tool notes
| Tool | How this applies |
|---|---|
| Claude Code | Scripts live in a permanent user scripts folder with a README registry; the Explore search role and a code-intelligence server cover navigation, so do not script those. |
| Codex / ChatGPT | The global file carries the same bulk-work section: registry first, scripts by trigger, a local hook may deny root-wide find. Keep tool results under about 100 KB (see shells). |
| Gemini CLI / Antigravity | Use the shipped `scripts/` set from this repository; same conventions (dry-run, JSONL, bounded roots). |
| GitHub Copilot | Same conventions; the Windows-only helpers (`build.ps1`, `pool-guardian.ps1`) do not apply on Linux runners. |

## Resolved conflicts
- **Offload helper capacity:** 3 slots with pytest `-n` capped at 6 (lesson, 2026-09-29) vs 5 slots, `-n 4`, plus local slots when 6 GB RAM is free (lesson, 2026-09-30) → the newer numbers win.
- **Repo scripts doc vs source:** the repo doc said rewrite tools default to dry-run with a diff (undated) vs the source adding a verification step and shrink-floor (undated) → merged; the repo doc was a subset.

## Sources
Claude Code scripts doc and bulk-scripts playbook; Codex global AGENTS.md bulk-data section; this repository's `scripts/README.md` and `docs/scripts.md`; prompt history 2026-07.
