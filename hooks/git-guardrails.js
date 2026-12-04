#!/usr/bin/env node
// PreToolUse(Bash|PowerShell): make the standing git/shell rules mechanical.
//
//   deny  bare `git stash`, `stash pop`, `stash clear`, `stash save`, and a
//         message-less `stash push`: the stash stack is shared by every
//         worktree and session on the machine, so popping "the latest" entry
//         can take another session's work. Also denied: apply/drop/branch
//         with no explicit stash ref (they act on stash@{0}). Allowed:
//         list/show, apply <ref>, drop <ref>, branch <name> <ref>, and
//         `stash push -m <unique-tag>`.
//   deny  `git config user.name|user.email` writes (use `git -c user.*=...`).
//   deny  `-ExecutionPolicy Bypass` / `Set-ExecutionPolicy ... Bypass`
//         (a standing hard limit: it is never needed and weakens the host).
//   ask   force pushes (-f, --force, --force-with-lease, +refspec) and
//         --no-verify: never without the user saying so, but theirs to allow.
//
// Only a segment whose command word is git counts, commands are tokenized with
// quote awareness, and bash heredoc / PowerShell here-string bodies are
// dropped -- so a commit message or an echo that merely mentions `git stash`
// is not a stash. Fails open on unparseable input.
//
// Payload shapes (the hook detects which tool called it):
//   Claude Code / Codex: {"tool_input":{"command":...}} -> hookSpecificOutput
//   Antigravity:         {"toolCall":{"args":{"CommandLine":...}}} -> {"decision","reason"}
//                        (silent on allow, so the tool's normal permission flow stays in force)
//   Cursor (pass --cursor): {"command":...} -> {"permission","user_message","agent_message"}
//                        (silent on allow; output field names UNVERIFIED against Cursor's docs; see README)
// Self-test: node <workbench>/hooks/test-hooks.js
"use strict";

function stripHeredocs(text) {
  // Drop bash `<<TAG ... TAG` bodies and PowerShell `@' ... '@` / `@" ... "@`.
  const lines = text.split(/\r?\n/);
  const out = [];
  let until = null;
  for (const line of lines) {
    if (until !== null) {
      if (until(line)) until = null;
      continue;
    }
    if (/@(['"])\s*$/.test(line)) {
      const q = line.match(/@(['"])\s*$/)[1];
      out.push(line.replace(/@(['"])\s*$/, "HERESTRING"));
      until = (l) => l.startsWith(q + "@");
      continue;
    }
    out.push(line);
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (m && !/<<</.test(line)) {
      const tag = m[2];
      until = (l) => l.replace(/^\t+/, "") === tag;
    }
  }
  return out.join("\n");
}

function segments(text) {
  // Split on unquoted ; & | ( ) and newlines; return arrays of unquoted tokens.
  // Backslash escapes only inside double quotes (\" and \\) and as a line
  // continuation, so Windows paths survive intact.
  const result = [];
  let tokens = [];
  let token = "";
  let quote = null;
  let hasToken = false;
  const endToken = () => {
    if (hasToken) tokens.push(token);
    token = "";
    hasToken = false;
  };
  const endSegment = () => {
    endToken();
    if (tokens.length) result.push(tokens);
    tokens = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (quote === '"' && c === "\\" && (text[i + 1] === '"' || text[i + 1] === "\\")) token += text[++i];
      else token += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      hasToken = true;
      continue;
    }
    if (c === "\\" && text[i + 1] === "\n") {
      i++;
      continue;
    }
    if (";&|\n()".includes(c)) {
      endSegment();
      continue;
    }
    if (/\s/.test(c)) {
      endToken();
      continue;
    }
    token += c;
    hasToken = true;
  }
  endSegment();
  return result;
}

const PREFIX_WORDS = new Set(["sudo", "command", "exec", "time", "nice", "nohup", "env", "&", ".", "then", "do", "else", "!"]);
const GLOBAL_WITH_ARG = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"]);

function gitInvocation(tokens) {
  let at = 0;
  while (at < tokens.length && (PREFIX_WORDS.has(tokens[at]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[at]))) at++;
  if (at >= tokens.length || !/(^|[\\/])git(\.exe)?$/i.test(tokens[at])) return null;
  let i = at + 1;
  while (i < tokens.length && tokens[i].startsWith("-")) {
    i += GLOBAL_WITH_ARG.has(tokens[i]) ? 2 : 1;
  }
  if (i >= tokens.length) return null;
  return { sub: tokens[i], args: tokens.slice(i + 1) };
}

function stashVerdict(args) {
  const first = args[0];
  const hasMessage = args.some((a) => a === "-m" || a === "--message" || /^--message=/.test(a) || /^-[A-Za-z]*m$/.test(a));
  if (first === undefined) return "bare `git stash`";
  if (["pop", "clear", "save"].includes(first)) return "`git stash " + first + "`";
  // apply/drop/branch with no explicit stash ref act on stash@{0}, which may be another session's entry.
  const refs = args.slice(first === "branch" ? 2 : 1).filter((a) => !a.startsWith("-"));
  if (["apply", "drop", "branch"].includes(first) && refs.length === 0) {
    return "`git stash " + args.join(" ") + "` without an explicit stash ref";
  }
  if ((first === "push" || first.startsWith("-")) && !hasMessage) return "`git stash " + args.join(" ") + "` without -m <unique-tag>";
  return null;
}

function check(command) {
  const text = stripHeredocs(String(command || ""));
  if (/(^|\s)-(ep|ex\w*)\s+['"]?bypass\b/i.test(text) || /Set-ExecutionPolicy\b[^;\n]*\bbypass\b/i.test(text)) {
    return ["deny", "ExecutionPolicy Bypass is a standing hard limit: run the script without it (it is unnecessary here and the classifier blocks it)."];
  }
  let ask = null;
  for (const tokens of segments(text)) {
    const git = gitInvocation(tokens);
    if (!git) continue;
    const { sub, args } = git;
    if (sub === "stash") {
      const bad = stashVerdict(args);
      if (bad) {
        return ["deny", bad + " is refused: the stash stack is shared by every worktree and session on the machine. Prefer a temporary WIP commit; if you must stash, use `git stash push -u -m <unique-tag>`, capture its SHA, `git stash apply <sha>`, then drop that entry by ref."];
      }
    }
    if (sub === "config" && args.some((a) => /^user\.(name|email)$/i.test(a)) &&
        !args.some((a) => /^(--get|--get-all|--get-regexp|--list|-l|--show-origin|--show-scope)$/.test(a))) {
      return ["deny", "Writing git user.name/user.email is refused: pass identity per command with `git -c user.name=... -c user.email=... commit`."];
    }
    if (["commit", "push", "merge", "rebase", "cherry-pick", "am", "revert", "pull"].includes(sub) &&
        (args.includes("--no-verify") || (sub === "commit" && args.some((a) => /^-[A-Za-z]*n[A-Za-z]*$/.test(a))))) {
      ask = ask || "`git " + sub + " --no-verify` skips the repo's hooks. Only with the user's explicit go-ahead.";
    }
    if (sub === "push" && args.some((a) => a === "--force" || /^--force-with-lease/.test(a) || a === "--force-if-includes" ||
        /^-[A-Za-z]*f[A-Za-z]*$/.test(a) || (/^\+./.test(a)))) {
      ask = ask || "Force push rewrites remote history. Only with the user's explicit go-ahead.";
    }
  }
  return ask ? ["ask", ask] : null;
}

function commandOf(payload, cursor) {
  if (payload.toolCall && typeof payload.toolCall === "object") {
    const args = payload.toolCall.args || {};
    return { command: args.CommandLine || args.command || "", shape: "antigravity" };
  }
  if (cursor) return { command: payload.command || "", shape: "cursor" };
  return { command: (payload.tool_input || {}).command, shape: "claude" };
}

function main(raw, cursor) {
  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    return 0;
  }
  const { command, shape } = commandOf(payload, cursor);
  const verdict = check(command);
  const message = verdict ? "git-guardrails: " + verdict[1] : "";
  if (shape === "cursor") {
    // Only answer when the guard has something to say. Printing "allow" for every other
    // command could auto-approve it and bypass Cursor's own approval flow.
    if (verdict) {
      process.stdout.write(JSON.stringify({ permission: verdict[0], user_message: message, agent_message: message }));
    }
    return 0;
  }
  if (!verdict) return 0;
  if (shape === "antigravity") {
    process.stdout.write(JSON.stringify({ decision: verdict[0], reason: message }));
    return 0;
  }
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: verdict[0],
      permissionDecisionReason: message,
    },
  }));
  return 0;
}

if (require.main === module) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => (raw += chunk));
  process.stdin.on("end", () => process.exit(main(raw, process.argv.includes("--cursor"))));
} else {
  // Public contract: other hooks may import `segments` and `stripHeredocs`.
  // Keep these names and signatures; test-hooks.js asserts them.
  module.exports = { check, segments, stripHeredocs };
}
