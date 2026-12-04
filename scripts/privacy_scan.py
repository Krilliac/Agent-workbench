#!/usr/bin/env python3
"""Scan files or a git diff for secrets and personal data before publishing.

This repository is public. Run this before every commit:

    python scripts/privacy_scan.py --diff origin/main      # everything added since a base, incl. uncommitted
    python scripts/privacy_scan.py --staged                # lines staged for commit
    python scripts/privacy_scan.py path/ other/file.md     # whole files

Checks: private keys, provider tokens, credential assignments, email
addresses, IPv4 addresses, personal home-directory paths, and an optional
deny-list of private terms (machine names, account handles, private project
names) kept OUTSIDE the repository:

    $AGENT_WORKBENCH_DENYLIST            (path to a file), or
    ~/.config/agent-workbench/denylist.txt

one term per line, case-insensitive, '#' comments allowed. The deny-list is
never printed in full; matches are shown masked.

Exit codes: 0 clean, 1 findings, 2 usage or git error. Standard library only.
"""
from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

RULES: list[tuple[str, re.Pattern[str]]] = [
    ("private-key", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("aws-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("github-token", re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b")),
    ("openai-or-anthropic-key", re.compile(r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b")),
    ("google-api-key", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("slack-token", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b")),
    ("hf-token", re.compile(r"\bhf_[A-Za-z0-9]{30,}\b")),
    ("credential-assignment", re.compile(
        r"(?i)\b(?:api[_-]?key|secret|token|passw(?:or)?d|client[_-]?secret)\b\s*[:=]\s*['\"][^'\"\s<>{}$]{8,}['\"]")),
    ("email", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
    ("ipv4", re.compile(r"(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])")),
    ("home-path", re.compile(
        r"(?i)(?:\b[A-Z]:[\\/]{1,2}Users[\\/]{1,2}|/c/Users/|/Users/|/home/)(?!<|\{|\$|Public\b|Default\b|you\b|user\b|me\b|name\b|USERNAME\b|runner\b)[A-Za-z0-9._-]+")),
]

ALLOWED_EMAILS = re.compile(
    r"(?i)^(?:noreply@anthropic\.com|[^@]+@users\.noreply\.github\.com|[^@]+@example\.(?:com|org|net)|git@github\.com)$")
ALLOWED_IPS = re.compile(r"^(?:127\.0\.0\.1|0\.0\.0\.0|255\.255\.255\.\d+|192\.0\.2\.\d+|198\.51\.100\.\d+|203\.0\.113\.\d+)$")
# Dotted version strings look like IPs; skip when preceded by "v" or a version word.
VERSIONISH = re.compile(r"(?i)(?:\bv|version\s*|ver\s*)$")

SKIP_SUFFIXES = {".png", ".jpg", ".jpeg", ".gif", ".ico", ".pdf", ".zip", ".exe", ".dll", ".pyc"}


def load_denylist() -> list[str]:
    candidates = []
    env = os.environ.get("AGENT_WORKBENCH_DENYLIST")
    if env:
        candidates.append(Path(env))
    candidates.append(Path.home() / ".config" / "agent-workbench" / "denylist.txt")
    terms: list[str] = []
    for path in candidates:
        if path.is_file():
            for line in path.read_text(encoding="utf-8").splitlines():
                line = line.split("#", 1)[0].strip()
                if line:
                    terms.append(line)
            break
    return terms


def mask(text: str) -> str:
    if len(text) <= 4:
        return "*" * len(text)
    return text[:2] + "*" * (len(text) - 4) + text[-2:]


def scan_line(line: str, deny: list[re.Pattern[str]]) -> list[tuple[str, str]]:
    hits: list[tuple[str, str]] = []
    for name, rx in RULES:
        for m in rx.finditer(line):
            value = m.group(0)
            if name == "email" and ALLOWED_EMAILS.match(value):
                continue
            if name == "ipv4":
                if ALLOWED_IPS.match(value) or VERSIONISH.search(line[: m.start()]):
                    continue
            hits.append((name, mask(value)))
    for rx in deny:
        for m in rx.finditer(line):
            hits.append(("denylist", mask(m.group(0))))
    return hits


def iter_files(paths: list[str]):
    for raw in paths:
        p = Path(raw)
        if p.is_dir():
            for f in sorted(p.rglob("*")):
                if f.is_file() and ".git" not in f.parts and f.suffix.lower() not in SKIP_SUFFIXES:
                    yield f
        elif p.is_file():
            yield p


def read_text(f: Path) -> str | None:
    try:
        raw = f.read_bytes()
    except OSError as exc:
        print(f"privacy_scan: WARNING: cannot read {f}: {exc}", file=sys.stderr)
        return None
    for enc in (("utf-16",) if raw[:2] in (b"\xff\xfe", b"\xfe\xff") else ("utf-8-sig",)):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            pass
    if b"\x00" not in raw[:4096]:
        return raw.decode("utf-8", errors="replace")
    print(f"privacy_scan: WARNING: skipped binary or undecodable file {f}", file=sys.stderr)
    return None


def file_lines(paths: list[str]):
    for f in iter_files(paths):
        text = read_text(f)
        if text is None:
            continue
        for n, line in enumerate(text.splitlines(), 1):
            yield str(f), n, line


def git_out(args: list[str]) -> str:
    try:
        return subprocess.run(["git", *args], capture_output=True, text=True, encoding="utf-8",
                              check=True).stdout
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        print(f"privacy_scan: git {' '.join(args[:2])} failed: {exc}", file=sys.stderr)
        sys.exit(2)


def since_base_lines(base: str):
    """Lines added since the merge base with BASE: committed, staged, unstaged and untracked."""
    merge_base = git_out(["merge-base", base, "HEAD"]).strip()
    yield from diff_lines([merge_base])
    untracked = [p for p in git_out(["ls-files", "--others", "--exclude-standard"]).splitlines() if p]
    yield from file_lines(untracked)


def diff_lines(args: list[str]):
    try:
        out = subprocess.run(["git", "diff", "--unified=0", "--no-color", *args],
                             capture_output=True, text=True, encoding="utf-8", check=True).stdout
    except (subprocess.CalledProcessError, FileNotFoundError) as exc:
        print(f"privacy_scan: git diff failed: {exc}", file=sys.stderr)
        sys.exit(2)
    current, lineno = "?", 0
    for line in out.splitlines():
        if line.startswith("+++ "):
            current = line[6:] if line.startswith("+++ b/") else line[4:]
        elif line.startswith("@@"):
            m = re.search(r"\+(\d+)", line)
            lineno = int(m.group(1)) if m else 0
        elif line.startswith("+") and not line.startswith("+++"):
            yield current, lineno, line[1:]
            lineno += 1


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n", 1)[0])
    ap.add_argument("paths", nargs="*", help="files or directories to scan whole")
    ap.add_argument("--diff", metavar="BASE", help="scan everything added since the merge base with BASE "
                    "(e.g. origin/main): commits, staged, unstaged and untracked files")
    ap.add_argument("--staged", action="store_true", help="scan lines staged for commit")
    ns = ap.parse_args()

    deny_terms = load_denylist()
    deny = [re.compile(r"(?i)(?<![A-Za-z0-9])" + re.escape(t) + r"(?![A-Za-z0-9])") for t in deny_terms]

    if ns.staged:
        source, label = diff_lines(["--cached"]), "staged diff"
    elif ns.diff:
        source, label = since_base_lines(ns.diff), f"changes since {ns.diff} (incl. uncommitted and untracked)"
    elif ns.paths:
        source, label = file_lines(ns.paths), "files"
    else:
        ap.print_usage(sys.stderr)
        return 2

    scanned, findings = 0, []
    for path, n, line in source:
        scanned += 1
        for rule, masked in scan_line(line, deny):
            findings.append((path, n, rule, masked))

    for path, n, rule, masked in findings:
        print(f"{path}:{n}: {rule}: {masked}")
    print(f"privacy_scan: {label}: {scanned} lines scanned, {len(findings)} finding(s), "
          f"deny-list terms loaded: {len(deny_terms)}")
    if scanned == 0:
        print("privacy_scan: WARNING: nothing was scanned; check the base or paths", file=sys.stderr)
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
