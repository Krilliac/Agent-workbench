import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(os.environ.get("AWB_REPO_ROOT", Path(__file__).resolve().parents[2]))
SCRIPTS_DIR = REPO_ROOT / "scripts"
BUILD_PS1 = SCRIPTS_DIR / "build.ps1"
DISTILL_PY = SCRIPTS_DIR / "distill_log.py"


class TestBuildAndDistill(unittest.TestCase):
    def test_distill_log_decodes_utf16_le_and_be_and_utf8_bom(self):
        sample = (
            "src\\main.cpp(42): fatal error C1083: Cannot open include file: 'missing.h'\r\n"
            "foo.obj : error LNK2019: unresolved external symbol _bar\r\n"
            "src\\util.cpp(10): warning C4100: 'x': unreferenced formal parameter\r\n"
            "src/clang.cpp:7:3: error: use of undeclared identifier 'baz'\r\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            cases = [
                ("utf16le.log", sample.encode("utf-16")),
                ("utf16be.log", b"\xfe\xff" + sample.encode("utf-16-be")),
                ("utf8bom.log", sample.encode("utf-8-sig")),
                ("utf8.log", sample.encode("utf-8")),
            ]
            for name, raw_bytes in cases:
                log_file = tmp_path / name
                log_file.write_bytes(raw_bytes)
                proc = subprocess.run(
                    [sys.executable, str(DISTILL_PY), "--msvc", str(log_file)],
                    capture_output=True,
                    text=True,
                    check=True,
                )
                out = proc.stdout
                self.assertIn("# build log: 3 error(s), 1 warning(s), 4 unique", out, f"failed for {name}: {out}")
                self.assertIn("C1083", out, f"missing C1083 for {name}: {out}")
                self.assertIn("LNK2019", out, f"missing LNK2019 for {name}: {out}")
                self.assertIn("C4100", out, f"missing C4100 for {name}: {out}")
                self.assertIn("undeclared identifier", out, f"missing clang error for {name}: {out}")

    @unittest.skipUnless(sys.platform == "win32", "Windows PowerShell 5.1 build.ps1 test")
    def test_build_ps1_writes_utf8_and_distills_errors_in_ps51(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            fake_vcvars = tmp_path / "fake-vcvars.bat"
            fake_vcvars.write_text("@echo off\r\n", encoding="ascii")
            cmd_str = (
                "echo src\\main.cpp(42): fatal error C1083: Cannot open include file & "
                "echo foo.obj : error LNK2019: unresolved external 1>&2 & "
                "exit /b 2"
            )
            proc = subprocess.run(
                [
                    "powershell.exe",
                    "-NoProfile",
                    "-File",
                    str(BUILD_PS1),
                    "-SkipPreflight",
                    "-Vcvars",
                    str(fake_vcvars),
                    "-RawLog",
                    cmd_str,
                ],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 2, f"unexpected rc: {proc.returncode}\nstdout:\n{proc.stdout}\nstderr:\n{proc.stderr}")
            self.assertIn("# build log: 2 error(s), 0 warning(s), 2 unique", proc.stdout, proc.stdout)
            self.assertIn("C1083", proc.stdout, proc.stdout)
            self.assertIn("LNK2019", proc.stdout, proc.stdout)
            self.assertNotIn("build likely clean", proc.stdout, proc.stdout)
            m = re.search(r"raw log:\s*(.+)", proc.stdout)
            self.assertIsNotNone(m, f"raw log path missing in stdout:\n{proc.stdout}")
            log_path = Path(m.group(1).strip())
            try:
                raw = log_path.read_bytes()
                self.assertFalse(raw.startswith((b"\xff\xfe", b"\xfe\xff")), f"build.ps1 wrote UTF-16 BOM: {raw[:8]!r}")
                decoded = raw.decode("utf-8")
                self.assertIn("C1083", decoded)
                self.assertIn("LNK2019", decoded)
                self.assertNotIn("CategoryInfo", decoded)
            finally:
                if log_path.exists():
                    log_path.unlink()


if __name__ == "__main__":
    unittest.main()
