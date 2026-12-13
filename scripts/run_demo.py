#!/usr/bin/env python3
"""One-click reproducibility demo script (+1 bonus: easy reproduction & showcase).

Supports:
  --mode offline-replay : Prints verified experiment summaries & bug matrix with NO API key.
  --mode v2             : Runs a live DeepSeek Agent v2 session on libarchive 3.8.11.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def offline_replay() -> None:
    res_dir = REPO_ROOT / "results"
    print("=== DeepSeek FuzzAgent (libarchive 3.8.11) — Offline Result Replay ===\n")
    groups = [("B0", "b0"), ("One-Shot", "oneshot"), ("Agent v1", "v1")]
    if (res_dir / "v2_no_seedgen" / "summary.json").exists():
        groups.append(("Agent v2 (-Seed)", "v2_no_seedgen"))
    groups.append(("Agent v2", "v2"))
    header = f"{'Group':<18} {'Lines':>14} {'Line%':>8} {'Funcs':>10} {'Branch%':>9} {'Tokens':>10}"
    print(header)
    print("-" * len(header))
    for label, folder in groups:
        sp = res_dir / folder / "summary.json"
        if not sp.exists():
            print(f"{label:<18} {'(not run yet)':>14}")
            continue
        data = json.loads(sp.read_text(encoding="utf-8"))
        cov = (data.get("final_coverage") or data.get("coverage") or {}).get("total", {})
        lc = cov.get("lines_covered", 0)
        lt = cov.get("lines_total", 3656)
        lp = cov.get("line_pct", 0.0)
        fc = cov.get("funcs_covered", 0)
        ft = cov.get("funcs_total", 111)
        bp = cov.get("branch_pct", 0.0)
        toks = data.get("token_usage", {}).get("total_tokens", 0)
        print(f"{label:<18} {f'{lc}/{lt}':>14} {f'{lp:.2f}%':>8} {f'{fc}/{ft}':>10} {f'{bp:.2f}%':>9} {toks:>10}")

    k5_p = res_dir / "oneshot_k5" / "summary.json"
    if k5_p.exists():
        k5 = json.loads(k5_p.read_text(encoding="utf-8"))
        print(
            f"\nOne-Shot (k={k5['k']} Pass@k): compile {k5['compile_successes']}/{k5['k']} "
            f"({k5['compile_rate'] * 100:.0f}%), best {k5['best_lines_covered']}/3656 ({k5['best_line_pct']:.2f}%), "
            f"mean valid {k5['mean_lines_covered']}"
        )

    bug_p = res_dir / "bug_eval_summary.json"
    if bug_p.exists():
        print("\n=== 6-Bug Magma-Style Blind Defect Detection ===")
        bugs = json.loads(bug_p.read_text(encoding="utf-8"))
        for b in bugs:
            print(
                f"  {b['group']:<14}: {b['bugs_triggered']}/6 triggered -> {b['triggered_ids']} (reached {b['bugs_reached']}/6)"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description="One-click demo for DeepSeek FuzzAgent")
    parser.add_argument(
        "--mode",
        choices=["offline-replay", "b0", "oneshot", "v1", "v2", "eval-bugs"],
        default="offline-replay",
    )
    parser.add_argument("--max-rounds", type=int, default=8)
    parser.add_argument("--runs", type=int, default=20000)
    parser.add_argument(
        "--template",
        type=str,
        default=None,
        help="Path to fuzz-libarchive starter directory (or set FUZZ_TEMPLATE_DIR).",
    )
    parser.add_argument(
        "--work-base", type=str, default=None, help="Working directory for isolated builds (or set FUZZ_WORK_BASE)."
    )
    args = parser.parse_args()

    if args.mode == "offline-replay":
        offline_replay()
        return

    cmd = [
        sys.executable,
        str(REPO_ROOT / "scripts" / "run_experiment.py"),
        "--mode",
        args.mode,
        "--runs",
        str(args.runs),
        "--max-rounds",
        str(args.max_rounds),
    ]
    if args.template:
        cmd.extend(["--template", args.template])
    if args.work_base:
        cmd.extend(["--work-base", args.work_base])
    raise SystemExit(subprocess.call(cmd))


if __name__ == "__main__":
    main()
