import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(os.environ.get("AWB_REPO_ROOT", Path(__file__).resolve().parents[2]))
BAT_PATH = REPO_ROOT / "scripts" / "claude-remote.bat"


@unittest.skipUnless(sys.platform == "win32", "Windows batch script test")
class TestClaudeRemoteBat(unittest.TestCase):
    def _make_stub_claude(self, bin_dir: Path, capture_file: Path) -> dict:
        stub = bin_dir / "claude.cmd"
        stub.write_text(
            "@echo off\r\n"
            "setlocal DisableDelayedExpansion\r\n"
            f'set "CAPTURE={capture_file}"\r\n'
            'set "D=%CD%"\r\n'
            'set "A1=%~1"\r\n'
            'set "A2=%~2"\r\n'
            "setlocal EnableDelayedExpansion\r\n"
            '>> "!CAPTURE!" echo CWD=!D!\r\n'
            '>> "!CAPTURE!" echo ARG1=!A1!\r\n'
            '>> "!CAPTURE!" echo ARG2=!A2!\r\n'
            "exit /b 0\r\n",
            encoding="ascii",
        )
        env = os.environ.copy()
        env["PATH"] = str(bin_dir) + os.pathsep + env.get("PATH", "")
        return env

    def _run_bat(self, args: list[str], env=None, cwd=None):
        quoted_parts = [f'"{BAT_PATH}"'] + [f'"{a}"' for a in args]
        # Pass raw command line directly to CreateProcess with cmd.exe /d /s /c so
        # /s unconditionally strips only the outer quote pair and preserves inner quotes.
        cmdline = 'cmd.exe /d /s /c "' + " ".join(quoted_parts) + '"'
        return subprocess.run(
            cmdline,
            shell=False,
            capture_output=True,
            text=True,
            env=env,
            cwd=cwd,
        )

    def test_missing_path_with_ampersand_does_not_inject_command(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            marker = tmp_path / "pwned_missing.txt"
            malicious_arg = f"{tmp_path}\\no-such&type nul>{marker}&echo INJECTED_LINE"
            proc = self._run_bat([malicious_arg])
            self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
            self.assertFalse(marker.exists(), "Command injection executed on missing-path error branch!")
            lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
            self.assertEqual(len(lines), 1, f"Unexpected extra output lines (injection): {lines!r}")
            self.assertIn("Path not found:", lines[0])

    def test_existing_dir_with_ampersand_bang_and_parens_arg_and_cwd(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            bin_dir = tmp_path / "bin"
            bin_dir.mkdir()
            tricky_name = "R&D!app(1)"
            repo_dir = tmp_path / tricky_name
            repo_dir.mkdir()

            # 1) Passed as explicit quoted argument
            capture1 = tmp_path / "capture1.txt"
            env1 = self._make_stub_claude(bin_dir, capture1)
            proc1 = self._run_bat([str(repo_dir)], env=env1)
            self.assertEqual(proc1.returncode, 0, proc1.stdout + proc1.stderr)
            self.assertTrue(capture1.exists(), f"stub claude was not invoked:\n{proc1.stdout}\n{proc1.stderr}")
            cap1 = capture1.read_text(encoding="utf-8")
            self.assertIn(f"CWD={repo_dir}", cap1)
            self.assertIn("ARG1=--remote-control", cap1)
            self.assertIn(f"ARG2={tricky_name}", cap1)
            self.assertIn(f"[claude-remote] Label: {tricky_name}", proc1.stdout)

            # 2) Implicit %CD% with no arguments
            capture2 = tmp_path / "capture2.txt"
            env2 = self._make_stub_claude(bin_dir, capture2)
            proc2 = self._run_bat([], env=env2, cwd=str(repo_dir))
            self.assertEqual(proc2.returncode, 0, proc2.stdout + proc2.stderr)
            self.assertTrue(capture2.exists(), f"stub claude was not invoked from cwd:\n{proc2.stdout}\n{proc2.stderr}")
            cap2 = capture2.read_text(encoding="utf-8")
            self.assertIn(f"CWD={repo_dir}", cap2)
            self.assertIn(f"ARG2={tricky_name}", cap2)

    def test_label_with_ampersand_and_bang_does_not_inject(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            bin_dir = tmp_path / "bin"
            bin_dir.mkdir()
            capture = tmp_path / "capture.txt"
            env = self._make_stub_claude(bin_dir, capture)

            repo_dir = tmp_path / "plain_repo"
            repo_dir.mkdir()
            marker = tmp_path / "pwned_label.txt"
            malicious_label = f"lbl!1&type nul>{marker}"

            proc = self._run_bat([str(repo_dir), malicious_label], env=env)
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            self.assertFalse(marker.exists(), "Command injection executed via session label!")
            self.assertIn(f"[claude-remote] Label: {malicious_label}", proc.stdout)
            cap_text = capture.read_text(encoding="utf-8")
            self.assertIn(f"ARG2={malicious_label}", cap_text)


if __name__ == "__main__":
    unittest.main()
