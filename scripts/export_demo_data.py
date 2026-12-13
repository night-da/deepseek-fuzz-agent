#!/usr/bin/env python3
"""Export real experiment results, trajectories, Magma bug evaluations, and final assets
into `docs/data.js` (`window.DEMO_DATA = ...;`) for the static GitHub Pages demo.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.runner import EXPERIMENT_GROUPS  # noqa: E402
from tools.fuzz_env import COVERAGE_TARGET_FILES  # noqa: E402

RESULTS_DIR = REPO_ROOT / "results"
DOCS_DIR = REPO_ROOT / "docs"

LOCAL_PATH_PATTERNS = [
    re.compile(r"/home/[^/\s\"']+/theory-fuzz-agent"),
    re.compile(r"/home/[^/\s\"']+"),
    re.compile(r"[A-Za-z]:\\\\Users\\\\[^\\\\\s\"']+"),
    re.compile(r"[A-Za-z]:/Users/[^/\s\"']+"),
    re.compile(r"\btheory-fuzz-agent(?=[/\\])"),
]


def sanitize_paths(value: Any) -> Any:
    """Recursively redact machine-specific home paths before publishing static demo data."""
    if isinstance(value, str):
        cleaned = value
        for pat in LOCAL_PATH_PATTERNS:
            cleaned = pat.sub("<WORKSPACE>", cleaned)
        return cleaned
    if isinstance(value, list):
        return [sanitize_paths(item) for item in value]
    if isinstance(value, dict):
        return {k: sanitize_paths(v) for k, v in value.items()}
    return value


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def categorize_seed(name: str) -> str:
    low = name.lower()
    if low in ("blocks.tar", "single.tar", "two-files.tar"):
        return "starter"
    if "pax" in low or "xattr" in low or "schily" in low or "selinux" in low or "sun" in low or "holes" in low:
        return "pax"
    if "sparse" in low:
        return "sparse"
    if "gnu" in low or "long" in low or "vol" in low or "dump" in low or "multi" in low:
        return "gnu"
    if "256" in low or "base256" in low or "neg" in low:
        return "base256"
    if "solaris" in low or "acl" in low:
        return "acl"
    if "mac" in low or "apple" in low or low.startswith("gen_._"):
        return "mac"
    return "ustar_other"


def extract_round_traces(traj_path: Path) -> dict[int, dict[str, Any]]:
    """Group tool calls and diagnostics from trajectory.jsonl by fuzz round."""
    if not traj_path.exists():
        return {}
    traces: dict[int, dict[str, Any]] = {}
    current_round = 1
    bucket = {"tools": [], "errors": [], "seed_added": 0, "hotspots_top": []}

    for raw in traj_path.read_text(encoding="utf-8").splitlines():
        if not raw.strip():
            continue
        ev = json.loads(raw)
        if ev.get("type") == "tool_result":
            tool = ev.get("tool", "")
            rs = ev.get("result_summary", {})
            bucket["tools"].append(tool)
            if tool == "run_python_seed_generator" and rs.get("ok"):
                bucket["seed_added"] += len(rs.get("added_files", []))
            if tool == "get_coverage_hotspots" and rs.get("ok"):
                top = rs.get("top_uncovered_functions", [])[:5]
                bucket["hotspots_top"] = [f"{h['function']} ({h['lines_missed']} missed)" for h in top]
            if tool == "build_and_fuzz":
                if not rs.get("compile_ok"):
                    cerr = str(rs.get("compile_error", ""))
                    m = re.search(r"error:.*", cerr)
                    bucket["errors"].append(m.group(0)[:180] if m else cerr[:180])
                elif rs.get("sanitizer", {}).get("has_error"):
                    san = rs["sanitizer"]
                    first_line = (
                        str(san.get("summary", "")).splitlines()[0] if san.get("summary") else san.get("kind", "")
                    )
                    bucket["errors"].append(f"{san.get('kind', 'asan')}: {first_line[:180]}")
                traces[current_round] = bucket
                current_round += 1
                bucket = {"tools": [], "errors": [], "seed_added": 0, "hotspots_top": []}
    return traces


def count_pilot_reads(traj_path: Path) -> dict[str, int]:
    if not traj_path.exists():
        return {"steps": 0, "read_calls": 0, "fuzz_calls": 0}
    steps = 0
    reads = 0
    fuzzes = 0
    for raw in traj_path.read_text(encoding="utf-8").splitlines():
        if not raw.strip():
            continue
        ev = json.loads(raw)
        if ev.get("type") == "llm_step":
            steps += 1
        elif ev.get("type") == "tool_result":
            if ev.get("tool") == "read_source_slice":
                reads += 1
            elif ev.get("tool") == "build_and_fuzz":
                fuzzes += 1
    return {"steps": steps, "read_calls": reads, "fuzz_calls": fuzzes}


def load_assets(group_dir: Path) -> dict[str, Any]:
    assets_dir = group_dir / "final_assets"
    driver_path = assets_dir / "driver.c"
    dict_path = assets_dir / "target.dict"
    corpus_dir = assets_dir / "corpus"

    driver_code = driver_path.read_text(encoding="utf-8", errors="replace") if driver_path.exists() else ""
    dict_text = dict_path.read_text(encoding="utf-8", errors="replace") if dict_path.exists() else ""
    seeds = []
    if corpus_dir.exists():
        for p in sorted(corpus_dir.iterdir()):
            if p.is_file():
                seeds.append(
                    {
                        "name": p.name,
                        "bytes": p.stat().st_size,
                        "category": categorize_seed(p.name),
                    }
                )
    return {
        "driver_lines": len(driver_code.splitlines()),
        "driver_code": driver_code,
        "dict_entries": len([ln for ln in dict_text.splitlines() if ln.strip() and not ln.strip().startswith("#")]),
        "dict_text": dict_text,
        "corpus_count": len(seeds),
        "corpus": seeds,
    }


def main() -> None:
    b0 = read_json(RESULTS_DIR / "b0" / "summary.json")
    os_sum = read_json(RESULTS_DIR / "oneshot" / "summary.json")
    v1_sum = read_json(RESULTS_DIR / "v1" / "summary.json")
    v2_sum = read_json(RESULTS_DIR / "v2" / "summary.json")
    bug_eval = read_json(RESULTS_DIR / "bug_eval_summary.json")
    bug_specs = read_json(REPO_ROOT / "benchmarks" / "bug_specs.json")

    v1_traces = extract_round_traces(RESULTS_DIR / "v1" / "trajectory.jsonl")
    v2_traces = extract_round_traces(RESULTS_DIR / "v2" / "trajectory.jsonl")
    v2_ns_path = RESULTS_DIR / "v2_no_seedgen" / "summary.json"
    v2_ns_sum = read_json(v2_ns_path) if v2_ns_path.exists() else None
    v2_ns_traces = (
        extract_round_traces(RESULTS_DIR / "v2_no_seedgen" / "trajectory.jsonl") if v2_ns_sum is not None else {}
    )
    k5_path = RESULTS_DIR / "oneshot_k5" / "summary.json"
    oneshot_k5 = read_json(k5_path) if k5_path.exists() else None

    def enrich_rounds(rounds: list[dict[str, Any]], traces: dict[int, dict[str, Any]]) -> list[dict[str, Any]]:
        out = []
        for r in rounds:
            r_idx = r["round"]
            tr = traces.get(r_idx, {"tools": [], "errors": [], "seed_added": 0, "hotspots_top": []})
            out.append({**r, "trace": tr})
        return out

    pilot_dir = RESULTS_DIR / "pilot"
    pilot_v1 = read_json(pilot_dir / "v1_summary.json") if (pilot_dir / "v1_summary.json").exists() else {}
    pilot_v2 = read_json(pilot_dir / "v2_summary.json") if (pilot_dir / "v2_summary.json").exists() else {}
    pilot_v1_counts = count_pilot_reads(pilot_dir / "v1_trajectory.jsonl")
    pilot_v2_counts = count_pilot_reads(pilot_dir / "v2_trajectory.jsonl")

    eval_by_group = {item["group"]: item for item in bug_eval}
    matrix_groups = list(EXPERIMENT_GROUPS)
    if "v2_no_seedgen" in eval_by_group:
        matrix_groups.insert(3, "v2_no_seedgen")

    bugs_matrix = []
    for spec in bug_specs["bugs"]:
        bid = spec["id"]
        per_group = {}
        for g in matrix_groups:
            g_item = eval_by_group.get(g, {})
            d_match = next((d for d in g_item.get("details", []) if d["id"] == bid), None)
            per_group[g] = {
                "compile_ok": g_item.get("compile_ok", False),
                "reached": d_match["reached"] if d_match else 0,
                "triggered": d_match["triggered"] if d_match else 0,
            }
        bugs_matrix.append(
            {
                "id": bid,
                "tier": spec["tier"],
                "file": spec["file"],
                "function": spec["function"],
                "vulnerability_class": spec["vulnerability_class"],
                "description": spec["description"],
                "results": per_group,
            }
        )

    def _build_loop_group(
        key: str,
        label_zh: str,
        label_en: str,
        short: str,
        summary_data: dict[str, Any],
        traces: dict[int, dict[str, Any]],
    ) -> dict[str, Any]:
        return {
            "label_zh": label_zh,
            "label_en": label_en,
            "short": short,
            "compile_ok": summary_data["final_compile_ok"],
            "fuzz_ok": summary_data["final_fuzz_ok"],
            "coverage": summary_data["final_coverage"],
            "best_coverage": summary_data["best_coverage"],
            "stats": {
                "fuzz_rounds": summary_data["fuzz_rounds_executed"],
                "compile_attempts": summary_data["compile_attempts"],
                "compile_successes": summary_data["compile_successes"],
                "sanitizer_failures": summary_data["sanitizer_failures"],
                "hotspot_calls": summary_data["hotspot_calls"],
                "seed_gen_calls": summary_data["seed_gen_calls"],
            },
            "token_usage": summary_data["token_usage"],
            "rounds": enrich_rounds(summary_data["rounds"], traces),
            "bugs_triggered": eval_by_group[key]["bugs_triggered"],
            "bugs_reached": eval_by_group[key]["bugs_reached"],
        }

    groups_payload: dict[str, Any] = {
        "b0": {
            "label_zh": "B0（原始基线）",
            "label_en": "B0 (Baseline)",
            "short": "B0",
            "compile_ok": True,
            "fuzz_ok": True,
            "coverage": b0["coverage"],
            "token_usage": {
                "api_calls": 0,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "cache_hit_tokens": 0,
                "total_tokens": 0,
                "total_latency_sec": 0.4,
            },
            "bugs_triggered": eval_by_group["b0"]["bugs_triggered"],
            "bugs_reached": eval_by_group["b0"]["bugs_reached"],
        },
        "oneshot": {
            "label_zh": "One-Shot（无反馈消融）",
            "label_en": "One-Shot (Ablation)",
            "short": "One-Shot",
            "compile_ok": os_sum["compile_ok"],
            "fuzz_ok": os_sum["fuzz_ok"],
            "compile_error": os_sum.get("compile_error", ""),
            "rationale": os_sum.get("rationale", ""),
            "coverage": {
                "total": {
                    "lines_covered": 0,
                    "lines_total": 3656,
                    "line_pct": 0.0,
                    "funcs_covered": 0,
                    "funcs_total": 111,
                    "func_pct": 0.0,
                    "branches_covered": 0,
                    "branches_total": 1830,
                    "branch_pct": 0.0,
                },
                "files": {
                    "archive_read.c": {
                        "lines_covered": 0,
                        "lines_total": 1160,
                        "line_pct": 0.0,
                        "funcs_covered": 0,
                        "funcs_total": 55,
                        "func_pct": 0.0,
                    },
                    "archive_read_support_format_tar.c": {
                        "lines_covered": 0,
                        "lines_total": 2496,
                        "line_pct": 0.0,
                        "funcs_covered": 0,
                        "funcs_total": 56,
                        "func_pct": 0.0,
                    },
                },
            },
            "token_usage": os_sum["token_usage"],
            "bugs_triggered": eval_by_group["oneshot"]["bugs_triggered"],
            "bugs_reached": eval_by_group["oneshot"]["bugs_reached"],
        },
        "v1": _build_loop_group(
            "v1",
            "Agent v1（基础闭环）",
            "Agent v1 (Basic Loop)",
            "Agent v1",
            v1_sum,
            v1_traces,
        ),
    }

    assets_payload: dict[str, Any] = {
        "b0": load_assets(RESULTS_DIR / "b0"),
        "v1": load_assets(RESULTS_DIR / "v1"),
    }
    if v2_ns_sum is not None and "v2_no_seedgen" in eval_by_group:
        groups_payload["v2_no_seedgen"] = _build_loop_group(
            "v2_no_seedgen",
            "Agent v2（去种子合成消融）",
            "Agent v2 (No Seed Synth)",
            "v2 (-Seed)",
            v2_ns_sum,
            v2_ns_traces,
        )
        assets_payload["v2_no_seedgen"] = load_assets(RESULTS_DIR / "v2_no_seedgen")

    groups_payload["v2"] = _build_loop_group(
        "v2",
        "Agent v2（热点 + 种子合成 + 回滚）",
        "Agent v2 (Hotspots + Seed Synth + Rollback)",
        "Agent v2",
        v2_sum,
        v2_traces,
    )
    assets_payload["v2"] = load_assets(RESULTS_DIR / "v2")

    payload = {
        "meta": {
            "target_project": "libarchive 3.8.11",
            "target_files": list(COVERAGE_TARGET_FILES),
            "budget": {"runs": 20000, "seed": 17, "max_len": 16384},
            "model": "deepseek-chat",
            "toolchain": "Ubuntu 24.04 (WSL2) · Clang/LLVM 18.1.3 · LibFuzzer · ASan/LSan · llvm-cov",
            "totals": {"lines": 3656, "functions": 111, "branches": 1830},
        },
        "groups": groups_payload,
        "pilot": {
            "v1": {**pilot_v1_counts, "total_tokens": pilot_v1.get("token_usage", {}).get("total_tokens", 0)},
            "v2": {**pilot_v2_counts, "total_tokens": pilot_v2.get("token_usage", {}).get("total_tokens", 0)},
        },
        "bugs_matrix": bugs_matrix,
        "assets": assets_payload,
    }
    if oneshot_k5 is not None:
        payload["oneshot_k5"] = oneshot_k5

    sanitized_payload = sanitize_paths(payload)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    out_js = DOCS_DIR / "data.js"
    js_body = (
        "// Auto-generated from real experiment outputs by scripts/export_demo_data.py\n"
        "window.DEMO_DATA = " + json.dumps(sanitized_payload, ensure_ascii=False, indent=2) + ";\n"
    )
    out_js.write_text(js_body, encoding="utf-8")
    print(
        f"Exported {out_js} ({out_js.stat().st_size / 1024:.1f} KB): "
        f"b0={sanitized_payload['groups']['b0']['coverage']['total']['lines_covered']}, "
        f"v1={sanitized_payload['groups']['v1']['coverage']['total']['lines_covered']}, "
        f"v2={sanitized_payload['groups']['v2']['coverage']['total']['lines_covered']}, "
        f"bugs={[sanitized_payload['groups'][g]['bugs_triggered'] for g in matrix_groups]}"
    )


if __name__ == "__main__":
    main()
