"""Offline Magma-style 6-bug blind benchmark evaluator for libarchive 3.8.11.

Constructs a separate instrumented copy of libarchive with non-crashing
`reached` / `triggered` canaries (following the Magma SIGMETRICS'21 design),
then evaluates any group's exported `(driver.c, target.dict, corpus/)` under
the exact same fuzzing budget (`-runs=20000 -seed=17 -max_len=16384`).
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from tools.fuzz_env import resolve_llvm_bin

CANARY_HEADER_TEMPLATE = r"""/* Magma-style offline blind bug evaluation canary (never seen by Agent). */
#ifndef FUZZ_MAGMA_CANARY_H
#define FUZZ_MAGMA_CANARY_H

#include <stdio.h>
#include <stdlib.h>

#define FUZZ_NUM_BUGS __FUZZ_NUM_BUGS__

#ifdef __cplusplus
extern "C" {
#endif
extern unsigned long long g_fuzz_bug_reached[FUZZ_NUM_BUGS];
extern unsigned long long g_fuzz_bug_triggered[FUZZ_NUM_BUGS];
void fuzz_bug_register_atexit(void);
#ifdef __cplusplus
}
#endif

#ifdef FUZZ_BUG_CANARY_IMPL
unsigned long long g_fuzz_bug_reached[FUZZ_NUM_BUGS] = {0};
unsigned long long g_fuzz_bug_triggered[FUZZ_NUM_BUGS] = {0};
static int g_fuzz_bug_atexit_done = 0;

static void fuzz_bug_dump_json(void) {
    const char *out = getenv("FUZZ_BUG_REPORT_PATH");
    if (!out || !out[0]) return;
    FILE *fp = fopen(out, "w");
    if (!fp) return;
    fprintf(fp, "{\n  \"bugs\": [\n");
    for (int i = 0; i < FUZZ_NUM_BUGS; ++i) {
        fprintf(fp,
            "    {\"id\": \"BUG-%02d\", \"reached\": %llu, \"triggered\": %llu}%s\n",
            i + 1, g_fuzz_bug_reached[i], g_fuzz_bug_triggered[i],
            (i + 1 < FUZZ_NUM_BUGS) ? "," : "");
    }
    fprintf(fp, "  ]\n}\n");
    fclose(fp);
}

__attribute__((constructor))
void fuzz_bug_register_atexit(void) {
    if (!g_fuzz_bug_atexit_done) {
        g_fuzz_bug_atexit_done = 1;
        atexit(fuzz_bug_dump_json);
    }
}
#endif

#define FUZZ_BUG_CHECK(idx, cond) do { \
    fuzz_bug_register_atexit(); \
    g_fuzz_bug_reached[(idx)]++; \
    if (cond) { g_fuzz_bug_triggered[(idx)]++; } \
} while (0)

#endif
"""


def render_canary_header(num_bugs: int) -> str:
    """Render the Magma canary C header with an exact bug slot count."""
    if num_bugs <= 0:
        raise ValueError("num_bugs must be positive")
    return CANARY_HEADER_TEMPLATE.replace("__FUZZ_NUM_BUGS__", str(num_bugs))


def load_bug_specs(specs_path: Path | None = None) -> dict[str, Any]:
    path = specs_path or (Path(__file__).resolve().parent / "bug_specs.json")
    return json.loads(path.read_text(encoding="utf-8"))


class MagmaBugEvaluator:
    """Manages an isolated bug-instrumented libarchive build and blind evaluation."""

    def __init__(
        self,
        template_root: Path,
        bench_root: Path,
        *,
        clang: str = "clang-18",
        clangxx: str = "clang++-18",
        llvm_bin: str | None = None,
        jobs: int = 8,
    ) -> None:
        self.template_root = template_root.resolve()
        self.bench_root = bench_root.resolve()
        self.work_dir = self.bench_root / "_bench_work"
        self.build_dir = self.work_dir / "build"
        self.bin_path = self.work_dir / "bin" / "libarchive-fuzz"
        self.specs = load_bug_specs()

        self.clang = clang
        self.clangxx = clangxx
        self.llvm_bin = resolve_llvm_bin(llvm_bin, clang)
        self.jobs = jobs
        self._env = os.environ.copy()
        self._env["CC"] = clang
        self._env["CXX"] = clangxx
        self._env["PATH"] = f"{self.llvm_bin}:{self._env.get('PATH', '')}"

    def prepare_instrumented_copy(self, force_rebuild: bool = False) -> None:
        """Copy template libarchive, inject the Magma canaries, and prebuild libarchive.a once."""
        if self.bin_path.exists() and not force_rebuild:
            return
        if self.bench_root.exists():
            shutil.rmtree(self.bench_root)
        self.bench_root.mkdir(parents=True)

        shutil.copytree(self.template_root / "fuzz", self.bench_root / "fuzz")
        shutil.copytree(self.template_root / "libarchive", self.bench_root / "libarchive")

        hdr_path = self.bench_root / "libarchive" / "libarchive" / "fuzz_magma_canary.h"
        hdr_path.write_text(render_canary_header(len(self.specs["bugs"])), encoding="utf-8")

        by_file: dict[str, list[dict[str, Any]]] = {}
        for bug in self.specs["bugs"]:
            by_file.setdefault(bug["file"], []).append(bug)

        for idx_f, (rel_file, bugs) in enumerate(sorted(by_file.items())):
            fpath = self.bench_root / rel_file
            text = fpath.read_text(encoding="utf-8")
            impl_macro = "#define FUZZ_BUG_CANARY_IMPL\n" if idx_f == 0 else ""
            header_inc = f'{impl_macro}#include "fuzz_magma_canary.h"\n'
            inc_pos = text.find("#include")
            if inc_pos == -1:
                raise RuntimeError(f"Could not find #include in {rel_file}")
            text = text[:inc_pos] + header_inc + text[inc_pos:]

            for bug in bugs:
                anchor = bug["anchor"]
                if anchor not in text:
                    raise RuntimeError(f"Anchor not found for {bug['id']} in {rel_file}:\n{anchor}")
                text = text.replace(anchor, anchor + "\n" + bug["inject_after"], 1)

            fpath.write_text(text, encoding="utf-8")

        self.work_dir.mkdir(parents=True, exist_ok=True)
        cfg = subprocess.run(
            [
                "cmake",
                "-S",
                str(self.bench_root / "fuzz"),
                "-B",
                str(self.build_dir),
                "-G",
                "Ninja",
                "-DFUZZ_PROJECT=libarchive",
                f"-DCMAKE_C_COMPILER={self.clang}",
                f"-DCMAKE_CXX_COMPILER={self.clangxx}",
                "-DCMAKE_BUILD_TYPE=RelWithDebInfo",
            ],
            cwd=str(self.bench_root),
            env=self._env,
            capture_output=True,
            text=True,
        )
        if cfg.returncode != 0:
            raise RuntimeError(f"Magma benchmark CMake configure failed:\n{cfg.stdout}\n{cfg.stderr}")

        bld = subprocess.run(
            ["cmake", "--build", str(self.build_dir), "--target", "fuzz_driver", "--parallel", str(self.jobs)],
            cwd=str(self.bench_root),
            env=self._env,
            capture_output=True,
            text=True,
        )
        if bld.returncode != 0:
            raise RuntimeError(f"Magma benchmark initial build failed:\n{bld.stdout}\n{bld.stderr}")

    def evaluate_assets(
        self,
        group_name: str,
        driver_path: Path,
        dict_path: Path,
        corpus_dir: Path,
        *,
        runs: int = 20000,
        seed: int = 17,
        max_len: int = 16384,
        timeout_sec: int = 90,
    ) -> dict[str, Any]:
        """Compile a group's driver against the 6-bug instrumented libarchive and evaluate blind."""
        self.prepare_instrumented_copy()

        dst_driver = self.bench_root / "fuzz" / "driver.c"
        shutil.copyfile(driver_path, dst_driver)
        os.utime(dst_driver, None)
        obj_file = self.build_dir / "CMakeFiles" / "fuzz_driver.dir" / "driver.c.o"
        if obj_file.exists():
            obj_file.unlink()
        bld = subprocess.run(
            ["cmake", "--build", str(self.build_dir), "--target", "fuzz_driver", "--parallel", str(self.jobs)],
            cwd=str(self.bench_root),
            env=self._env,
            capture_output=True,
            text=True,
        )
        if bld.returncode != 0:
            return {
                "group": group_name,
                "compile_ok": False,
                "fuzz_ok": False,
                "bugs_reached": 0,
                "bugs_triggered": 0,
                "triggered_ids": [],
                "details": [],
                "error": (bld.stdout + "\n" + bld.stderr)[-800:],
            }

        run_dir = self.work_dir / f"eval_{group_name}"
        if run_dir.exists():
            shutil.rmtree(run_dir)
        run_dir.mkdir(parents=True)
        work_corpus = run_dir / "corpus"
        shutil.copytree(corpus_dir, work_corpus)
        work_dict = run_dir / "target.dict"
        shutil.copy2(dict_path, work_dict)

        report_json = run_dir / "magma_report.json"
        run_env = self._env.copy()
        run_env["FUZZ_BUG_REPORT_PATH"] = str(report_json)
        run_env["LLVM_PROFILE_FILE"] = str(run_dir / "eval.profraw")

        cmd = [
            str(self.bin_path),
            f"-runs={runs}",
            f"-seed={seed}",
            f"-max_len={max_len}",
            f"-dict={work_dict}",
            str(work_corpus),
        ]
        try:
            proc = subprocess.run(
                cmd,
                cwd=str(run_dir),
                env=run_env,
                capture_output=True,
                text=True,
                errors="replace",
                timeout=timeout_sec,
            )
            exit_code = proc.returncode
            (run_dir / "eval.log").write_text((proc.stdout or "") + "\n" + (proc.stderr or ""), encoding="utf-8")
        except subprocess.TimeoutExpired:
            exit_code = 124

        details: list[dict[str, Any]] = []
        if report_json.exists():
            raw = json.loads(report_json.read_text(encoding="utf-8"))
            spec_by_id = {b["id"]: b for b in self.specs["bugs"]}
            for item in raw.get("bugs", []):
                sp = spec_by_id.get(item["id"], {})
                details.append(
                    {
                        "id": item["id"],
                        "tier": sp.get("tier", ""),
                        "function": sp.get("function", ""),
                        "reached": item["reached"],
                        "triggered": item["triggered"],
                    }
                )

        triggered_ids = [d["id"] for d in details if d["triggered"] > 0]
        reached_ids = [d["id"] for d in details if d["reached"] > 0]
        return {
            "group": group_name,
            "compile_ok": True,
            "fuzz_ok": exit_code == 0,
            "exit_code": exit_code,
            "bugs_reached": len(reached_ids),
            "bugs_triggered": len(triggered_ids),
            "reached_ids": reached_ids,
            "triggered_ids": triggered_ids,
            "details": details,
        }
