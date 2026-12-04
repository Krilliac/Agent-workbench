#!/usr/bin/env node
// Self-test for routing-reminder.js: node <workbench>/hooks/test-routing-reminder.js
"use strict";

const path = require("path");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const { check, unroutedAgentCalls, staleModels, modelNamesInScript } = require("./routing-reminder.js");

let failures = 0;
const expect = (label, actual, wanted) => {
  if (actual !== wanted) {
    failures++;
    console.log(`FAIL ${label}: got ${JSON.stringify(actual)}, want ${JSON.stringify(wanted)}`);
  }
};
const reminds = (payload) => check(payload, "Z:/no/such/state.json") !== null;
const reminds2 = (payload) => check(payload, statePath) !== null;

expect("agent general-purpose", reminds({ tool_name: "Agent", tool_input: { subagent_type: "general-purpose", prompt: "x" } }), true);
expect("agent no type", reminds({ tool_name: "Agent", tool_input: { prompt: "x" } }), true);
expect("agent implementer", reminds({ tool_name: "Agent", tool_input: { subagent_type: "implementer" } }), false);
expect("agent reviewer", reminds({ tool_name: "Agent", tool_input: { subagent_type: "reviewer" } }), false);
expect("agent general + model", reminds({ tool_name: "Agent", tool_input: { subagent_type: "general-purpose", model: "sonnet" } }), false);
expect("other tool", reminds({ tool_name: "Bash", tool_input: { command: "ls" } }), false);

const routed = "const a = await agent(`do ${x} (thing)`, { label: 'a)', agentType: 'implementer' })";
const unrouted = "const b = await agent(`fix ${f.id} ) here`, { label: `l:${i}`, phase: 'Lanes' })";
const modelSet = "agent('search', {model: 'haiku'})";
const nested = "agent(prompt(f, { a: 1 }), { schema: S })";
const notACall = "const myagent(x); subagent('y'); obj.agent('z')";
expect("routed call", unroutedAgentCalls(routed), 0);
expect("unrouted call", unroutedAgentCalls(unrouted), 1);
expect("model set", unroutedAgentCalls(modelSet), 0);
expect("nested parens", unroutedAgentCalls(nested), 1);
expect("not agent() calls", unroutedAgentCalls(notACall), 0);
expect("mixed", unroutedAgentCalls([routed, unrouted, modelSet, nested].join("\n")), 2);
expect("workflow reminds", reminds({ tool_name: "Workflow", tool_input: { script: unrouted } }), true);
expect("workflow silent", reminds({ tool_name: "Workflow", tool_input: { script: routed } }), false);
expect("workflow missing scriptPath", reminds({ tool_name: "Workflow", tool_input: { scriptPath: "Z:/no/such/file.js" } }), false);

// Stale and alias-less model names, against a fixed state file (never the live one).
const fam = { sonnet: { alias: "sonnet", latest: "claude-sonnet-5-5" }, mythos: { alias: null, latest: "claude-mythos-5-2" } };
const statePath = path.join(os.tmpdir(), `routing-reminder-test-${process.pid}.json`);
fs.writeFileSync(statePath, JSON.stringify({ families: fam }));
expect("alias-less family warns", staleModels(["mythos"], fam).length, 1);
expect("older full id warns", staleModels(["claude-mythos-5-1"], fam).length, 1);
expect("older major warns", staleModels(["claude-sonnet-4-9"], fam).length, 1);
expect("latest full id is quiet", staleModels(["claude-mythos-5-2"], fam).length, 0);
expect("newer full id is quiet", staleModels(["claude-mythos-5-3"], fam).length, 0);
expect("working alias is quiet", staleModels(["sonnet", "haiku"], fam).length, 0);
expect("unknown family is quiet", staleModels(["claude-other-1-0"], fam).length, 0);
expect("no state file is quiet", staleModels(["mythos"], {}).length, 0);
expect("script model names", modelNamesInScript("agent(p, {model: 'haiku'}); agent(q, { agentType: 'x', model: \"claude-mythos-5-1\" }); agent(r, {model: id})").join(","), "haiku,claude-mythos-5-1");
expect("workflow stale model reminds", reminds2({ tool_name: "Workflow", tool_input: { script: "agent('s', {model: 'claude-mythos-5-1'})" } }), true);
expect("workflow alias-less reminds", reminds2({ tool_name: "Workflow", tool_input: { script: "agent('s', {model: 'mythos'})" } }), true);
expect("workflow current model quiet", reminds2({ tool_name: "Workflow", tool_input: { script: "agent('s', {model: 'claude-mythos-5-2'})" } }), false);
expect("agent stale model reminds", reminds2({ tool_name: "Agent", tool_input: { subagent_type: "implementer", model: "claude-sonnet-4-9" } }), true);
expect("agent alias quiet", reminds2({ tool_name: "Agent", tool_input: { subagent_type: "implementer", model: "sonnet" } }), false);
fs.unlinkSync(statePath);

// End to end through stdin/stdout, as the host tool runs it.
const run = (payload) => spawnSync(process.execPath, [path.join(__dirname, "routing-reminder.js")], { input: JSON.stringify(payload), encoding: "utf8" });
const loud = run({ tool_name: "Agent", tool_input: { subagent_type: "general-purpose" } });
expect("e2e exit code", loud.status, 0);
expect("e2e context", JSON.parse(loud.stdout).hookSpecificOutput.additionalContext.startsWith("routing-reminder:"), true);
const quiet = run({ tool_name: "Agent", tool_input: { subagent_type: "implementer" } });
expect("e2e silent stdout", quiet.stdout, "");
expect("e2e bad json", run("not json").status, 0);

console.log(failures === 0 ? "routing-reminder: all tests passed" : `routing-reminder: ${failures} failure(s)`);
process.exit(failures === 0 ? 0 : 1);
