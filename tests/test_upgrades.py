"""Deterministic unit tests for sandbox hardening, LLM retries, coverage parsing, and runner decoupling."""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path
from typing import Any

import pytest

from agent.llm_client import DeepSeekClient, TokenBudgetExceededError
from agent.prompts import build_system_prompt, get_tool_schemas
from agent.runner import AgentConfig, FuzzAgentRunner
from tools.coverage_parser import (
    extract_uncovered_blocks_from_show,
    find_function_start_line,
    parse_llvm_cov_export,
    parse_llvm_cov_functions_report,
)
from tools.fuzz_env import LibarchiveFuzzEnv, Snapshot
from tools.seed_sandbox import run_seed_generator_script, validate_seed_script


def test_seed_sandbox_ast_blocks_dangerous_constructs() -> None:
    assert validate_seed_script("import struct, os\nopen('a.tar', 'wb').write(b'x')\n") is None
    assert validate_seed_script("import subprocess\n") is not None
    assert validate_seed_script("from socket import socket\n") is not None
    assert validate_seed_script("x = eval('1+1')\n") is not None
    assert validate_seed_script("exec('pass')\n") is not None
    assert validate_seed_script("__import__('os')\n") is not None
    assert validate_seed_script("import os\nos.system('id')\n") is not None
    assert validate_seed_script("from pathlib import Path\nPath('a').unlink()\n") is not None
    assert validate_seed_script("import os\ngetattr(os, 'system')('id')\n") is not None
    assert validate_seed_script("def broken(:\n") is not None


def test_seed_sandbox_does_not_leak_api_key(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEEPSEEK_API_KEY", "dummy-secret-value-for-isolation-test")
    script = (
        "import os\n"
        "leaked = os.environ.get('DEEPSEEK_API_KEY', '')\n"
        "with open(os.path.join(os.environ['OUT_DIR'], 'probe.bin'), 'wb') as f:\n"
        "    f.write(b'LEAKED' if leaked else b'CLEAN')\n"
    )
    corpus_dir = tmp_path / "corpus"
    res = run_seed_generator_script(script, corpus_dir)
    assert res["ok"] is True
    out_file = corpus_dir / "gen_probe.bin"
    assert out_file.read_bytes() == b"CLEAN"


def test_llm_client_retries_truncated_json_and_enforces_token_cap(monkeypatch: pytest.MonkeyPatch) -> None:
    responses = [
        b'{"choices": [{"message": {"content": "trunc',
        json.dumps(
            {
                "choices": [{"message": {"role": "assistant", "content": "ok"}, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 60, "completion_tokens": 40, "total_tokens": 100},
            }
        ).encode("utf-8"),
    ]
    calls = {"n": 0}

    class _FakeResp:
        def __init__(self, payload: bytes) -> None:
            self._payload = payload

        def __enter__(self) -> _FakeResp:
            return self

        def __exit__(self, *_: object) -> None:
            return None

        def read(self) -> bytes:
            return self._payload

    def fake_urlopen(_req: object, timeout: int = 120) -> _FakeResp:
        idx = calls["n"]
        calls["n"] += 1
        return _FakeResp(responses[idx])

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    monkeypatch.setattr("agent.llm_client.time.sleep", lambda _: None)

    client = DeepSeekClient(api_key="unit-test-token", max_retries=3, max_total_tokens=100)
    res = client.chat([{"role": "user", "content": "hi"}])
    assert calls["n"] == 2
    assert res["message"]["content"] == "ok"
    assert client.usage.total_tokens == 100

    with pytest.raises(TokenBudgetExceededError):
        client.chat([{"role": "user", "content": "second"}])


def test_coverage_parser_export_report_and_show() -> None:
    export_json = json.dumps(
        {
            "data": [
                {
                    "files": [
                        {
                            "filename": "/ws/libarchive/archive_read.c",
                            "summary": {
                                "lines": {"covered": 80, "count": 100, "percent": 80.0},
                                "functions": {"covered": 8, "count": 10, "percent": 80.0},
                                "branches": {"covered": 40, "count": 80, "percent": 50.0},
                            },
                        }
                    ],
                    "totals": {
                        "lines": {"covered": 80, "count": 100, "percent": 80.0},
                        "functions": {"covered": 8, "count": 10, "percent": 80.0},
                        "branches": {"covered": 40, "count": 80, "percent": 50.0},
                    },
                }
            ]
        }
    )
    parsed = parse_llvm_cov_export(export_json)
    assert parsed["total"]["lines_covered"] == 80
    assert parsed["files"]["archive_read.c"]["line_pct"] == 80.0

    report = "\n".join(
        [
            "File '/ws/archive_read_support_format_tar.c':",
            "header_pax_global 20 15 25.00% 40 30 25.00% 10 8 20.00%",
            "tar_atol256       10  2 80.00% 12  2 83.33%  4 1 75.00%",
            "TOTAL             30 17 43.33% 52 32 38.46% 14 9 35.71%",
        ]
    )
    hotspots = parse_llvm_cov_functions_report(report, top_k=5)
    assert [h["function"] for h in hotspots] == ["header_pax_global", "tar_atol256"]

    src = [
        "static int header_pax_global(struct archive_read *a);",
        "/* comment */",
        "static int header_pax_global(struct archive_read *a) {",
        "    return 0;",
        "}",
    ]
    assert find_function_start_line(src, "header_pax_global") == 3

    show_out = "\n".join(
        [
            "   10|     5|if (cond) {",
            "   11|     5|  fast_path();",
            "   12|     0|  cold_branch_a();",
            "   13|     0|  cold_branch_b();",
            "   14|     5|}",
        ]
    )
    blocks = extract_uncovered_blocks_from_show(show_out, max_lines=20, context=1)
    assert len(blocks) == 1
    assert blocks[0]["start_line"] == 11
    assert blocks[0]["end_line"] == 14
    assert blocks[0]["missed_in_block"] == 2
    assert "[0]   cold_branch_a();" in blocks[0]["snippet"]


def test_runner_config_preserves_best_lines_and_avoids_final_drift(tmp_path: Path) -> None:
    cfg = AgentConfig.from_mode("v2", enable_seed_synth=False, max_fuzz_rounds=2, max_llm_steps=4)
    schemas = {
        t["function"]["name"]
        for t in get_tool_schemas(
            cfg.mode,
            enable_hotspots=cfg.enable_hotspots,
            enable_seed_synth=cfg.enable_seed_synth,
            enable_rollback=cfg.enable_rollback,
        )
    }
    assert "get_coverage_hotspots" in schemas
    assert "rollback_to_best" in schemas
    assert "run_python_seed_generator" not in schemas

    def _cov(lines: int) -> dict[str, Any]:
        return {
            "total": {
                "lines_covered": lines,
                "lines_total": 1000,
                "line_pct": round(lines / 10.0, 2),
                "funcs_covered": 10,
                "funcs_total": 20,
                "func_pct": 50.0,
                "branches_covered": 20,
                "branches_total": 100,
                "branch_pct": 20.0,
            },
            "files": {},
        }

    class _FakeEnv:
        default_runs = 20000

        def __init__(self, root: Path) -> None:
            self.driver_path = root / "driver.c"
            self.dict_path = root / "target.dict"
            self.driver_path.write_text("int LLVMFuzzerTestOneInput() { return 0; }\n", encoding="utf-8")
            self.dict_path.write_text('"ustar"\n', encoding="utf-8")
            self.best: Snapshot | None = None
            self.build_calls = 0

        def list_corpus(self) -> list[dict[str, Any]]:
            return [{"name": "seed.tar", "bytes": 512}]

        def build_and_fuzz(self, *, round_idx: int = 0, auto_update_best: bool = True) -> dict[str, Any]:
            self.build_calls += 1
            if round_idx == 0:
                cov = _cov(100)
                self.best = Snapshot(0, 100, 10.0, 10, 20, "", "", {}, cov)
                return {
                    "stage": "fuzz",
                    "compile_ok": True,
                    "fuzz_ok": True,
                    "coverage": cov,
                    "best_lines_so_far": 100,
                    "improved_best": True,
                    "corpus_seed_count": 1,
                    "sanitizer": {"has_error": False, "kind": "none"},
                }
            if round_idx == 1:
                return {
                    "stage": "compile",
                    "compile_ok": False,
                    "fuzz_ok": False,
                    "compile_error": "syntax error",
                    "best_lines_so_far": self.best.lines_covered if self.best else 0,
                    "corpus_seed_count": 1,
                }
            cov = _cov(250)
            if auto_update_best:
                self.best = Snapshot(round_idx, 250, 25.0, 15, 40, "", "", {}, cov)
            return {
                "stage": "fuzz",
                "compile_ok": True,
                "fuzz_ok": True,
                "coverage": cov,
                "best_lines_so_far": 250,
                "improved_best": True,
                "corpus_seed_count": 1,
                "sanitizer": {"has_error": False, "kind": "none"},
            }

        def rollback_to_best(self) -> dict[str, Any]:
            return {"ok": True}

        def export_final_assets(self, out_dir: Path) -> None:
            out_dir.mkdir(parents=True, exist_ok=True)

    class _FakeClient:
        def __init__(self) -> None:
            from agent.llm_client import TokenUsage

            self.usage = TokenUsage()
            self._step = 0

        def chat(self, *_: Any, **__: Any) -> dict[str, Any]:
            self._step += 1
            tc = {
                "id": f"call_{self._step}",
                "function": {"name": "build_and_fuzz", "arguments": json.dumps({"hypothesis": f"r{self._step}"})},
            }
            return {
                "message": {"role": "assistant", "content": "", "tool_calls": [tc]},
                "finish_reason": "tool_calls",
                "usage": {"total_tokens": 10},
                "latency_sec": 0.1,
            }

    env = _FakeEnv(tmp_path)
    runner = FuzzAgentRunner(env, _FakeClient(), tmp_path / "out", config=cfg)  # type: ignore[arg-type]
    summary = runner.run()

    # Round 1 failed compilation, yet best_lines stays 100 (never drops to 0).
    assert summary["rounds"][1]["compile_ok"] is False
    assert summary["rounds"][1]["best_lines"] == 100
    # Round 2 improved to 250 and workspace is already at best, so no redundant final build_and_fuzz runs.
    assert env.build_calls == 3  # R0 + R1 + R2 only (no extra R3 drift re-run)
    assert summary["final_coverage"]["total"]["lines_covered"] == 250


def test_rollback_preserves_best_fuzz_log_for_export(tmp_path: Path) -> None:
    (tmp_path / "fuzz" / "corpus").mkdir(parents=True)
    env = LibarchiveFuzzEnv(tmp_path, llvm_bin="/custom/llvm/bin")
    env.driver_path.write_text("int LLVMFuzzerTestOneInput() { /* best */ return 0; }\n", encoding="utf-8")
    env.dict_path.write_text('"ustar"\n', encoding="utf-8")
    env.run_dir.mkdir(parents=True)
    (env.run_dir / "fuzz.log").write_text("#20000 DONE cov: 500\n", encoding="utf-8")

    cov_best = {
        "total": {
            "lines_covered": 500,
            "lines_total": 1000,
            "line_pct": 50.0,
            "funcs_covered": 20,
            "funcs_total": 40,
            "func_pct": 50.0,
            "branches_covered": 100,
            "branches_total": 200,
            "branch_pct": 50.0,
        },
        "files": {},
    }
    env._save_best_snapshot(round_idx=3, cov_summary=cov_best)

    env.driver_path.write_text("int LLVMFuzzerTestOneInput() { /* regressed */ return 0; }\n", encoding="utf-8")
    (env.run_dir / "fuzz.log").write_text("#20000 DONE cov: 120\n", encoding="utf-8")

    rb = env.rollback_to_best()
    assert rb["ok"] is True

    exported = tmp_path / "exported"
    env.export_final_assets(exported)
    assert "/* best */" in (exported / "driver.c").read_text(encoding="utf-8")
    assert (exported / "fuzz.log").read_text(encoding="utf-8") == "#20000 DONE cov: 500\n"


def test_build_system_prompt_matches_ablation_flags() -> None:
    p_no_seed = build_system_prompt(
        mode="v2",
        enable_hotspots=True,
        enable_seed_synth=False,
        enable_rollback=True,
    )
    assert "get_coverage_hotspots" in p_no_seed
    assert "rollback_to_best" in p_no_seed
    assert "run_python_seed_generator" not in p_no_seed

    p_v1 = build_system_prompt(mode="v1", enable_hotspots=False, enable_seed_synth=False, enable_rollback=False)
    assert "read_source_slice" in p_v1
    assert "get_coverage_hotspots" not in p_v1

    p_full_v2 = build_system_prompt(mode="v2", enable_hotspots=True, enable_seed_synth=True, enable_rollback=True)
    assert "run_python_seed_generator" in p_full_v2


def test_oneshot_runner_executes_without_name_error(tmp_path: Path) -> None:
    (tmp_path / "fuzz" / "corpus").mkdir(parents=True)
    env = LibarchiveFuzzEnv(tmp_path, llvm_bin="/custom/llvm/bin")
    env.driver_path.write_text("int LLVMFuzzerTestOneInput() { return 0; }\n", encoding="utf-8")
    env.dict_path.write_text('"ustar"\n', encoding="utf-8")

    b0_cov = {
        "total": {
            "lines_covered": 100,
            "lines_total": 1000,
            "line_pct": 10.0,
            "funcs_covered": 5,
            "funcs_total": 20,
            "func_pct": 25.0,
            "branches_covered": 10,
            "branches_total": 100,
            "branch_pct": 10.0,
        },
        "files": {},
    }

    def fake_build_and_fuzz(*, round_idx: int = 0, auto_update_best: bool = True) -> dict[str, Any]:
        return {
            "stage": "fuzz",
            "compile_ok": True,
            "fuzz_ok": True,
            "coverage": b0_cov,
            "sanitizer": {"has_error": False, "kind": "none"},
        }

    env.build_and_fuzz = fake_build_and_fuzz  # type: ignore[method-assign]

    class _FakeOneShotClient:
        def __init__(self) -> None:
            from agent.llm_client import TokenUsage

            self.usage = TokenUsage()

        def chat(self, *_: Any, **__: Any) -> dict[str, Any]:
            return {
                "message": {
                    "role": "assistant",
                    "content": 'Rationale.\n```c\nint LLVMFuzzerTestOneInput(const unsigned char *d, unsigned long s) { return 0; }\n```\n```dict\nk1="ustar"\n```',
                },
                "finish_reason": "stop",
                "usage": {"total_tokens": 50},
                "latency_sec": 0.1,
            }

    runner = FuzzAgentRunner(env, _FakeOneShotClient(), tmp_path / "out_oneshot", mode="oneshot")  # type: ignore[arg-type]
    summary = runner.run()
    assert summary["mode"] == "oneshot"
    assert summary["compile_ok"] is True
