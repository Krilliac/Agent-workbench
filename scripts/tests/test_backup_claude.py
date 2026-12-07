import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(os.environ.get("AWB_REPO_ROOT", Path(__file__).resolve().parents[2]))
BACKUP_PS1 = REPO_ROOT / "scripts" / "backup-claude.ps1"


@unittest.skipUnless(sys.platform == "win32", "Windows PowerShell backup-claude.ps1 test")
class TestBackupClaudePs1(unittest.TestCase):
    def _env_with_stub_robocopy(self, bin_dir: Path, home_dir: Path, exit_code: int, args_log: Path) -> dict:
        stub = bin_dir / "robocopy.cmd"
        stub.write_text(
            "@echo off\r\n"
            f'>> "{args_log}" echo %*\r\n'
            f"exit /b {exit_code}\r\n",
            encoding="ascii",
        )
        env = os.environ.copy()
        env["PATH"] = str(bin_dir) + os.pathsep + env.get("PATH", "")
        env["USERPROFILE"] = str(home_dir)
        return env

    def test_total_failure_exits_nonzero(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            home_dir = tmp_path / "home"
            (home_dir / ".claude").mkdir(parents=True)
            bin_dir = tmp_path / "bin"
            bin_dir.mkdir()
            args_log = tmp_path / "rc_args.txt"
            env = self._env_with_stub_robocopy(bin_dir, home_dir, exit_code=8, args_log=args_log)

            cmd = [
                "powershell.exe", "-NoProfile", "-File", str(BACKUP_PS1),
                "-SourceDir", str(home_dir / ".claude"),
                "-DestinationPaths", str(tmp_path / "dest-fail"),
            ]

            proc = subprocess.run(cmd, capture_output=True, text=True, env=env)
            self.assertNotEqual(
                proc.returncode,
                0,
                f"backup-claude.ps1 exited 0 on total failure!\nstdout:\n{proc.stdout}\nstderr:\n{proc.stderr}",
            )
            self.assertIn("FAILED", proc.stdout + proc.stderr)

    def test_robocopy_excludes_junctions_and_secrets_and_hardens_acl(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            src = tmp_path / "home" / ".claude"
            src.mkdir(parents=True)
            (src / "settings.json").write_text('{"ok": true}\n', encoding="utf-8")
            (src / ".credentials.json").write_text("synth-cred\n", encoding="utf-8")
            (src / ".env").write_text("SYNTH=1\n", encoding="utf-8")
            (src / ".env.local").write_text("SYNTH=2\n", encoding="utf-8")
            (src / "private.key").write_text("synth-key\n", encoding="utf-8")
            (src / "cert.pem").write_text("synth-pem\n", encoding="utf-8")
            (src / "service_token.txt").write_text("synth-tok\n", encoding="utf-8")
            (src / "client_secret.json").write_text("synth-sec\n", encoding="utf-8")

            outside = tmp_path / "outside"
            outside.mkdir()
            (outside / "should_not_copy.txt").write_text("outside\n", encoding="utf-8")
            junc = src / "linked_outside"
            mk = subprocess.run(f'mklink /J "{junc}" "{outside}"', shell=True, capture_output=True, text=True)
            self.assertEqual(mk.returncode, 0, mk.stdout + mk.stderr)

            dest = tmp_path / "backup_dest" / "claude"
            try:
                proc = subprocess.run(
                    [
                        "powershell.exe",
                        "-NoProfile",
                        "-File",
                        str(BACKUP_PS1),
                        "-SourceDir",
                        str(src),
                        "-DestinationPaths",
                        str(dest),
                    ],
                    capture_output=True,
                    text=True,
                )
                self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
                self.assertTrue((dest / "settings.json").is_file(), "Normal file was not mirrored")
                for secret_name in (
                    ".credentials.json",
                    ".env",
                    ".env.local",
                    "private.key",
                    "cert.pem",
                    "service_token.txt",
                    "client_secret.json",
                ):
                    self.assertFalse((dest / secret_name).exists(), f"Secret file was mirrored: {secret_name}")
                self.assertFalse(
                    (dest / "linked_outside" / "should_not_copy.txt").exists(),
                    "Directory junction target was traversed and mirrored!",
                )

                # Verify NTFS ACL hardening on dest
                acl_check = subprocess.run(
                    [
                        "powershell.exe",
                        "-NoProfile",
                        "-Command",
                        (
                            f"$acl = Get-Acl -LiteralPath '{dest}'; "
                            "$cur = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value; "
                            "$allowed = @('S-1-5-18', 'S-1-5-32-544', $cur); "
                            "$sids = @($acl.Access | ForEach-Object { $_.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value }); "
                            "$bad = @($sids | Where-Object { $allowed -notcontains $_ }); "
                            "Write-Output ('PROTECTED=' + $acl.AreAccessRulesProtected); "
                            "Write-Output ('BAD_COUNT=' + $bad.Count); "
                            "Write-Output ('HAS_SYSTEM=' + ($sids -contains 'S-1-5-18')); "
                            "Write-Output ('HAS_ADMIN=' + ($sids -contains 'S-1-5-32-544')); "
                            "Write-Output ('HAS_USER=' + ($sids -contains $cur))"
                        ),
                    ],
                    capture_output=True,
                    text=True,
                    check=True,
                )
                self.assertIn("PROTECTED=True", acl_check.stdout, acl_check.stdout)
                self.assertIn("BAD_COUNT=0", acl_check.stdout, acl_check.stdout)
                self.assertIn("HAS_SYSTEM=True", acl_check.stdout, acl_check.stdout)
                self.assertIn("HAS_ADMIN=True", acl_check.stdout, acl_check.stdout)
                self.assertIn("HAS_USER=True", acl_check.stdout, acl_check.stdout)
            finally:
                if junc.exists():
                    subprocess.run(f'rmdir "{junc}"', shell=True, capture_output=True)

    def test_acl_failure_skips_destination_and_exits_2(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            src = tmp_path / "home" / ".claude"
            src.mkdir(parents=True)
            (src / "settings.json").write_text('{"ok": true}\n', encoding="utf-8")
            bad =tmp_path / "bad_dest"
            good = tmp_path / "good_dest"
            bad.mkdir()
            try:
                # Drop inherited ACEs, then give OWNER RIGHTS (S-1-3-4) read only: the owner
                # loses its implicit WRITE_DAC, so Set-Acl fails without needing admin.
                for args in (["/inheritance:r"], ["/grant", "*S-1-3-4:(R)"]):
                    r = subprocess.run(["icacls", str(bad), *args], capture_output=True, text=True)
                    self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                proc = subprocess.run(
                    [
                        "powershell.exe", "-NoProfile", "-Command",
                        f"& '{BACKUP_PS1}' -SourceDir '{src}' -DestinationPaths '{bad}','{good}'; exit $LASTEXITCODE",
                    ],
                    capture_output=True,
                    text=True,
                )
                out = proc.stdout + proc.stderr
                self.assertEqual(proc.returncode, 2, out)
                self.assertTrue((good / "settings.json").is_file(), "Fallback destination was not mirrored\n" + out)
                self.assertIn("SKIPPED", proc.stderr, out)
                self.assertIn(str(bad), proc.stderr, out)
                self.assertIn(str(bad), proc.stdout, out)
                self.assertIn("takeown", proc.stderr, out)
            finally:
                # Restore an ACL that lets TemporaryDirectory delete the tree. The owner has
                # no WRITE_DAC here, so icacls /reset may fail; the dir is empty, so remove it.
                subprocess.run(["icacls", str(bad), "/reset", "/t"], capture_output=True)
                if bad.exists():
                    try:
                        bad.rmdir()
                    except OSError:
                        pass


if __name__ == "__main__":
    unittest.main()
