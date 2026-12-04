#!/usr/bin/env node
// Self-test for the Node hooks in this folder. Run: node <workbench>/hooks/test-hooks.js
// Spawns each hook exactly as the host tool does (JSON on stdin) and checks the
// exit code and decision. Exit 0 only if every case passes AND every hook ran.
"use strict";

const path = require("path");
const { spawnSync } = require("child_process");

const here = __dirname;
let failures = 0;
let ran = 0;

function runHook(script, payload) {
  const res = spawnSync(process.execPath, [path.join(here, script)], {
    input: JSON.stringify(payload), encoding: "utf8", timeout: 120000,
  });
  let decision = null;
  try {
    decision = JSON.parse(res.stdout || "null")?.hookSpecificOutput?.permissionDecision || null;
  } catch {
    decision = null;
  }
  return { status: res.status, decision, stderr: res.stderr || "" };
}

function expect(label, got, want) {
  ran++;
  if (got === want) return;
  failures++;
  console.log("FAIL " + label + ": got " + JSON.stringify(got) + ", want " + JSON.stringify(want));
}

// --- git-guardrails (PreToolUse): expected decision per command --------------
const guard = (command, tool = "Bash") =>
  runHook("git-guardrails.js", { hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command } }).decision;

const GUARD_CASES = [
  ["git stash", "deny"],
  ["git stash pop", "deny"],
  ["git stash clear", "deny"],
  ["git stash -u", "deny"],
  ["git stash push -u", "deny"],
  ['git stash save "wip"', "deny"],
  ["cd /d/repo && git stash", "deny"],
  ["git -C /work/repo stash", "deny"],
  ['"C:\\Program Files\\Git\\bin\\git.exe" stash pop', "deny"],
  ["git stash list", null],
  ["git stash show -p stash@{0}", null],
  ["git stash push -u -m wip-tag-123", null],
  ["git stash apply 1a2b3c4d", null],
  ["git stash apply", "deny"],
  ["git stash apply --index", "deny"],
  ["git stash drop", "deny"],
  ["git stash drop stash@{3}", null],
  ["git stash branch tmp-branch", "deny"],
  ["git stash branch tmp-branch 1a2b3c4d", null],
  ['echo "git stash pop"', null],
  ['git log --grep stash --oneline', null],
  ['grep -rn "git stash" docs', null],
  ["git commit -q -F - <<'EOF'\nNever run git stash pop here.\nEOF", null],
  ["git commit -m @'\ndon't use git stash; it is shared\n'@", null],
  ["git config user.email someone@example.com", "deny"],
  ['git config --global user.name "N"', "deny"],
  ["git config --get user.email", null],
  ["git -c user.name=Bot -c user.email=bot@example.com commit -q -m x", null],
  ["git push --force origin feature", "ask"],
  ["git push -f origin feature", "ask"],
  ["git push --force-with-lease", "ask"],
  ["git push origin +main", "ask"],
  ["git push -u origin feature", null],
  ["git commit --no-verify -m x", "ask"],
  ["git commit -nm x", "ask"],
  ['git commit -m "mention --no-verify in text"', null],
  ["powershell -ExecutionPolicy Bypass -File x.ps1", "deny"],
  ["pwsh -ep bypass -c x", "deny"],
  ["Set-ExecutionPolicy -Scope Process Bypass", "deny"],
  ["powershell -NoProfile -File x.ps1", null],
  ["powershell -ExecutionPolicy:Bypass -File x.ps1", "deny"],
  ["pwsh -ep unrestricted -File x.ps1", "deny"],
  ["Set-ExecutionPolicy Unrestricted", "deny"],
  ["powershell -enc SQBFAFgA", "ask"],
  ["pwsh -EncodedCommand abc", "ask"],
  ['bash -c "git stash"', "deny"],
  ["sh -lc 'git stash pop'", "deny"],
  ['pwsh -Command "git stash"', "deny"],
  ["cmd /c git stash", "deny"],
  ["echo $(git stash)", "deny"],
  ["echo `git stash`", "deny"],
  ["git -c alias.s=stash s", "ask"],
  ['git -c alias.p="push --force" p', "ask"],
  ['echo "<<EOF"\ngit stash', "deny"],
  ["cat <<EOF\ngit stash", "deny"],
  ['git commit -m "docs: never run git stash pop"', null],
  ['bash -c "git status"', null],
  ["git -c user.name=x commit -m msg", null],
  ["cat <<'EOF'\ngit stash\nEOF", null],
  ["pwsh -NoProfile -File build.ps1", null],
  ["cmd /c dir", null],
  ["git commit -m \"$(cat <<'EOF'\nfeat: guard denies -Execution" + "Policy Bypass\nEOF\n)\"", null],
  ["git commit -m \"$(cat <<'EOF'\nfeat: guard looks through echo $(git stash)\nEOF\n)\"", null],
  ["git commit -m \"$(cat <<'EOF'\nfix: a lone \" quote\ngit stash pop is now denied\nEOF\n)\"", null],
  ['echo "$(git stash)"', "deny"],
  ['echo "<<EOF"\ngit stash\nEOF', "deny"],
  ["echo \"@'\n\"; git stash\n'@", "deny"],
  ["echo '$(git stash)'", null],
  ["pwsh -File run.ps1 -e prod", null],
  ["pwsh -File x.ps1 -c \"git stash\"", null],
];
for (const [command, want] of GUARD_CASES) expect("guard " + JSON.stringify(command), guard(command), want);
expect("guard PowerShell tool", guard("git stash pop", "PowerShell"), "deny");

// --- git-guardrails module contract (host-guards.js imports these) ------------
const guardModule = require(path.join(here, "git-guardrails.js"));
for (const name of ["check", "segments", "stripHeredocs"]) {
  expect("guard export " + name, typeof guardModule[name], "function");
}
expect("guard export segments shape", JSON.stringify(guardModule.segments("git status; echo 'a;b'")), JSON.stringify([["git", "status"], ["echo", "a;b"]]));
expect("guard unparseable payload fails open", spawnSync(process.execPath, [path.join(here, "git-guardrails.js")], { input: "not json", encoding: "utf8" }).status, 0);

// --- other tools' payload shapes ---------------------------------------------
const rawRun = (payload, args = []) => spawnSync(process.execPath, [path.join(here, "git-guardrails.js"), ...args], { input: JSON.stringify(payload), encoding: "utf8" });
const ag = rawRun({ hookEventName: "PreToolUse", toolCall: { name: "run_command", args: { CommandLine: "git stash pop" } } });
expect("antigravity deny", JSON.parse(ag.stdout).decision, "deny");
expect("antigravity allow is silent", rawRun({ toolCall: { name: "run_command", args: { CommandLine: "git status" } } }).stdout, "");
expect("cursor ask", JSON.parse(rawRun({ command: "git push --force" }, ["--cursor"]).stdout).permission, "ask");
expect("cursor silent on allow", rawRun({ command: "git status" }, ["--cursor"]).stdout, "");

// --- test-run-guard (PostToolUse): exit 2 only when nothing ran --------------
const testGuard = (command, stdout) =>
  runHook("test-run-guard.js", { hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command }, tool_response: { stdout, stderr: "" } }).status;

const TEST_CASES = [
  ["pytest -q tests/test_x.py -k nomatch", "27 deselected in 0.50s\n", 2],
  ["python -m pytest tests/missing.py", "\nno tests ran in 0.01s\n", 2],
  ["pytest tests -v", "collected 0 items\n", 2],
  ["ctest --test-dir build -R zzz", "No tests were found!!!\n", 2],
  ["flutter test --name zzz", "No tests ran.\n", 2],
  ["pytest -q -k rendered", "1 failed, 27 deselected in 2.44s\n", 0],
  ["pytest -q", "41 passed in 2.43s\n", 0],
  ["grep -rn deselected tests", "5 deselected in 1.0s\n", 0],
  // dotnet test: a --filter that matches nothing finishes rc 0 (lesson, 2026-10-10)
  ["dotnet test tests/A.Tests -c Release --filter FullyQualifiedName~Zzz", "No test matches the given testcase filter `FullyQualifiedName~Zzz` in C:\\x\\A.Tests.dll\n", 2],
  ["dotnet test A.slnx --no-build --filter X", "No test matches the given testcase filter `X` in a.dll\nNo test matches the given testcase filter `X` in b.dll\n", 2],
  ["dotnet test tests/ci/Game.slnf", "Test Run Successful.\nTotal tests: 0\n", 2],
  ["dotnet.exe test B.Tests", "No test is available in C:\\x\\B.Tests.dll. Make sure that test discoverer & executors are registered\n", 2],
  // multi-assembly runs print per-assembly "No test matches" noise beside real results: not flagged
  ["dotnet test A.slnx --filter Y", "No test matches the given testcase filter `Y` in k.dll\nPassed!  - Failed:     0, Passed:    12, Skipped:     0, Total:    12, Duration: 1 s - A.Tests.dll (net10.0)\n", 0],
  ["dotnet test A.slnx --filter Y", "No test matches the given testcase filter `Y` in k.dll\nTotal tests: 31\n     Passed: 30\n     Failed: 1\n", 0],
  ["dotnet test A.slnx", "Failed!  - Failed:     2, Passed:     0, Skipped:     0, Total:     2, Duration: 1 s - A.Tests.dll (net10.0)\n", 0],
  ["dotnet build A.slnx", "No test matches the given testcase filter\n", 0],
];
for (const [command, stdout, want] of TEST_CASES) expect("test-guard " + JSON.stringify(command), testGuard(command, stdout), want);

console.log((failures ? "FAILED " : "ok ") + (ran - failures) + "/" + ran + " cases passed");
process.exit(failures || ran === 0 ? 1 : 0);
