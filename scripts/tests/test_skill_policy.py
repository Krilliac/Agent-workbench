import os
import re
import subprocess
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(os.environ.get("AWB_REPO_ROOT", Path(__file__).resolve().parents[2]))
CLAUDE_TRICKS = REPO_ROOT / "skills" / "claude-code-tricks" / "SKILL.md"
GIT_WORKFLOW = REPO_ROOT / "skills" / "git-workflow" / "SKILL.md"
SKILL_LINT = REPO_ROOT / "skills" / "skill-linter" / "scripts" / "skill-lint.ps1"


class TestSkillPolicyAlignment(unittest.TestCase):
    def test_claude_code_tricks_has_no_wildcard_allow_rules_or_unqualified_bypass(self):
        text = CLAUDE_TRICKS.read_text(encoding="utf-8")
        # Must not ship wildcard Bash allow-list rules in JSON examples
        self.assertNotRegex(
            text,
            r'"allow"\s*:\s*\[[^\]]*Bash\([^"\]]*\*[^"\]]*\)',
            "claude-code-tricks/SKILL.md must not prescribe wildcard Bash allow rules",
        )
        # --dangerously-skip-permissions must be explicitly marked forbidden for agents
        skip_lines = [ln for ln in text.splitlines() if "--dangerously-skip-permissions" in ln]
        self.assertTrue(skip_lines, "expected --dangerously-skip-permissions reference")
        self.assertTrue(
            any(re.search(r"(?i)(never|forbidden|do not|user-only|human-only)", ln) for ln in skip_lines),
            f"--dangerously-skip-permissions line lacks agent prohibition: {skip_lines}",
        )
        self.assertIn("procedures/permissions-safety.md", text)

    def test_git_workflow_gates_force_push_behind_user_approval_and_expected_sha(self):
        text = GIT_WORKFLOW.read_text(encoding="utf-8")
        # Must not prescribe an unqualified bare --force-with-lease origin claude/<topic> step
        self.assertNotRegex(
            text,
            r"git push --force-with-lease\s+origin\s+claude/",
            "git-workflow/SKILL.md must require explicit expected-sha lease and user approval",
        )
        self.assertIn("--force-with-lease=", text)
        self.assertRegex(text, r"(?i)(explicit\s+user\s+approval|user's\s+explicit\s+(approval|say-so))")
        self.assertIn("procedures/permissions-safety.md", text)

    @unittest.skipUnless(sys.platform == "win32", "PowerShell skill linter")
    def test_skill_lint_passes_strict_on_modified_skills(self):
        for skill in (CLAUDE_TRICKS, GIT_WORKFLOW):
            proc = subprocess.run(
                ["powershell.exe", "-NoProfile", "-File", str(SKILL_LINT), "-Path", str(skill), "-Strict"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(
                proc.returncode,
                0,
                f"skill-lint failed on {skill}:\n{proc.stdout}\n{proc.stderr}",
            )


if __name__ == "__main__":
    unittest.main()
