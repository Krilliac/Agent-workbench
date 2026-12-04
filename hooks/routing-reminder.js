#!/usr/bin/env node
// Model-routing reminder. Registered for Agent|Workflow on PreToolUse.
//
// Never blocks. When a delegation would silently inherit the main session's
// model (the strong, expensive tier), it adds a reminder of the routing table
// to the agent's context. Claude Code only (Agent/Task/Workflow tools):
//   - Agent: no `model` and `subagent_type` missing, "general-purpose" or
//     "claude".
//   - Workflow: an `agent(...)` call in the script (inline or scriptPath) whose
//     arguments name neither `agentType` nor `model`.
//   - Either tool: a `model` that is older than the latest id recorded in
//     the OPTIONAL state file ~/.claude/model-routing.json (maintained by the
//     user; shape {"families":{"sonnet":{"alias":"sonnet","latest":"claude-sonnet-5-5"}}};
//     absent file = no staleness checks), or a bare family name that has no
//     working alias (e.g. 'mythos', which silently runs on Sonnet).
// Why: a whole fleet once ran its edits and builds on the strong tier because
// nothing set the role (lesson, 2026-10-19).
// Self-test: node <workbench>/hooks/test-routing-reminder.js
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

const STATE_PATH = path.join(os.homedir(), ".claude", "model-routing.json");

function loadFamilies(statePath) {
  try { return JSON.parse(fs.readFileSync(statePath || STATE_PATH, "utf8")).families || {}; } catch { return {}; }
}

function parseId(id) {
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d+))?$/.exec(String(id || ""));
  return m ? { family: m[1], major: Number(m[2]), minor: Number(m[3] || 0) } : null;
}

// Returns one warning per model name that is stale or is a family name with no working alias.
function staleModels(names, families) {
  const out = [];
  for (const name of new Set(names)) {
    const fam = families[name];
    if (fam && !fam.alias && fam.latest) {
      out.push(`model '${name}' is not a working alias (it silently runs on Sonnet): use '${fam.latest}'`);
      continue;
    }
    const got = parseId(name);
    const latest = got && families[got.family] && parseId(families[got.family].latest);
    if (latest && (got.major < latest.major || (got.major === latest.major && got.minor < latest.minor))) {
      out.push(`model '${name}' is older than the current ${got.family} ('${families[got.family].latest}'): use the latest`);
    }
  }
  return out;
}

function modelNamesInScript(script) {
  const names = [];
  const re = /\bmodel\s*:\s*(['"`])([^'"`$]+)\1/g;
  let m;
  while ((m = re.exec(script)) !== null) { names.push(m[2]); }
  return names;
}

const UNROUTED_TYPES = new Set(["", "general-purpose", "claude"]);

const REMINDER =
  "routing-reminder: this delegation inherits the session model (the strong tier). Routing table: code edits -> " +
  "implementer (mid tier), tests -> test-author (mid tier), builds/test runs -> build-runner (fast tier), search -> " +
  "Explore / model 'haiku', review -> reviewer. Set subagent_type (Agent) or agentType/model (Workflow agent()). " +
  "Keep the strong tier only for diagnosis/design-heavy work and say so in the prompt.";

// Returns the argument text of every `agent(` call, skipping string and
// template-literal contents when matching the closing parenthesis.
function agentCallArgs(script) {
  const calls = [];
  const re = /(^|[^\w.$])agent\s*\(/g;
  let m;
  while ((m = re.exec(script)) !== null) {
    const start = m.index + m[0].length;
    let depth = 1;
    let i = start;
    const stack = []; // string delimiters, and "}" for ${ } inside templates
    while (i < script.length && depth > 0) {
      const c = script[i];
      const top = stack[stack.length - 1];
      if (top === "'" || top === '"') {
        if (c === "\\") { i += 2; continue; }
        if (c === top) { stack.pop(); }
      } else if (top === "`") {
        if (c === "\\") { i += 2; continue; }
        if (c === "`") { stack.pop(); }
        else if (c === "$" && script[i + 1] === "{") { stack.push("}"); i += 2; continue; }
      } else {
        if (c === "'" || c === '"' || c === "`") { stack.push(c); }
        else if (top === "}" && c === "}") { stack.pop(); }
        else if (c === "{" && top === "}") { stack.push("}"); }
        else if (c === "(") { depth++; }
        else if (c === ")") { depth--; }
      }
      i++;
    }
    calls.push(script.slice(start, i - 1));
  }
  return calls;
}

function unroutedAgentCalls(script) {
  return agentCallArgs(script).filter((args) => !/\b(agentType|model)\s*:/.test(args)).length;
}

function check(payload, statePath) {
  const name = payload.tool_name || "";
  const input = payload.tool_input || {};
  const families = loadFamilies(statePath);
  const notes = [];
  if (name === "Agent" || name === "Task") {
    const type = String(input.subagent_type || "").trim();
    if (!input.model && UNROUTED_TYPES.has(type)) { notes.push(REMINDER); }
    if (input.model) { notes.push(...staleModels([String(input.model)], families)); }
  } else if (name === "Workflow") {
    let script = input.script || "";
    if (!script && input.scriptPath) {
      try { script = fs.readFileSync(input.scriptPath, "utf8"); } catch { return null; }
    }
    const n = unroutedAgentCalls(script);
    if (n > 0) { notes.push(`${REMINDER} (${n} agent() call(s) in this script set neither agentType nor model.)`); }
    notes.push(...staleModels(modelNamesInScript(script), families));
  }
  if (notes.length === 0) { return null; }
  return notes.map((t) => (t.startsWith("routing-reminder:") ? t : `routing-reminder: ${t}`)).join(" ");
}

module.exports = { check, unroutedAgentCalls, agentCallArgs, staleModels, modelNamesInScript };

if (require.main === module) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (d) => { raw += d; });
  process.stdin.on("end", () => {
    let message = null;
    try { message = check(JSON.parse(raw || "{}")); } catch { message = null; }
    if (message) {
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: message },
      }));
    }
    process.exit(0);
  });
}
