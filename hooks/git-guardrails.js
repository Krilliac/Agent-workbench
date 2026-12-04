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
//   deny  `-ExecutionPolicy Bypass|Unrestricted` (also `-ep:Bypass`) and
//         `Set-ExecutionPolicy ... Bypass|Unrestricted` (a standing hard limit).
//   ask   `powershell -EncodedCommand ...` (the guard cannot read it) and
//         `git -c alias.x=... x` (an inline alias hides the real subcommand).
//   Wrapped forms are looked through to a depth of 3: `bash|sh|zsh|dash -c`,
//         `pwsh|powershell -Command`, `cmd /c|/k`, `$(...)` and backticks.
//   This guards against an agent's mistakes, not a determined caller (who can
//   always write a script file and run it): cheap coverage, not a shell parser.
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

function quoteMap(line) {
  // One linear pass: out[i] is true when position i is not inside '...' or "...".
  // `$(` opens a fresh unquoted context (even inside double quotes) until its `)`.
  const out = new Array(line.length + 1);
  const stack = [];
  let q = null;
  for (let i = 0; i < line.length; i++) {
    out[i] = q === null;
    const c = line[i];
    if (q === "'") {
      if (c === "'") q = null;
    } else if (q === '"') {
      if (c === '"') q = null;
      else if (c === "\\") {
        i++;
        if (i < line.length) out[i] = false;
      } else if (c === "$" && line[i + 1] === "(") {
        stack.push('"');
        q = null;
        i++;
        out[i] = false;
      }
    } else if (c === "'" || c === '"') {
      q = c;
    } else if (c === "$" && line[i + 1] === "(") {
      stack.push(null);
      i++;
      out[i] = true;
    } else if (c === ")" && stack.length) {
      q = stack.pop();
    }
  }
  out[line.length] = q === null;
  return out;
}

function stripHeredocs(text) {
  // Drop bash `<<TAG ... TAG` bodies and PowerShell `@' ... '@` / `@" ... "@`.
  // An opener only counts outside quotes, and a body with no terminator is kept
  // (fail closed) so it is still scanned.
  const lines = text.split(/\r?\n/);
  const out = [];
  let until = null;
  let bodyStart = 0;
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    if (until !== null) {
      if (until(line)) until = null;
      continue;
    }
    const hs = line.match(/@(['"])\s*$/);
    if (hs && quoteMap(line)[hs.index]) {
      const q = hs[1];
      out.push(line.replace(/@(['"])\s*$/, "HERESTRING"));
      until = (l) => l.startsWith(q + "@");
      bodyStart = n + 1;
      continue;
    }
    out.push(line);
    if (!/<<</.test(line)) {
      const re = /<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g;
      let m;
      let qm = null;
      while ((m = re.exec(line)) !== null) {
        qm = qm || quoteMap(line);
        if (!qm[m.index]) continue;
        const tag = m[2];
        until = (l) => l.replace(/^\t+/, "") === tag;
        bodyStart = n + 1;
        break;
      }
    }
  }
  if (until !== null) {
    for (let k = bodyStart; k < lines.length; k++) out.push(lines[k]);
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
    if (";&|\n()`".includes(c)) {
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

function commandIndex(tokens) {
  let at = 0;
  while (at < tokens.length && (PREFIX_WORDS.has(tokens[at]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[at]))) at++;
  return at;
}

function baseName(token) {
  return token.split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, "");
}

function gitInvocation(tokens) {
  const at = commandIndex(tokens);
  if (at >= tokens.length || !/(^|[\\/])git(\.exe)?$/i.test(tokens[at])) return null;
  let i = at + 1;
  const configs = [];
  while (i < tokens.length && tokens[i].startsWith("-")) {
    if (tokens[i] === "-c" && i + 1 < tokens.length) configs.push(tokens[i + 1]);
    i += GLOBAL_WITH_ARG.has(tokens[i]) ? 2 : 1;
  }
  if (i >= tokens.length) return null;
  return { sub: tokens[i], args: tokens.slice(i + 1), configs };
}

const MAX_DEPTH = 3;

function psArgs(rest) {
  // Arguments before -File/-f: after it they belong to the script, not to PowerShell.
  const k = rest.findIndex((t) => {
    const low = t.toLowerCase();
    return low.length >= 2 && low.startsWith("-") && "-file".startsWith(low);
  });
  return k >= 0 ? rest.slice(0, k) : rest;
}

function nestedCommand(tokens) {
  // For `bash -c STR`, `pwsh -Command STR`, `cmd /c STR...`: the string to re-check, else null.
  const at = commandIndex(tokens);
  if (at >= tokens.length) return null;
  const word = baseName(tokens[at]);
  const rest = tokens.slice(at + 1);
  if (["bash", "sh", "zsh", "dash"].includes(word)) {
    const j = rest.findIndex((t) => /^-[A-Za-z]*c[A-Za-z]*$/.test(t));
    return j >= 0 && j + 1 < rest.length ? rest[j + 1] : null;
  }
  if (word === "powershell" || word === "pwsh") {
    const own = psArgs(rest);
    const j = own.findIndex((t) => {
      const low = t.toLowerCase();
      return low.length >= 2 && low.startsWith("-") && "-command".startsWith(low);
    });
    return j >= 0 && j + 1 < rest.length ? rest.slice(j + 1).join(" ") : null;
  }
  if (word === "cmd") {
    const j = rest.findIndex((t) => /^\/[ck]$/i.test(t));
    return j >= 0 && j + 1 < rest.length ? rest.slice(j + 1).join(" ") : null;
  }
  return null;
}

function isEncodedPowerShell(tokens) {
  const at = commandIndex(tokens);
  if (at >= tokens.length) return false;
  const word = baseName(tokens[at]);
  if (word !== "powershell" && word !== "pwsh") return false;
  return psArgs(tokens.slice(at + 1)).some((t) => {
    if (!t.startsWith("-")) return false;
    const low = t.slice(1).toLowerCase();
    return low === "e" || low === "ec" || (low.length >= 2 && "encodedcommand".startsWith(low));
  });
}

function withoutSingleQuoted(text) {
  let out = "";
  let q = null;
  for (const c of text) {
    if (q === "'") {
      if (c === "'") q = null;
      continue;
    }
    if (q === '"') {
      if (c === '"') q = null;
    } else if (c === "'" || c === '"') {
      q = c;
    }
    out += c;
  }
  return out;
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
  return checkText(String(command || ""), 0);
}

function checkText(raw, depth) {
  const text = stripHeredocs(raw);
  if (/(^|\s)-(ep|ex\w*)(\s+|:)['"]?(bypass|unrestricted)\b/i.test(text) ||
      /Set-ExecutionPolicy\b[^;\n]*\b(bypass|unrestricted)\b/i.test(text)) {
    return ["deny", "ExecutionPolicy Bypass/Unrestricted is a standing hard limit: run the script without it (it is unnecessary here and the classifier blocks it)."];
  }
  let ask = null;
  const nested = [];
  if (depth < MAX_DEPTH) {
    for (const m of withoutSingleQuoted(text).matchAll(/\$\(([^()]*)\)/g)) nested.push(m[1]);
  }
  for (const tokens of segments(text)) {
    if (isEncodedPowerShell(tokens)) {
      ask = ask || "An encoded PowerShell command cannot be read by this guard, so it cannot be checked for stash, force-push or ExecutionPolicy use. Only with the user's explicit go-ahead.";
    }
    if (depth < MAX_DEPTH) {
      const inner = nestedCommand(tokens);
      if (inner !== null) nested.push(inner);
    }
    const git = gitInvocation(tokens);
    if (!git) continue;
    const { sub, args, configs } = git;
    if (configs.some((c) => /^alias\./i.test(c))) {
      ask = ask || "Defining a git alias inline hides the real subcommand from this guard. Only with the user's explicit go-ahead.";
    }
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
  for (const inner of nested) {
    const verdict = checkText(inner, depth + 1);
    if (!verdict) continue;
    if (verdict[0] === "deny") return verdict;
    if (!ask) ask = verdict[1];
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
  let verdict = null;
  try {
    verdict = check(command);
  } catch {
    return 0;
  }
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
