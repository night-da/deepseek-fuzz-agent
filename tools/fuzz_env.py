"""Sandboxed libarchive fuzzing environment with incremental build & llvm-cov tools.

Designed to run natively on Linux / WSL2 Ubuntu 24.04 with Clang/LLVM 18,
CMake, and Ninja. Reuses a prebuilt instrumented `libarchive` static library
so each Agent driver modification compiles and links in ~1 second.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from tools.coverage_parser import (
    extract_uncovered_blocks_from_show,
    find_function_start_line,
    parse_llvm_cov_export,
    parse_llvm_cov_functions_report,
)
from tools.seed_sandbox import run_seed_generator_script

UNSAFE_C_PATTERNS = [
    r"\bsystem\s*\(",
    r"\bpopen\s*\(",
    r"\bexec[lv][pe]?\s*\(",
    r"\bfork\s*\(",
    r"\bunlink\s*\(",
    r"\bremove\s*\(",
    r"\bsocket\s*\(",
    r"\bconnect\s*\(",
]

COVERAGE_TARGET_FILES = [
    "libarchive/libarchive/archive_read.c",
    "libarchive/libarchive/archive_read_support_format_tar.c",
]

READABLE_SOURCE_WHITELIST = {
    "fuzz/driver.c",
    "fuzz/target.dict",
    "libarchive/libarchive/archive.h",
    "libarchive/libarchive/archive_entry.h",
    "libarchive/libarchive/archive_read.c",
    "libarchive/libarchive/archive_read_support_format_tar.c",
    "libarchive/libarchive/archive_read_open_memory.c",
}


def resolve_llvm_bin(llvm_bin: str | None = None, clang: str = "clang-18") -> str:
    """Resolve LLVM toolchain bin directory from explicit arg, env, PATH, or default."""
    if llvm_bin:
        return llvm_bin
    env_bin = os.environ.get("LLVM_BIN_DIR", "").strip()
    if env_bin:
        return env_bin
    which_clang = shutil.which(clang)
    if which_clang:
        return str(Path(which_clang).resolve().parent)
    return "/usr/lib/llvm-18/bin"


@dataclass
class Snapshot:
    """Best known valid fuzzing state for checkpointing and auto-rollback."""

    round_idx: int
    lines_covered: int
    line_pct: float
    funcs_covered: int
    branches_covered: int
    driver_code: str
    dict_text: str
    corpus_files: dict[str, bytes] = field(default_factory=dict)
    metrics: dict[str, Any] = field(default_factory=dict)
    fuzz_log: str = ""


class LibarchiveFuzzEnv:
    """Manages an isolated libarchive workspace for a single experimental run."""

    def __init__(
        self,
        workspace_root: Path,
        *,
        clang: str = "clang-18",
        clangxx: str = "clang++-18",
        llvm_bin: str | None = None,
        jobs: int = 8,
        runs: int = 20000,
        seed: int = 17,
        max_len: int = 16384,
        fuzz_timeout: int = 90,
    ) -> None:
        self.root = workspace_root.resolve()
        self.fuzz_dir = self.root / "fuzz"
        self.driver_path = self.fuzz_dir / "driver.c"
        self.dict_path = self.fuzz_dir / "target.dict"
        self.corpus_dir = self.fuzz_dir / "corpus"
        self.work_dir = self.root / "_agent_work"
        self.build_dir = self.work_dir / "build"
        self.bin_path = self.work_dir / "bin" / "libarchive-fuzz"
        self.run_dir = self.root / "_agent_run"

        self.clang = clang
        self.clangxx = clangxx
        self.llvm_bin = resolve_llvm_bin(llvm_bin, clang)
        self.jobs = jobs
        self.default_runs = runs
        self.default_seed = seed
        self.default_max_len = max_len
        self.fuzz_timeout = fuzz_timeout

        self.best: Snapshot | None = None
        self.last_profdata: Path | None = None

        self._env = os.environ.copy()
        self._env["CC"] = clang
        self._env["CXX"] = clangxx
        self._env["PATH"] = f"{self.llvm_bin}:{self._env.get('PATH', '')}"

    @classmethod
    def clone_from_template(
        cls,
        template_root: Path,
        dest_root: Path,
        **kwargs: Any,
    ) -> LibarchiveFuzzEnv:
        """Create a fresh isolated workspace copying fuzz/ and symlinking read-only libarchive source."""
        dest_root = dest_root.resolve()
        if dest_root.exists():
            shutil.rmtree(dest_root)
        dest_root.mkdir(parents=True)

        shutil.copytree(template_root / "fuzz", dest_root / "fuzz")
        os.symlink((template_root / "libarchive").resolve(), dest_root / "libarchive")
        for sh_name in ("config_fuzzing.sh", "report_coverage.sh"):
            src = template_root / sh_name
            if src.exists():
                shutil.copy2(src, dest_root / sh_name)

        env = cls(dest_root, **kwargs)
        env.ensure_configured()
        return env

    def ensure_configured(self) -> None:
        """Configure CMake/Ninja once so subsequent driver.c edits link incrementally."""
        self.work_dir.mkdir(parents=True, exist_ok=True)
        self.bin_path.parent.mkdir(parents=True, exist_ok=True)

        if not (self.build_dir / "build.ninja").exists():
            cmd = [
                "cmake",
                "-S",
                str(self.fuzz_dir),
                "-B",
                str(self.build_dir),
                "-G",
                "Ninja",
                "-DFUZZ_PROJECT=libarchive",
                f"-DCMAKE_C_COMPILER={self.clang}",
                f"-DCMAKE_CXX_COMPILER={self.clangxx}",
                "-DCMAKE_BUILD_TYPE=RelWithDebInfo",
            ]
            res = subprocess.run(cmd, cwd=str(self.root), env=self._env, capture_output=True, text=True)
            if res.returncode != 0:
                raise RuntimeError(f"CMake configure failed:\n{res.stdout}\n{res.stderr}")

        build_res = self.build_driver()
        if not build_res["ok"]:
            raise RuntimeError(f"Initial libarchive build failed:\n{build_res['error']}")

    def list_readable_files(self) -> list[str]:
        return sorted(READABLE_SOURCE_WHITELIST)

    def read_source_slice(self, rel_path: str, start_line: int = 1, end_line: int = 120) -> dict[str, Any]:
        rel_path = rel_path.lstrip("./")
        if rel_path not in READABLE_SOURCE_WHITELIST:
            return {
                "ok": False,
                "error": f"Path '{rel_path}' not in allowed list: {sorted(READABLE_SOURCE_WHITELIST)}",
            }
        full = self.root / rel_path
        if not full.exists():
            return {"ok": False, "error": f"File not found: {rel_path}"}
        lines = full.read_text(encoding="utf-8", errors="replace").splitlines()
        total = len(lines)
        start = max(1, int(start_line))
        end = min(total, max(start, int(end_line)))
        if end - start + 1 > 180:
            end = start + 179
        numbered = "\n".join(f"{i}: {lines[i - 1]}" for i in range(start, end + 1))
        return {
            "ok": True,
            "path": rel_path,
            "start_line": start,
            "end_line": end,
            "total_lines": total,
            "content": numbered,
        }

    def list_corpus(self) -> list[dict[str, Any]]:
        if not self.corpus_dir.exists():
            return []
        return [{"name": p.name, "bytes": p.stat().st_size} for p in sorted(self.corpus_dir.iterdir()) if p.is_file()]

    def write_driver(self, code: str) -> dict[str, Any]:
        for pat in UNSAFE_C_PATTERNS:
            if re.search(pat, code):
                return {"ok": False, "error": f"Blocked unsafe C call matching {pat}"}
        if "LLVMFuzzerTestOneInput" not in code:
            return {"ok": False, "error": "Driver must define LLVMFuzzerTestOneInput."}
        self.driver_path.write_text(code, encoding="utf-8")
        return {"ok": True, "lines": len(code.splitlines()), "bytes": len(code.encode("utf-8"))}

    def update_dictionary(self, dict_content: str) -> dict[str, Any]:
        lines = [ln.strip() for ln in dict_content.splitlines() if ln.strip()]
        valid_lines = []
        for ln in lines:
            if ln.startswith("#"):
                valid_lines.append(ln)
                continue
            if '"' not in ln:
                continue
            fixed = ln.replace("\\n", "\\x0a").replace("\\r", "\\x0d").replace("\\t", "\\x09").replace("\\0", "\\x00")
            if fixed.count('"') >= 2:
                first_q = fixed.find('"')
                last_q = fixed.rfind('"')
                prefix = fixed[:first_q].strip()
                quoted = fixed[first_q : last_q + 1]
                if prefix and re.match(r"^[A-Za-z0-9_]+=$", prefix):
                    valid_lines.append(prefix + quoted)
                else:
                    valid_lines.append(quoted)
        if not valid_lines:
            return {"ok": False, "error": "Dictionary has no valid quoted entries."}
        self.dict_path.write_text("\n".join(valid_lines) + "\n", encoding="utf-8")
        return {"ok": True, "entries": len([ln for ln in valid_lines if not ln.startswith("#")])}

    def add_text_seed(self, filename: str, content: str) -> dict[str, Any]:
        safe = re.sub(r"[^A-Za-z0-9._-]", "_", filename)
        if not safe:
            return {"ok": False, "error": "Invalid seed filename"}
        data = content.encode("utf-8", errors="ignore")
        if len(data) == 0 or len(data) > 32768:
            return {"ok": False, "error": f"Seed size {len(data)}B out of bounds (1..32768B)"}
        (self.corpus_dir / safe).write_bytes(data)
        return {"ok": True, "name": safe, "bytes": len(data)}

    def run_python_seed_generator(self, script_code: str) -> dict[str, Any]:
        return run_seed_generator_script(script_code, self.corpus_dir)

    def build_driver(self) -> dict[str, Any]:
        t0 = time.monotonic()
        cmd = [
            "cmake",
            "--build",
            str(self.build_dir),
            "--target",
            "fuzz_driver",
            "--parallel",
            str(self.jobs),
        ]
        res = subprocess.run(cmd, cwd=str(self.root), env=self._env, capture_output=True, text=True)
        elapsed = round(time.monotonic() - t0, 2)
        if res.returncode != 0:
            err_text = (res.stdout + "\n" + res.stderr).strip()
            err_lines = err_text.splitlines()
            snippet = "\n".join(err_lines[-45:])
            return {"ok": False, "elapsed_sec": elapsed, "error": snippet}
        return {"ok": True, "elapsed_sec": elapsed, "error": ""}

    def build_and_fuzz(
        self,
        *,
        runs: int | None = None,
        seed: int | None = None,
        max_len: int | None = None,
        round_idx: int = 0,
        auto_update_best: bool = True,
    ) -> dict[str, Any]:
        runs = runs or self.default_runs
        seed = seed if seed is not None else self.default_seed
        max_len = max_len or self.default_max_len

        build_res = self.build_driver()
        if not build_res["ok"]:
            return {
                "stage": "compile",
                "compile_ok": False,
                "fuzz_ok": False,
                "build_sec": build_res["elapsed_sec"],
                "compile_error": build_res["error"],
                "best_lines_so_far": self.best.lines_covered if self.best else 0,
                "corpus_seed_count": len(self.list_corpus()),
            }

        if self.run_dir.exists():
            shutil.rmtree(self.run_dir)
        self.run_dir.mkdir(parents=True)
        work_corpus = self.run_dir / "corpus"
        shutil.copytree(self.corpus_dir, work_corpus)
        work_dict = self.run_dir / "target.dict"
        shutil.copy2(self.dict_path, work_dict)

        profraw = self.run_dir / "fuzz.profraw"
        profdata = self.run_dir / "fuzz.profdata"
        fuzz_log_path = self.run_dir / "fuzz.log"

        run_env = self._env.copy()
        run_env["LLVM_PROFILE_FILE"] = str(profraw)
        cmd = [
            str(self.bin_path),
            f"-runs={runs}",
            f"-seed={seed}",
            f"-max_len={max_len}",
            f"-dict={work_dict}",
            str(work_corpus),
        ]

        t0 = time.monotonic()
        timed_out = False
        try:
            proc = subprocess.run(
                cmd,
                cwd=str(self.run_dir),
                env=run_env,
                capture_output=True,
                text=True,
                errors="replace",
                timeout=self.fuzz_timeout,
            )
            exit_code = proc.returncode
            log_text = (proc.stdout or "") + "\n" + (proc.stderr or "")
        except subprocess.TimeoutExpired as exc:
            timed_out = True
            exit_code = 124
            out_s = exc.stdout.decode("utf-8", "replace") if isinstance(exc.stdout, bytes) else (exc.stdout or "")
            err_s = exc.stderr.decode("utf-8", "replace") if isinstance(exc.stderr, bytes) else (exc.stderr or "")
            log_text = out_s + "\n" + err_s

        fuzz_sec = round(time.monotonic() - t0, 2)
        fuzz_log_path.write_text(log_text, encoding="utf-8")

        sanitizer = self._parse_sanitizer(log_text, exit_code, timed_out)
        fuzz_stats = self._parse_fuzz_stats(log_text)

        cov_summary: dict[str, Any] = {}
        if profraw.exists() and profraw.stat().st_size > 0:
            cov_summary = self._collect_coverage(profraw, profdata)
            self.last_profdata = profdata

        fuzz_ok = (exit_code == 0) and (not timed_out) and (not sanitizer["has_error"])
        prev_best_lines = self.best.lines_covered if self.best else 0
        curr_lines = cov_summary.get("total", {}).get("lines_covered", 0)
        delta_lines = curr_lines - prev_best_lines

        improved = False
        if auto_update_best and fuzz_ok and curr_lines > prev_best_lines:
            self._save_best_snapshot(round_idx, cov_summary)
            improved = True

        return {
            "stage": "fuzz",
            "compile_ok": True,
            "fuzz_ok": fuzz_ok,
            "exit_code": exit_code,
            "timed_out": timed_out,
            "build_sec": build_res["elapsed_sec"],
            "fuzz_sec": fuzz_sec,
            "sanitizer": sanitizer,
            "fuzz_stats": fuzz_stats,
            "coverage": cov_summary,
            "delta_vs_best_lines": delta_lines,
            "best_lines_so_far": self.best.lines_covered if self.best else curr_lines,
            "improved_best": improved,
            "corpus_seed_count": len(self.list_corpus()),
        }

    def _parse_sanitizer(self, log_text: str, exit_code: int, timed_out: bool) -> dict[str, Any]:
        if timed_out:
            return {
                "has_error": True,
                "kind": "timeout",
                "origin": "driver_or_target",
                "summary": f"Fuzzing timed out after {self.fuzz_timeout}s (likely infinite loop in driver).",
            }
        has_asan = "ERROR: AddressSanitizer" in log_text
        has_lsan = "ERROR: LeakSanitizer" in log_text
        has_crash = (exit_code != 0) or has_asan or has_lsan or ("SUMMARY: libFuzzer" in log_text)
        if not has_crash:
            return {"has_error": False, "kind": "none", "origin": "none", "summary": ""}

        kind = "lsan_leak" if has_lsan else ("asan_error" if has_asan else "fuzzer_error")
        lines = log_text.splitlines()
        excerpt: list[str] = []
        for idx, ln in enumerate(lines):
            if any(
                tok in ln for tok in ("ERROR: AddressSanitizer", "ERROR: LeakSanitizer", "SUMMARY:", "ERROR: libFuzzer")
            ):
                excerpt.extend(lines[idx : min(len(lines), idx + 14)])
                break
        if not excerpt:
            excerpt = lines[-20:]
        summary = "\n".join(excerpt)[:1600]
        origin = (
            "driver"
            if ("driver.c" in summary and "archive_read" not in summary)
            else ("driver_ownership_leak" if has_lsan else "target_or_driver")
        )
        return {"has_error": True, "kind": kind, "origin": origin, "summary": summary}

    def _parse_fuzz_stats(self, log_text: str) -> dict[str, Any]:
        stats: dict[str, Any] = {}
        m_done = re.findall(r"#(\d+)\s+DONE\s+cov:\s*(\d+)\s+ft:\s*(\d+)\s+corp:\s*(\S+).*?exec/s:\s*(\d+)", log_text)
        if m_done:
            runs, cov, ft, corp, eps = m_done[-1]
            stats.update({"runs": int(runs), "cov": int(cov), "ft": int(ft), "corp": corp, "exec_per_sec": int(eps)})
        return stats

    def _collect_coverage(self, profraw: Path, profdata: Path) -> dict[str, Any]:
        subprocess.run(
            ["llvm-profdata", "merge", "-sparse", str(profraw), "-o", str(profdata)],
            cwd=str(self.root),
            env=self._env,
            check=True,
            capture_output=True,
        )
        target_paths = [str(self.root / rel) for rel in COVERAGE_TARGET_FILES]
        exp = subprocess.run(
            [
                "llvm-cov",
                "export",
                str(self.bin_path),
                f"-instr-profile={profdata}",
                f"-compilation-dir={self.root}",
                "-summary-only",
                *target_paths,
            ],
            cwd=str(self.root),
            env=self._env,
            check=True,
            capture_output=True,
            text=True,
        )
        return parse_llvm_cov_export(exp.stdout)

    def get_coverage_hotspots(self, top_k: int = 12, include_code_preview: int = 2) -> dict[str, Any]:
        """Parse per-function llvm-cov report and return top missed functions + uncovered line slices."""
        if not self.last_profdata or not self.last_profdata.exists():
            return {"ok": False, "error": "No coverage profile available yet. Run build_and_fuzz first."}

        target_paths = [str(self.root / rel) for rel in COVERAGE_TARGET_FILES]
        rep = subprocess.run(
            [
                "llvm-cov",
                "report",
                str(self.bin_path),
                f"-instr-profile={self.last_profdata}",
                f"-compilation-dir={self.root}",
                "-show-functions",
                *target_paths,
            ],
            cwd=str(self.root),
            env=self._env,
            capture_output=True,
            text=True,
        )
        if rep.returncode != 0:
            return {"ok": False, "error": rep.stderr.strip()}

        top_list = parse_llvm_cov_functions_report(rep.stdout, top_k=top_k)

        previews: list[dict[str, Any]] = []
        target_by_name = {Path(rel).name: rel for rel in COVERAGE_TARGET_FILES}
        for item in top_list[: max(0, min(3, int(include_code_preview)))]:
            rel = target_by_name.get(item["file"])
            if not rel:
                continue
            show_blocks = self._extract_uncovered_show_blocks(rel, item["function"])
            if show_blocks:
                previews.append(
                    {
                        "file": rel,
                        "function": item["function"],
                        "source": "llvm-cov show",
                        "start_line": show_blocks[0]["start_line"],
                        "end_line": show_blocks[-1]["end_line"],
                        "snippet": "\n...\n".join(b["snippet"] for b in show_blocks),
                    }
                )
                continue

            src_lines = (self.root / rel).read_text(encoding="utf-8", errors="replace").splitlines()
            start_ln = find_function_start_line(src_lines, item["function"])
            if start_ln:
                end_ln = min(len(src_lines), start_ln + 34)
                previews.append(
                    {
                        "file": rel,
                        "function": item["function"],
                        "source": "source_fallback",
                        "start_line": start_ln,
                        "end_line": end_ln,
                        "snippet": "\n".join(f"{i}: {src_lines[i - 1]}" for i in range(start_ln, end_ln + 1)),
                    }
                )

        return {
            "ok": True,
            "top_uncovered_functions": top_list,
            "code_previews": previews,
        }

    def _extract_uncovered_show_blocks(self, rel_path: str, func_name: str) -> list[dict[str, Any]]:
        """Query `llvm-cov show` for a function and extract actual `0|` uncovered line slices."""
        if not self.last_profdata or not self.last_profdata.exists():
            return []
        show = subprocess.run(
            [
                "llvm-cov",
                "show",
                str(self.bin_path),
                f"-instr-profile={self.last_profdata}",
                f"-compilation-dir={self.root}",
                f"-name={func_name}",
                "-use-color=false",
                str(self.root / rel_path),
            ],
            cwd=str(self.root),
            env=self._env,
            capture_output=True,
            text=True,
        )
        if show.returncode != 0 or not show.stdout:
            return []
        return extract_uncovered_blocks_from_show(show.stdout, max_lines=35, context=2)

    def _save_best_snapshot(self, round_idx: int, cov_summary: dict[str, Any]) -> None:
        tot = cov_summary["total"]
        corpus_bytes = {p.name: p.read_bytes() for p in sorted(self.corpus_dir.iterdir()) if p.is_file()}
        fuzz_log_path = self.run_dir / "fuzz.log"
        fuzz_log = fuzz_log_path.read_text(encoding="utf-8", errors="replace") if fuzz_log_path.exists() else ""
        self.best = Snapshot(
            round_idx=round_idx,
            lines_covered=tot["lines_covered"],
            line_pct=tot["line_pct"],
            funcs_covered=tot["funcs_covered"],
            branches_covered=tot["branches_covered"],
            driver_code=self.driver_path.read_text(encoding="utf-8"),
            dict_text=self.dict_path.read_text(encoding="utf-8"),
            corpus_files=corpus_bytes,
            metrics=cov_summary,
            fuzz_log=fuzz_log,
        )

    def rollback_to_best(self) -> dict[str, Any]:
        if not self.best:
            return {"ok": False, "error": "No best snapshot saved yet."}
        self.driver_path.write_text(self.best.driver_code, encoding="utf-8")
        self.dict_path.write_text(self.best.dict_text, encoding="utf-8")
        if self.corpus_dir.exists():
            shutil.rmtree(self.corpus_dir)
        self.corpus_dir.mkdir(parents=True)
        for name, raw in self.best.corpus_files.items():
            (self.corpus_dir / name).write_bytes(raw)
        if self.best.fuzz_log:
            self.run_dir.mkdir(parents=True, exist_ok=True)
            (self.run_dir / "fuzz.log").write_text(self.best.fuzz_log, encoding="utf-8")
        return {
            "ok": True,
            "restored_round": self.best.round_idx,
            "best_lines_covered": self.best.lines_covered,
            "best_line_pct": self.best.line_pct,
        }

    def export_final_assets(self, out_dir: Path) -> None:
        """Persist final (or best) driver.c, target.dict, corpus/, and coverage report."""
        out_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(self.driver_path, out_dir / "driver.c")
        shutil.copy2(self.dict_path, out_dir / "target.dict")
        dst_corp = out_dir / "corpus"
        if dst_corp.exists():
            shutil.rmtree(dst_corp)
        shutil.copytree(self.corpus_dir, dst_corp)
        if (self.run_dir / "fuzz.log").exists():
            shutil.copy2(self.run_dir / "fuzz.log", out_dir / "fuzz.log")
