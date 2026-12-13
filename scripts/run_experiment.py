#!/usr/bin/env python3
"""Unified CLI for running B0, One-Shot ablation, Agent v1, Agent v2, and 6-bug evaluation."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.llm_client import DeepSeekClient, load_dotenv  # noqa: E402
from agent.runner import EXPERIMENT_GROUPS, AgentConfig, FuzzAgentRunner  # noqa: E402
from benchmarks.bug_injector import MagmaBugEvaluator  # noqa: E402
from tools.fuzz_env import LibarchiveFuzzEnv  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="DeepSeek FuzzAgent experiment runner for libarchive 3.8.11")
    parser.add_argument(
        "--mode",
        required=True,
        choices=[*EXPERIMENT_GROUPS, "eval-bugs"],
        help="Experiment group to execute.",
    )
    default_template = Path(os.environ.get("FUZZ_TEMPLATE_DIR", str(REPO_ROOT / "work" / "fuzz-libarchive")))
    default_work_base = Path(os.environ.get("FUZZ_WORK_BASE", str(REPO_ROOT / "work" / "workspaces")))

    parser.add_argument(
        "--template",
        type=Path,
        default=default_template,
        help="Path to clean extracted fuzz-libarchive starter directory (or set FUZZ_TEMPLATE_DIR).",
    )
    parser.add_argument(
        "--work-base",
        type=Path,
        default=default_work_base,
        help="Working directory for isolated incremental builds (or set FUZZ_WORK_BASE).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=REPO_ROOT / "results",
        help="Directory to write structured results, trajectories, and exported assets.",
    )
    parser.add_argument("--runs", type=int, default=20000, help="Fixed LibFuzzer run budget per round.")
    parser.add_argument("--seed", type=int, default=17, help="Fixed LibFuzzer random seed.")
    parser.add_argument("--max-len", type=int, default=16384, help="Fixed LibFuzzer -max_len.")
    parser.add_argument("--max-rounds", type=int, default=8, help="Max build_and_fuzz rounds for Agent v1/v2.")
    parser.add_argument("--max-steps", type=int, default=36, help="Max LLM turns for Agent v1/v2.")
    parser.add_argument("--model", type=str, default=None, help="Override DeepSeek model name.")
    parser.add_argument(
        "--no-hotspots",
        action="store_true",
        help="Disable coverage hotspot analysis for single-factor ablation.",
    )
    parser.add_argument(
        "--no-seed-synth",
        action="store_true",
        help="Disable Python binary seed synthesizer for single-factor ablation.",
    )
    parser.add_argument(
        "--no-rollback",
        action="store_true",
        help="Disable auto-rollback to best snapshot.",
    )
    parser.add_argument("--max-reads-per-round", type=int, default=3, help="Per-round read_source_slice budget.")
    parser.add_argument(
        "--max-total-tokens",
        type=int,
        default=None,
        help="Optional cumulative token circuit-breaker cap.",
    )
    parser.add_argument(
        "--run-name",
        type=str,
        default=None,
        help="Optional output/workspace name override (defaults to --mode).",
    )
    parser.add_argument(
        "--trials",
        type=int,
        default=1,
        help="Number of independent trials for --mode oneshot (Pass@k ablation).",
    )
    args = parser.parse_args()

    load_dotenv(REPO_ROOT / ".env")

    if not args.template.exists():
        sys.stderr.write(
            f"[ERROR] Starter template directory not found: {args.template}\n"
            "Please pass --template /path/to/fuzz-libarchive (or set FUZZ_TEMPLATE_DIR) "
            "pointing to the extracted libarchive 3.8.11 fuzz starter harness.\n"
            "For zero-setup offline result inspection, run: python3 scripts/run_demo.py --mode offline-replay\n"
        )
        raise SystemExit(2)

    if args.mode == "b0":
        env = LibarchiveFuzzEnv.clone_from_template(
            args.template,
            args.work_base / "ws_b0",
            runs=args.runs,
            seed=args.seed,
            max_len=args.max_len,
        )
        res = env.build_and_fuzz(round_idx=0, auto_update_best=True)
        out = args.out_dir / "b0"
        out.mkdir(parents=True, exist_ok=True)
        env.export_final_assets(out / "final_assets")
        (out / "summary.json").write_text(json.dumps(res, indent=2, ensure_ascii=False), encoding="utf-8")
        print(json.dumps(res["coverage"]["total"], indent=2))
        return

    if args.mode == "eval-bugs":
        evaluator = MagmaBugEvaluator(args.template, args.work_base / "ws_magma_bench")
        evaluator.prepare_instrumented_copy()
        all_results = []
        eval_groups = ["b0", "oneshot", "v1", "v2_no_seedgen", "v2"]
        for g in eval_groups:
            assets = args.out_dir / g / "final_assets"
            if not (assets / "driver.c").exists():
                print(f"[SKIP] {g}: no final_assets found at {assets}")
                continue
            print(f"[EVAL] Running 6-bug blind benchmark on {g} ...")
            r = evaluator.evaluate_assets(
                g,
                assets / "driver.c",
                assets / "target.dict",
                assets / "corpus",
                runs=args.runs,
                seed=args.seed,
                max_len=args.max_len,
            )
            all_results.append(r)
            print(f"  -> {g}: triggered {r['bugs_triggered']}/6 {r['triggered_ids']} (reached {r['bugs_reached']}/6)")
        out_path = args.out_dir / "bug_eval_summary.json"
        out_path.write_text(json.dumps(all_results, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"Saved bug evaluation summary to {out_path}")
        return

    run_name = args.run_name or args.mode
    if args.mode == "oneshot" and args.trials > 1:
        out_group = args.out_dir / run_name
        out_group.mkdir(parents=True, exist_ok=True)
        trial_summaries: list[dict[str, object]] = []
        agg_tokens = {
            "api_calls": 0,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "cache_hit_tokens": 0,
            "total_tokens": 0,
            "total_latency_sec": 0.0,
        }
        best_trial_idx: int | None = None
        best_lines = -1

        for tidx in range(1, args.trials + 1):
            env = LibarchiveFuzzEnv.clone_from_template(
                args.template,
                args.work_base / f"ws_{run_name}_t{tidx}",
                runs=args.runs,
                seed=args.seed,
                max_len=args.max_len,
            )
            client = DeepSeekClient(model=args.model, max_total_tokens=args.max_total_tokens)
            runner = FuzzAgentRunner(
                env,
                client,
                out_group / f"trial_{tidx}",
                mode="oneshot",
                max_fuzz_rounds=1,
                max_llm_steps=1,
            )
            tsum = runner.run()
            tok = tsum.get("token_usage", {})
            for k in ("api_calls", "prompt_tokens", "completion_tokens", "cache_hit_tokens", "total_tokens"):
                agg_tokens[k] += int(tok.get(k, 0))
            agg_tokens["total_latency_sec"] = round(
                float(agg_tokens["total_latency_sec"]) + float(tok.get("total_latency_sec", 0.0)), 2
            )
            tot_cov = tsum.get("final_coverage", {}).get("total", {})
            lines_cov = int(tot_cov.get("lines_covered", 0)) if tsum.get("compile_ok") else 0
            line_pct = float(tot_cov.get("line_pct", 0.0)) if tsum.get("compile_ok") else 0.0
            if tsum.get("compile_ok") and tsum.get("fuzz_ok") and lines_cov > best_lines:
                best_lines = lines_cov
                best_trial_idx = tidx
            trial_summaries.append(
                {
                    "trial": tidx,
                    "compile_ok": bool(tsum.get("compile_ok", False)),
                    "fuzz_ok": bool(tsum.get("fuzz_ok", False)),
                    "lines_covered": lines_cov,
                    "line_pct": line_pct,
                    "funcs_covered": int(tot_cov.get("funcs_covered", 0)) if tsum.get("compile_ok") else 0,
                    "branch_pct": float(tot_cov.get("branch_pct", 0.0)) if tsum.get("compile_ok") else 0.0,
                    "compile_error": str(tsum.get("compile_error", ""))[:400],
                    "sanitizer": tsum.get("sanitizer", {}),
                    "token_usage": tok,
                }
            )

        compile_successes = sum(1 for t in trial_summaries if t["compile_ok"])
        fuzz_successes = sum(1 for t in trial_summaries if t["fuzz_ok"])
        valid_lines = [int(t["lines_covered"]) for t in trial_summaries if t["compile_ok"] and t["fuzz_ok"]]
        if best_trial_idx is not None:
            dst_assets = out_group / "final_assets"
            if dst_assets.exists():
                shutil.rmtree(dst_assets)
            shutil.copytree(out_group / f"trial_{best_trial_idx}" / "final_assets", dst_assets)

        agg_summary = {
            "mode": "oneshot_k",
            "k": args.trials,
            "compile_successes": compile_successes,
            "fuzz_successes": fuzz_successes,
            "compile_rate": round(compile_successes / args.trials, 4),
            "fuzz_pass_rate": round(fuzz_successes / args.trials, 4),
            "best_trial": best_trial_idx,
            "best_lines_covered": max(valid_lines) if valid_lines else 0,
            "best_line_pct": max((float(t["line_pct"]) for t in trial_summaries if t["fuzz_ok"]), default=0.0),
            "mean_lines_covered": round(sum(valid_lines) / len(valid_lines), 2) if valid_lines else 0.0,
            "mean_all_trials_lines": round(sum(int(t["lines_covered"]) for t in trial_summaries) / args.trials, 2),
            "token_usage": agg_tokens,
            "trials": trial_summaries,
        }
        (out_group / "summary.json").write_text(json.dumps(agg_summary, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\n=== {run_name} (k={args.trials}) FINISHED ===")
        print(
            f"Compile: {compile_successes}/{args.trials} | Fuzz pass: {fuzz_successes}/{args.trials} | "
            f"Best lines: {agg_summary['best_lines_covered']} ({agg_summary['best_line_pct']}%)"
        )
        return

    env = LibarchiveFuzzEnv.clone_from_template(
        args.template,
        args.work_base / f"ws_{run_name}",
        runs=args.runs,
        seed=args.seed,
        max_len=args.max_len,
    )
    client = DeepSeekClient(model=args.model, max_total_tokens=args.max_total_tokens)
    cfg_overrides: dict[str, object] = {
        "max_fuzz_rounds": args.max_rounds,
        "max_llm_steps": args.max_steps,
        "max_reads_per_round": args.max_reads_per_round,
    }
    if args.no_hotspots:
        cfg_overrides["enable_hotspots"] = False
    if args.no_seed_synth:
        cfg_overrides["enable_seed_synth"] = False
    if args.no_rollback:
        cfg_overrides["enable_rollback"] = False

    runner_kwargs: dict[str, object] = {}
    if args.mode != "oneshot":
        runner_kwargs["config"] = AgentConfig.from_mode(args.mode, **cfg_overrides)
    else:
        runner_kwargs["mode"] = args.mode
        runner_kwargs["max_fuzz_rounds"] = args.max_rounds
        runner_kwargs["max_llm_steps"] = args.max_steps

    runner = FuzzAgentRunner(
        env,
        client,
        args.out_dir / run_name,
        **runner_kwargs,  # type: ignore[arg-type]
    )
    summary = runner.run()
    print(f"\n=== {run_name} FINISHED ({summary.get('termination_reason')}) ===")
    print("Final coverage:", json.dumps(summary.get("final_coverage", {}).get("total", {}), indent=2))
    print("Token usage:", json.dumps(summary.get("token_usage", {}), indent=2))


if __name__ == "__main__":
    main()
