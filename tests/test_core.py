"""Deterministic CPU-only unit tests for DeepSeek FuzzAgent core modules."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from agent.llm_client import DeepSeekClient, TokenUsage, load_dotenv
from agent.prompts import get_tool_schemas
from agent.runner import EXPERIMENT_GROUPS, LLM_MODES
from benchmarks.bug_injector import load_bug_specs, render_canary_header
from scripts.export_demo_data import categorize_seed, sanitize_paths
from tools.fuzz_env import LibarchiveFuzzEnv, resolve_llvm_bin
from tools.seed_sandbox import run_seed_generator_script


def test_load_dotenv_and_token_usage(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text('# comment\nTEST_KEY_A="alpha"\nTEST_KEY_B=beta\n', encoding="utf-8")
    monkeypatch.delenv("TEST_KEY_A", raising=False)
    monkeypatch.setenv("TEST_KEY_B", "preset")

    load_dotenv(env_file)
    assert os.environ["TEST_KEY_A"] == "alpha"
    assert os.environ["TEST_KEY_B"] == "preset"

    usage = TokenUsage()
    usage.add(
        {"prompt_tokens": 100, "completion_tokens": 25, "prompt_cache_hit_tokens": 80, "total_tokens": 125},
        1.234,
    )
    assert usage.to_dict() == {
        "api_calls": 1,
        "prompt_tokens": 100,
        "completion_tokens": 25,
        "cache_hit_tokens": 80,
        "total_tokens": 125,
        "total_latency_sec": 1.23,
    }


def test_deepseek_client_fails_fast_without_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    with pytest.raises(ValueError, match="DEEPSEEK_API_KEY"):
        DeepSeekClient(api_key="")
    with pytest.raises(ValueError, match="DEEPSEEK_API_KEY"):
        DeepSeekClient(api_key="your_deepseek_api_key_here")


def test_seed_sandbox_blocks_forbidden_and_generates_valid_files(tmp_path: Path) -> None:
    corpus_dir = tmp_path / "corpus"
    blocked = run_seed_generator_script("import subprocess\nprint('x')\n", corpus_dir)
    assert not blocked["ok"]
    assert "Blocked disallowed import" in blocked["error"]

    script = (
        "import os\n"
        "from pathlib import Path\n"
        "out = Path(os.environ['OUT_DIR'])\n"
        "(out / 'sample_01.tar').write_bytes(b'ustar' + b'\\x00' * 16)\n"
        "(out / 'empty.tar').write_bytes(b'')\n"
    )
    res = run_seed_generator_script(script, corpus_dir, max_files=4, max_file_bytes=1024)
    assert res["ok"]
    assert len(res["added_files"]) == 1
    assert res["added_files"][0]["name"] == "gen_sample_01.tar"
    assert (corpus_dir / "gen_sample_01.tar").exists()
    assert len(res["skipped"]) == 1


def test_fuzz_env_read_write_and_dictionary_normalization(tmp_path: Path) -> None:
    (tmp_path / "fuzz" / "corpus").mkdir(parents=True)
    driver = tmp_path / "fuzz" / "driver.c"
    driver.write_text("\n".join(f"line {i}" for i in range(1, 250)), encoding="utf-8")

    env = LibarchiveFuzzEnv(tmp_path, llvm_bin="/custom/llvm/bin")
    assert env.llvm_bin == "/custom/llvm/bin"

    denied = env.read_source_slice("etc/passwd", 1, 10)
    assert not denied["ok"]

    sliced = env.read_source_slice("fuzz/driver.c", 1, 240)
    assert sliced["ok"]
    assert sliced["end_line"] == 180

    unsafe = env.write_driver('int LLVMFuzzerTestOneInput() { system("id"); return 0; }')
    assert not unsafe["ok"]

    missing_entry = env.write_driver("int main(void) { return 0; }")
    assert not missing_entry["ok"]

    ok_drv = env.write_driver("int LLVMFuzzerTestOneInput(const unsigned char *d, unsigned long s) { return 0; }\n")
    assert ok_drv["ok"]

    dict_res = env.update_dictionary('# header\nk1="abc\\n\\t\\0" # trailing\ninvalid_line\n')
    assert dict_res["ok"]
    assert dict_res["entries"] == 1
    assert env.dict_path.read_text(encoding="utf-8") == '# header\nk1="abc\\x0a\\x09\\x00"\n'


def test_resolve_llvm_bin_prefers_explicit_and_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLVM_BIN_DIR", "/env/llvm/bin")
    assert resolve_llvm_bin("/explicit/bin") == "/explicit/bin"
    assert resolve_llvm_bin(None) == "/env/llvm/bin"


def test_bug_specs_and_dynamic_canary_header() -> None:
    specs = load_bug_specs()
    bug_count = len(specs["bugs"])
    assert bug_count == 6
    header = render_canary_header(bug_count)
    assert f"#define FUZZ_NUM_BUGS {bug_count}" in header
    with pytest.raises(ValueError, match="positive"):
        render_canary_header(0)


def test_export_demo_helpers_and_path_sanitization() -> None:
    assert categorize_seed("single.tar") == "starter"
    assert categorize_seed("gen_pax_xattr.tar") == "pax"
    assert categorize_seed("gen_gnu_sparse.tar") == "sparse"
    assert categorize_seed("gen_base256_neg.tar") == "base256"
    assert categorize_seed("gen_._apple.tar") == "mac"
    assert categorize_seed("gen_plain.tar") == "ustar_other"

    sample = {
        "err": "clang -I/home/alice/theory-fuzz-agent/workspaces/ws_1/libarchive",
        "win": r"C:\\Users\\alice\\Desktop\\proj",
    }
    cleaned = sanitize_paths(sample)
    assert "alice" not in cleaned["err"]
    assert "<WORKSPACE>" in cleaned["err"]
    assert "alice" not in cleaned["win"]


def test_experiment_mode_constants_and_tool_schemas() -> None:
    assert EXPERIMENT_GROUPS == ("b0", "oneshot", "v1", "v2")
    assert LLM_MODES == ("oneshot", "v1", "v2")
    v1_names = {t["function"]["name"] for t in get_tool_schemas("v1")}
    v2_names = {t["function"]["name"] for t in get_tool_schemas("v2")}
    assert "get_coverage_hotspots" not in v1_names
    assert {"get_coverage_hotspots", "run_python_seed_generator", "rollback_to_best"}.issubset(v2_names)
