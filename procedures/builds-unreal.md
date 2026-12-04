---
id: builds-unreal
title: Unreal Engine builds and automation
summary: Build and test Unreal Engine 5.x projects from the command line without being fooled by UHT, -ExecCmds quoting, idle editors or missing build gates.
order: 50
always: false
chat: false
core:
  - UnrealHeaderTool runs before the compiler, so one UHT error masks every C++ error behind it; expect a new wave of real errors after fixing it. A UBT failure in under about 5 s means it never started. (lesson, 2026-08-18)
  - A launcher-installed engine builds Editor and monolithic Game targets (including Shipping) but refuses Client-only and Dedicated-Server targets; those need engine source. (lesson, 2026-08-18)
  - Keep the embedded quotes in -ExecCmds and quote the .uproject path, or the editor runs no automation and idles forever. Always use a hard timeout and kill the whole process tree. (lesson, 2026-08-18)
  - The automation verdict comes from the log, never the exit code: require Found N with N > 0 and equal to the expected count, a completion marker, and every Test Completed result Success. (lesson, 2026-08-18)
  - A broken build silently deletes the automation gate. Build the tree before trusting any "completed" claim; kill stale UnrealEditor processes first; count one UE build as two in RAM preflight. (lesson, 2026-08-18)
---
# Unreal Engine builds and automation

Open this when: building or testing an Unreal Engine 5.x project from the command line, reading UnrealBuildTool/UHT output, running automation tests, or authoring assets with editor Python.

## Rules

### Targets and building
- **A launcher-installed engine builds Editor and monolithic Game targets (including Shipping) but REFUSES Client-only and Dedicated-Server split targets** ("Client targets are not currently supported from this engine distribution") because they need engine source. For a Shipping build use the monolithic Game target; engine source is needed only for a dedicated-server target, engine modification, stepping into engine internals with symbols, console platforms, or a patched engine. _(lesson, 2026-08-18)_
- **A UnrealBuildTool failure in well under about 5 s means "never started", not "code is broken";** the refusal above took 0.64 s and zero compilation happened. _(lesson, 2026-08-18)_
- **Kill stale `UnrealEditor*` processes before building,** and count one UE build as double a normal build in the RAM/commit preflight. _(undated)_
- **Build `Game Win64 Shipping` to verify guard placement for `#if !UE_BUILD_SHIPPING`;** a misplaced guard shows as a compile error only there. It proves the code compiles with guards applied, not that a dev bridge is inert at runtime (needs a separate behavioural check). _(undated)_
- **A broken build silently removes the test gate.** UE automation needs a successful build, so a UHT error left the editor target uncompilable for about 9 hours while features were authored, marked complete and documented. Build the tree before trusting any claim about it, and be suspicious of a run of "completed" tasks with no build between. _(lesson, 2026-08-18)_

### UnrealHeaderTool
- **UHT runs BEFORE the compiler,** so a UHT error masks every C++ error behind it; after fixing one, expect a fresh wave of real compile errors. _(undated)_
- **`UPROPERTY` must not sit inside a preprocessor block other than `WITH_EDITORONLY_DATA`** (`UFUNCTION` under `WITH_EDITOR` is fine). For a dev-only component declare the UPROPERTY unconditionally and keep creation and use inside the guarded blocks (cost: one null pointer in Shipping). _(lesson, 2026-08-18)_
- **UHT reports only the first offender.** Write a throwaway scanner that walks `#if` nesting and flags reflection macros in non-editor-only blocks (242 headers in seconds versus one build of about 5 minutes per finding); run it once from scratch, include a self-check that the fix removed the site, and discard it. _(lesson, 2026-08-18)_

### Automation runs
- **`-ExecCmds` must keep its embedded quotes** (`'"-ExecCmds=Automation RunTests <Filter>; Quit"'`). Without them `Start-Process -ArgumentList` splits on spaces, the editor runs no automation and never reaches `Quit`, idling forever (1.5 hours, 43 minutes CPU, zero "Test Completed" lines). _(lesson, 2026-08-18)_
- **Tells of a hung automation run:** engine init time printed then the log goes quiet, no `Found N automation tests`, no `Automation Test Queue Empty`, CPU accumulating (about 60% of a core) while the log size is frozen. Always pass a hard timeout and kill the process tree (`taskkill /PID <pid> /T /F`); never treat the exit code as the verdict (a kill yields 0, and the commandlet exits nonzero for unrelated DDC issues). _(lesson, 2026-08-18)_
- **The verdict comes from the log:** require `Found N automation tests` with N > 0 (`Found 0` is a discovery failure), at least one completion marker (`TEST COMPLETE. EXIT CODE: <n>` or `Automation Test Queue Empty`, otherwise counts are a floor), one or more `Test Completed. Result={...} Name={...} Path={...}` lines, and no per-test result other than `Success`. Do not hand-simplify the argument array of a working verification script. _(lesson, 2026-08-18)_
- **Three different mistakes all yield "zero tests run" with exit 255/-1 identical to genuine failure:** a filter matching nothing (`No automation tests matched '<filter>'`), an unquoted `.uproject` path with a space (the editor loads no project and reports thousands of engine tests, e.g. about 6353), and `Start-Process -ArgumentList` splitting args (`Cmd: Automation` with the rest missing). Defences: grep the registered test path before filtering (never type a filter from memory), quote the `.uproject`, and prefer a `.bat` passing `"%PROJ%"` and `-ExecCmds="...;Quit"` literally over the array form (which truncates an argument at its first space). _(lesson, 2026-08-18)_
- **Assert `Found N` equals the expected N, then count `Result={Success}`;** a suite that grew from 55 to 66 is evidence, one that merely stayed non-zero is not. _(lesson, 2026-08-18)_

### Editor Python and UMG
- **Editor Python (`-ExecutePythonScript`) can create and save assets (WidgetBlueprint, Blueprint, DataTable) but cannot author a UMG widget tree:** `WidgetTree.root_widget` get/set is denied (bare `UPROPERTY()`), the factory's root class is protected, no widget-tree API exists, and a factory-created blueprint has an empty tree. The saved asset is a valid, roughly 21 KB, widget-less shell and the process exits 0. _(lesson, 2026-08-18)_
- **Author UMG UI in C++** (a `UUserWidget` subclass building its tree in `RebuildWidget()`/`NativeConstruct` via `WidgetTree->ConstructWidget<T>()`): diffable source, loud compile-time failures, testable from automation. Reserve Python for data assets and DataTables. Verify asset creation with an asset-library existence check AND a non-zero `.uasset` byte count (the registry alone can be satisfied by an in-memory package). _(lesson, 2026-08-18)_
- **A wrapper call succeeding (`create_asset`) does not prove the authoring works;** probe the specific operation you intend, not a neighbouring one. _(lesson, 2026-08-18)_

### Related
- **Unity projects (not Unreal):** run editor-mode tests, serialise Unity runs (check running Unity processes first), and never use a Python mirror of a Unity terrain pass as proof for a Unity-backed gate. _(lesson, 2026-11-26)_

## Per-tool notes
| Tool | How this applies |
|---|---|
| Claude Code | Use a build-runner role for UE builds and automation so raw logs stay out of the main context; a Claude skill for Unreal build triage exists. |
| Codex / ChatGPT | Codex has no Unreal doc of its own and defers to this guide; an equivalent unreal-build-triage skill exists in both libraries. |
| Gemini CLI / Antigravity | Same rules; the -ExecCmds quoting and the log-based verdict apply regardless of the launching tool. |

## Resolved conflicts
- None: all Unreal sources agree; the Codex copy only points here.

## Sources
Claude Code builds-unreal doc (2026-08 lessons); Codex skills index and memory notes; fleet hardware note on UE concurrency.
