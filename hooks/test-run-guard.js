#!/usr/bin/env node
// PostToolUse(Bash|PowerShell): a test run that selected nothing is not a pass.
//
// A -k/-m typo, a bad glob, a non-test file, a ctest -R filter or a
// flutter/dart test --name filter can all finish cleanly having run nothing,
// and the clean finish reads as green. When a pytest/ctest/flutter test/dart
// test command reports that it selected no tests, exit 2 so the finding is fed
// back to the agent instead of being reported as a pass.
//
// dotnet test: a --filter matching nothing also exits 0. A multi-assembly run
// prints "No test matches" for every assembly the filter skips, so dotnet is
// flagged only when the output has such a marker AND no summary with a
// non-zero count. Limit: one OR-part of a filter matching nothing while others
// match is not detectable from the output; check per-part counts for that.
// Self-test: node <workbench>/hooks/test-hooks.js
"use strict";

const RUNNER = /\b(pytest|ctest|flutter(\.bat)?\s+test|dart(\.exe)?\s+test)\b/i;
const NOTHING_RAN = [
  /\bno tests ran\b/i, //                          pytest (exit 5), dart/flutter test
  /\bcollected 0 items\b/, //                      pytest
  /No tests were found!!!/, //                     ctest
  /^[\s=]*\d+ deselected in [\d.]+s[\s=]*$/m, //  pytest: every test deselected
];

const DOTNET = /\bdotnet(\.exe)?\s+test\b/i;
const DOTNET_NOTHING = [
  /No test matches the given testcase filter/,
  /No test is available in /,
  /^\s*Total tests:\s*0\s*$/m,
];
const DOTNET_RAN = [
  /^\s*Total tests:\s*[1-9]/m,
  /\b(Passed|Failed)!\s+-\s+Failed:\s+\d+,\s+Passed:\s+\d+,\s+Skipped:\s+\d+,\s+Total:\s+[1-9]/,
];

function responseText(response) {
  if (response === undefined || response === null) return "";
  if (typeof response === "string") return response;
  const parts = ["stdout", "stderr", "output", "content"]
    .map((key) => response[key])
    .filter((value) => typeof value === "string");
  return parts.length ? parts.join("\n") : JSON.stringify(response);
}

function checkDotnet(out) {
  const hit = DOTNET_NOTHING.find((re) => re.test(out));
  if (!hit || DOTNET_RAN.some((re) => re.test(out))) return null;
  return hit.source;
}

function check(command, response) {
  const cmd = String(command || "");
  if (DOTNET.test(cmd)) return checkDotnet(responseText(response));
  if (!RUNNER.test(cmd)) return null;
  const out = responseText(response);
  const hit = NOTHING_RAN.find((re) => re.test(out));
  return hit ? hit.source : null;
}

function main(raw) {
  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    return 0;
  }
  const hit = check((payload.tool_input || {}).command, payload.tool_response);
  if (!hit) return 0;
  process.stderr.write(
    "test-run-guard: that run selected no tests (matched " + hit + "). " +
    "That is not a pass -- fix the selection (path, -k/-m filter, --filter, test name) " +
    "and rerun before reporting a result.\n"
  );
  return 2;
}

if (require.main === module) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => (raw += chunk));
  process.stdin.on("end", () => process.exit(main(raw)));
} else {
  module.exports = { check };
}
