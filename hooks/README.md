# Hooks

Guard hooks that turn standing rules into mechanical checks, plus four optional PowerShell helpers. A hook is a command the host tool runs at a lifecycle event, with a JSON payload on stdin. Hooks make a rule enforceable; where a tool cannot run a hook, the rule lives only in the instruction text and nothing stops a violation.

All paths below use `<workbench>` for the checkout of this repo. Node 18+ is the only dependency for the `.js` hooks.

## Guard hooks (Node)

| Hook | Event | What it does |
|---|---|---|
| `git-guardrails.js` | PreToolUse on the shell tool | **Denies** bare `git stash`, `stash pop/clear/save` and message-less `stash push` (the stash stack is shared by every worktree and session). **Denies** writes to `git config user.name/email` (use `git -c user.*=...`). **Denies** `-ExecutionPolicy Bypass` / `Set-ExecutionPolicy ... Bypass`. **Asks** before force pushes (`-f`, `--force`, `--force-with-lease`, `+refspec`) and `--no-verify`. Only a segment whose command word is `git` counts; heredoc and here-string bodies and quoted text are ignored, so a commit message mentioning `git stash` is fine. **Looks through** `bash|sh|zsh|dash -c`, `pwsh|powershell -Command`, `cmd /c`, `$(...)` and backticks (depth 3); **asks** on `-EncodedCommand` and inline `git -c alias.*`; `Unrestricted` is denied like `Bypass`. Fails open on unparseable input. |
| `test-run-guard.js` | PostToolUse on the shell tool | Exit 2 (stderr fed back to the agent) when a `pytest`, `ctest`, `flutter test`, `dart test` or `dotnet test` run selected no tests (`collected 0 items`, `No tests were found!!!`, `No test matches the given testcase filter`, `Total tests: 0`, ...). A run that matched nothing is not a pass. For `dotnet test` it flags only when a no-match marker appears and no summary reports a non-zero total, so multi-assembly noise is not flagged. Limit: one OR-part of a filter matching nothing while others match is not detectable. |
| `routing-reminder.js` | PreToolUse on delegation tools (`Agent`, `Task`, `Workflow`) | Never blocks. Adds a reminder when a delegation would silently inherit the session model (no `model`, and a missing or `general-purpose` agent type; a Workflow `agent()` call naming neither `agentType` nor `model`). With the optional state file `~/.claude/model-routing.json` (`{"families":{"sonnet":{"alias":"sonnet","latest":"<full id>"}}}`) it also warns about a stale full model id or a family name with no working alias. Claude Code only. |

**Threat model.** `git-guardrails.js` guards against an agent's *mistakes*, not against a determined caller (who can always write a script file and run it). It aims for cheap, low-false-positive coverage of the common wrapped forms, not a full shell parser. Known gaps: backticks inside double quotes are not looked through; `$(...)` bodies that contain parentheses are not extracted; `git --config-env=alias.*` is not detected; nesting deeper than 3 is not followed.

Self-tests (spawn each hook with a JSON payload, as the host does):

```
node <workbench>/hooks/test-hooks.js              # git-guardrails + test-run-guard
node <workbench>/hooks/test-routing-reminder.js   # routing-reminder
```

Payload shapes handled by `git-guardrails.js`: Claude Code and Codex send `tool_input.command` and read `hookSpecificOutput.permissionDecision`; Antigravity sends `toolCall.args.CommandLine` and reads `{"decision","reason"}` (the hook stays silent on allow so the tool's own permission flow is unchanged); Cursor needs the `--cursor` flag (payload `command`, answer `{"permission",...}`).

## Optional PowerShell helpers (existing)

| Script | Event | What it does |
|---|---|---|
| `session-start-brief.ps1` | SessionStart | Prints branch, short status and the last 5 commits as session context. |
| `pre-tool-use-log.ps1` | PreToolUse | Appends one JSON line per tool call (timestamp, session, cwd, tool) to a daily log under `~/.claude/session-logs/`. |
| `post-edit-lint.ps1` | PostToolUse on edits | Lints an edited `SKILL.md` under `~/.claude/skills` with the skill linter, if present. |
| `stop-hook-summary.ps1` | Stop | Appends a session-index entry under `~/.claude/sessions-index/`. |

These read Claude Code environment variables (`CLAUDE_SESSION_ID`, `CLAUDE_EDITED_FILE`, ...); they are Claude Code-oriented and do nothing useful elsewhere.

## Wiring per tool

### Claude Code (`~/.claude/settings.json`, or `.claude/settings.json` in a repo)

Events: `PreToolUse`, `PostToolUse`, `SessionStart`, `Stop`, ... The matcher is a regex on the tool name. For PreToolUse a `permissionDecision` of `deny`/`ask` blocks or prompts; for PostToolUse exit code 2 feeds stderr back to the agent.

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/git-guardrails.js", "timeout": 10 }] },
      { "matcher": "Agent|Task|Workflow",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/routing-reminder.js", "timeout": 10 }] }
    ],
    "PostToolUse": [
      { "matcher": "Bash|PowerShell",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/test-run-guard.js", "timeout": 10 }] }
    ],
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "powershell -NoProfile -File <workbench>/hooks/session-start-brief.ps1", "timeout": 30 }] }
    ]
  }
}
```

### Codex (`~/.codex/hooks.json`)

Same structure and payload as Claude Code (`PreToolUse` / `PostToolUse`, `matcher`, `hooks[].command`), so the same scripts run unchanged. `routing-reminder.js` does nothing useful here (no `Agent`/`Workflow` tools). Hooks may need to be enabled/trusted in Codex's config before they run.

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/git-guardrails.js", "timeout": 10 }] }
    ],
    "PostToolUse": [
      { "matcher": "Bash|PowerShell",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/test-run-guard.js", "timeout": 10 }] }
    ]
  }
}
```

### Antigravity (`.agents/hooks.json` in the workspace)

Top-level keys are named hooks; each maps events to handlers. Tool names are lowercased step types, so the shell tool matches as `run_command`. Payloads are camelCase; a PreToolUse answer is `{"decision": "allow|deny|ask|force_ask", "reason": ...}`. `git-guardrails.js` detects this shape automatically.

```json
{
  "git-guardrails": {
    "PreToolUse": [
      { "matcher": "run_command",
        "hooks": [{ "type": "command", "command": "node <workbench>/hooks/git-guardrails.js", "timeout": 10 }] }
    ]
  }
}
```

Limits, stated plainly:

- **`test-run-guard.js` cannot be wired as written.** Antigravity's PostToolUse contract expects `{}` on stdout and documents no way to feed a message or a failure back to the agent, and the payload carries `toolCall.args` but no documented tool-response field. The "a run that matched nothing is not a pass" rule lives only in the instruction text there.
- **`routing-reminder.js` does not apply** (no matching delegation tools). Use `PreInvocation` only if you write your own reminder that returns `injectSteps` with a `systemMessage`.
- Antigravity hooks run synchronously and only `type: "command"` exists. Empty stdout on allow is not stated in the docs; if your build rejects it, change the hook to print `{"decision":"allow"}` (note that `allow` bypasses the permission prompt).

### Cursor (`~/.cursor/hooks.json` or `.cursor/hooks.json`)

Cursor exposes `beforeShellExecution`, which is the only event the git guard needs. With `--cursor`, `git-guardrails.js` prints `{"permission":"deny"|"ask",...}` only when it objects and prints nothing otherwise, so it never auto-approves a command past Cursor's own approval flow. If your Cursor build requires a decision on every call, test with a harmless command first; do not make the hook answer `allow`.

```json
{
  "version": 1,
  "hooks": {
    "beforeShellExecution": [
      { "command": "node <workbench>/hooks/git-guardrails.js --cursor", "timeout": 10 }
    ]
  }
}
```

UNVERIFIED: the `{permission, user_message, agent_message}` output field names and the `command` input field were written from memory of Cursor's hook format and a local Cursor hook that reads `command` and always emits a decision; they were not checked against Cursor's current documentation. Confirm with a deliberate `git stash pop` before relying on it. Cursor has no equivalent of the PostToolUse test-run check or the delegation reminder wired here, so those two rules live only in the instruction text.

### GitHub Copilot / Gemini CLI / ChatGPT

No hook wiring is provided. Copilot and ChatGPT have no equivalent local lifecycle hook for shell commands in this setup, and no Gemini CLI hook format was verified. For these tools every rule above is instruction text only.

## Not ported

Project- and host-specific guards (an engine-specific edit gate, a host-specific shell guard, sound notifications, a maintenance job, a Dart analyze-on-edit hook) were left out because they encode one machine's or project's setup.
