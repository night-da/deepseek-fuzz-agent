"""Explicit 5-stage closed-loop Fuzzing Agent runner (supports oneshot, v1, v2).

Records full JSONL execution trajectories, per-round coverage curves, sanitizer
diagnostics, and exact DeepSeek API token usage for transparent academic evaluation.
"""

from __future__ import annotations

import json
import re
import time
from collections.abc import Callable
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any

from agent.llm_client import DeepSeekClient, TokenBudgetExceededError
from agent.prompts import (
    build_initial_user_prompt,
    build_system_prompt,
    get_tool_schemas,
)
from tools.fuzz_env import LibarchiveFuzzEnv

EXPERIMENT_GROUPS = ("b0", "oneshot", "v1", "v2")
LLM_MODES = ("oneshot", "v1", "v2")


@dataclass(frozen=True)
class AgentConfig:
    """Declarative capability and budget configuration for FuzzAgentRunner."""

    mode: str = "v2"
    enable_hotspots: bool = True
    enable_seed_synth: bool = True
    enable_rollback: bool = True
    max_reads_per_round: int = 3
    max_fuzz_rounds: int = 8
    max_llm_steps: int = 36
    stagnation_limit: int = 4
    target_line_pct: float = 85.0

    @classmethod
    def from_mode(cls, mode: str, **overrides: Any) -> AgentConfig:
        if mode not in LLM_MODES:
            raise ValueError(f"Unsupported mode: {mode}")
        is_v2 = mode == "v2"
        base = cls(
            mode=mode,
            enable_hotspots=is_v2,
            enable_seed_synth=is_v2,
            enable_rollback=is_v2,
        )
        return replace(base, **overrides)


class FuzzAgentRunner:
    """Orchestrates oneshot ablation, v1, v2, and custom capability configurations cleanly."""

    def __init__(
        self,
        env: LibarchiveFuzzEnv,
        client: DeepSeekClient,
        out_dir: Path,
        *,
        mode: str = "v2",
        max_fuzz_rounds: int = 8,
        max_llm_steps: int = 36,
        stagnation_limit: int = 4,
        target_line_pct: float = 85.0,
        config: AgentConfig | None = None,
    ) -> None:
        if config is None:
            self.config = AgentConfig.from_mode(
                mode,
                max_fuzz_rounds=max_fuzz_rounds,
                max_llm_steps=max_llm_steps,
                stagnation_limit=stagnation_limit,
                target_line_pct=target_line_pct,
            )
        else:
            if config.mode not in LLM_MODES:
                raise ValueError(f"Unsupported mode: {config.mode}")
            self.config = config

        self.env = env
        self.client = client
        self.out_dir = out_dir.resolve()
        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.traj_path = self.out_dir / "trajectory.jsonl"

        self.mode = self.config.mode
        self.max_fuzz_rounds = self.config.max_fuzz_rounds
        self.max_llm_steps = self.config.max_llm_steps
        self.stagnation_limit = self.config.stagnation_limit
        self.target_line_pct = self.config.target_line_pct

    def _log_event(self, event: dict[str, Any]) -> None:
        event = {"ts": round(time.time(), 3), "mode": self.mode, **event}
        with self.traj_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(event, ensure_ascii=False) + "\n")

    def run(self) -> dict[str, Any]:
        t_start = time.monotonic()
        if self.traj_path.exists():
            self.traj_path.unlink()

        b0 = self.env.build_and_fuzz(round_idx=0, auto_update_best=True)
        self._log_event({"type": "baseline_init", "result": b0})

        starter_driver = self.env.driver_path.read_text(encoding="utf-8")
        starter_dict = self.env.dict_path.read_text(encoding="utf-8")
        corpus_list = self.env.list_corpus()

        if self.mode == "oneshot":
            summary = self._run_one_shot(b0, starter_driver, starter_dict, corpus_list)
        else:
            summary = self._run_closed_loop(b0, starter_driver, starter_dict, corpus_list)

        summary["wall_time_sec"] = round(time.monotonic() - t_start, 2)
        summary["token_usage"] = self.client.usage.to_dict()

        self.env.export_final_assets(self.out_dir / "final_assets")
        (self.out_dir / "summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        return summary

    def _run_one_shot(
        self,
        b0: dict[str, Any],
        starter_driver: str,
        starter_dict: str,
        corpus_list: list[dict[str, Any]],
    ) -> dict[str, Any]:
        user_prompt = build_initial_user_prompt(
            starter_driver=starter_driver,
            starter_dict=starter_dict,
            corpus_list=corpus_list,
            baseline_metrics=b0["coverage"],
            max_fuzz_rounds=1,
            runs_per_round=self.env.default_runs,
            mode="oneshot",
        )
        sys_prompt = build_system_prompt(
            mode="oneshot",
            enable_hotspots=False,
            enable_seed_synth=False,
            enable_rollback=False,
        )
        resp = self.client.chat(
            [
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
            max_tokens=4096,
        )
        raw_content = resp["message"].get("content", "")
        self._log_event({"type": "one_shot_llm", "usage": resp["usage"], "raw_len": len(raw_content)})

        c_match = re.search(r"```(?:c|C)\s*\n(.*?)```", raw_content, re.DOTALL)
        after_c = raw_content[c_match.end() :] if c_match else raw_content
        d_match = re.search(r"```(?:dict|text|plaintext)?\s*\n(.*?)```", after_c, re.DOTALL)
        parse_ok = c_match is not None
        driver_c = c_match.group(1).strip() + "\n" if c_match else ""
        target_dict = d_match.group(1).strip() + "\n" if d_match else ""
        rationale = raw_content[: c_match.start()].strip()[:500] if c_match else "Failed to extract ```c block."

        write_drv = self.env.write_driver(driver_c) if parse_ok else {"ok": False, "error": rationale}
        write_dct = self.env.update_dictionary(target_dict) if (parse_ok and target_dict) else {"ok": False}
        fuzz_res = (
            self.env.build_and_fuzz(round_idx=1, auto_update_best=False)
            if write_drv.get("ok")
            else {
                "stage": "write",
                "compile_ok": False,
                "fuzz_ok": False,
                "compile_error": write_drv.get("error", "Invalid output"),
            }
        )
        self._log_event(
            {"type": "one_shot_eval", "write_driver": write_drv, "write_dict": write_dct, "result": fuzz_res}
        )

        return {
            "mode": "oneshot",
            "termination_reason": "single_shot_complete",
            "baseline_coverage": b0["coverage"],
            "final_coverage": fuzz_res.get("coverage", {}),
            "compile_ok": fuzz_res.get("compile_ok", False),
            "fuzz_ok": fuzz_res.get("fuzz_ok", False),
            "sanitizer": fuzz_res.get("sanitizer", {}),
            "compile_error": fuzz_res.get("compile_error", ""),
            "rationale": rationale,
            "rounds": [
                {"round": 0, "compile_ok": True, "fuzz_ok": True, "coverage": b0["coverage"]},
                {
                    "round": 1,
                    "compile_ok": fuzz_res.get("compile_ok", False),
                    "fuzz_ok": fuzz_res.get("fuzz_ok", False),
                    "coverage": fuzz_res.get("coverage", {}),
                },
            ],
        }

    def _run_closed_loop(
        self,
        b0: dict[str, Any],
        starter_driver: str,
        starter_dict: str,
        corpus_list: list[dict[str, Any]],
    ) -> dict[str, Any]:
        cfg = self.config
        sys_prompt = build_system_prompt(
            mode=self.mode,
            enable_hotspots=cfg.enable_hotspots,
            enable_seed_synth=cfg.enable_seed_synth,
            enable_rollback=cfg.enable_rollback,
        )
        user_prompt = build_initial_user_prompt(
            starter_driver=starter_driver,
            starter_dict=starter_dict,
            corpus_list=corpus_list,
            baseline_metrics=b0["coverage"],
            max_fuzz_rounds=cfg.max_fuzz_rounds,
            runs_per_round=self.env.default_runs,
            mode=self.mode,
        )
        tools = get_tool_schemas(
            self.mode,
            enable_hotspots=cfg.enable_hotspots,
            enable_seed_synth=cfg.enable_seed_synth,
            enable_rollback=cfg.enable_rollback,
        )
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": user_prompt},
        ]

        state: dict[str, Any] = {
            "fuzz_round": 0,
            "no_improve_streak": 0,
            "reads_since_fuzz": 0,
            "compile_attempts": 0,
            "compile_successes": 0,
            "sanitizer_failures": 0,
            "rollback_count": 0,
            "seed_gen_calls": 0,
            "hotspot_calls": 0,
            "termination_reason": "max_llm_steps",
            "agent_summary": "",
            "finished": False,
            "workspace_dirty": False,
            "at_best_state": True,
            "last_eval": b0,
        }
        rounds_history: list[dict[str, Any]] = [
            {
                "round": 0,
                "hypothesis": "Baseline B0",
                "compile_ok": True,
                "fuzz_ok": True,
                "coverage": b0["coverage"],
                "best_lines": b0["coverage"]["total"]["lines_covered"],
            }
        ]

        def handle_read_source(args: dict[str, Any]) -> dict[str, Any]:
            if state["reads_since_fuzz"] >= cfg.max_reads_per_round:
                return {
                    "ok": False,
                    "error": (
                        f"Per-iteration read limit ({cfg.max_reads_per_round} slices) reached. "
                        "Apply your hypothesis (write_driver / update_dictionary / seed tool) "
                        "and call build_and_fuzz to get real execution feedback."
                    ),
                }
            state["reads_since_fuzz"] += 1
            return self.env.read_source_slice(
                args.get("rel_path", ""),
                args.get("start_line", 1),
                args.get("end_line", 120),
            )

        def handle_write_driver(args: dict[str, Any]) -> dict[str, Any]:
            res = self.env.write_driver(args.get("code", ""))
            if res.get("ok"):
                state["workspace_dirty"] = True
                state["at_best_state"] = False
            return res

        def handle_update_dictionary(args: dict[str, Any]) -> dict[str, Any]:
            res = self.env.update_dictionary(args.get("dict_content", ""))
            if res.get("ok"):
                state["workspace_dirty"] = True
                state["at_best_state"] = False
            return res

        def handle_add_text_seed(args: dict[str, Any]) -> dict[str, Any]:
            res = self.env.add_text_seed(args.get("filename", "seed.txt"), args.get("content", ""))
            if res.get("ok"):
                state["workspace_dirty"] = True
                state["at_best_state"] = False
            return res

        def handle_hotspots(args: dict[str, Any]) -> dict[str, Any]:
            state["hotspot_calls"] += 1
            return self.env.get_coverage_hotspots(
                top_k=args.get("top_k", 12),
                include_code_preview=args.get("include_code_preview", 2),
            )

        def handle_seed_gen(args: dict[str, Any]) -> dict[str, Any]:
            state["seed_gen_calls"] += 1
            res = self.env.run_python_seed_generator(args.get("script_code", ""))
            if res.get("ok"):
                state["workspace_dirty"] = True
                state["at_best_state"] = False
            return res

        def handle_rollback(_: dict[str, Any]) -> dict[str, Any]:
            state["rollback_count"] += 1
            res = self.env.rollback_to_best()
            if res.get("ok"):
                state["workspace_dirty"] = False
                state["at_best_state"] = True
            return res

        def handle_build_and_fuzz(args: dict[str, Any]) -> dict[str, Any]:
            state["fuzz_round"] += 1
            state["reads_since_fuzz"] = 0
            state["compile_attempts"] += 1
            hyp = str(args.get("hypothesis", ""))
            res = self.env.build_and_fuzz(
                round_idx=state["fuzz_round"],
                auto_update_best=True,
            )
            state["workspace_dirty"] = False
            state["last_eval"] = res

            if res.get("compile_ok"):
                state["compile_successes"] += 1
            if res.get("sanitizer", {}).get("has_error"):
                state["sanitizer_failures"] += 1

            if cfg.enable_rollback and res.get("compile_ok") and res.get("fuzz_ok"):
                if res.get("delta_vs_best_lines", 0) < 0:
                    res["regression_notice"] = (
                        f"Coverage regressed by {res['delta_vs_best_lines']} lines vs best "
                        f"({res['best_lines_so_far']}). Consider calling rollback_to_best."
                    )

            best_lines_now = res.get("best_lines_so_far", self.env.best.lines_covered if self.env.best else 0)
            rounds_history.append(
                {
                    "round": state["fuzz_round"],
                    "hypothesis": hyp,
                    "compile_ok": res.get("compile_ok", False),
                    "fuzz_ok": res.get("fuzz_ok", False),
                    "sanitizer_kind": res.get("sanitizer", {}).get("kind", "none"),
                    "coverage": res.get("coverage", {}),
                    "best_lines": best_lines_now,
                    "improved_best": res.get("improved_best", False),
                    "corpus_seed_count": res.get("corpus_seed_count", 0),
                }
            )

            if res.get("improved_best"):
                state["no_improve_streak"] = 0
                state["at_best_state"] = True
            else:
                state["no_improve_streak"] += 1
                state["at_best_state"] = False

            curr_pct = res.get("coverage", {}).get("total", {}).get("line_pct", 0.0)
            if curr_pct >= cfg.target_line_pct and res.get("fuzz_ok"):
                res["budget_notice"] = f"Target line coverage {cfg.target_line_pct}% reached! Call finish_and_report."
            elif state["fuzz_round"] >= cfg.max_fuzz_rounds:
                res["budget_notice"] = "Max fuzz rounds reached. Call finish_and_report now."
            elif state["no_improve_streak"] >= cfg.stagnation_limit:
                res["budget_notice"] = (
                    f"{state['no_improve_streak']} consecutive rounds without improvement. "
                    "You may pivot strategy once or call finish_and_report."
                )
            return res

        def handle_finish(args: dict[str, Any]) -> dict[str, Any]:
            state["agent_summary"] = str(args.get("summary", ""))
            state["termination_reason"] = "agent_finished"
            state["finished"] = True
            return {"ok": True, "status": "terminated"}

        tool_registry: dict[str, Callable[[dict[str, Any]], dict[str, Any]]] = {
            "read_source_slice": handle_read_source,
            "write_driver": handle_write_driver,
            "update_dictionary": handle_update_dictionary,
            "add_text_seed": handle_add_text_seed,
            "build_and_fuzz": handle_build_and_fuzz,
            "finish_and_report": handle_finish,
        }
        if cfg.enable_hotspots:
            tool_registry["get_coverage_hotspots"] = handle_hotspots
        if cfg.enable_seed_synth:
            tool_registry["run_python_seed_generator"] = handle_seed_gen
        if cfg.enable_rollback:
            tool_registry["rollback_to_best"] = handle_rollback

        for step in range(1, cfg.max_llm_steps + 1):
            try:
                resp = self.client.chat(messages, tools=tools, temperature=0.2, max_tokens=4096)
            except TokenBudgetExceededError as exc:
                state["termination_reason"] = "token_budget_exceeded"
                self._log_event({"type": "budget_stop", "step": step, "error": str(exc)})
                break

            msg = resp["message"]
            messages.append(msg)
            self._log_event(
                {
                    "type": "llm_step",
                    "step": step,
                    "finish_reason": resp["finish_reason"],
                    "usage": resp["usage"],
                    "latency_sec": resp["latency_sec"],
                    "content_preview": (msg.get("content") or "")[:300],
                    "tool_calls": [tc["function"]["name"] for tc in (msg.get("tool_calls") or [])],
                }
            )

            tool_calls = msg.get("tool_calls") or []
            if not tool_calls:
                state["agent_summary"] = msg.get("content") or ""
                state["termination_reason"] = "model_stopped_without_tool"
                break

            for tc in tool_calls:
                fn_name = tc["function"]["name"]
                raw_args = tc["function"].get("arguments") or "{}"
                try:
                    args = json.loads(raw_args)
                except Exception:
                    args = {}

                handler = tool_registry.get(fn_name)
                if handler is not None:
                    result = handler(args)
                else:
                    result = {"ok": False, "error": f"Tool '{fn_name}' is not available in mode '{self.mode}'."}

                self._log_event(
                    {"type": "tool_result", "step": step, "tool": fn_name, "result_summary": _compact_log(result)}
                )
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": json.dumps(result, ensure_ascii=False),
                    }
                )

            if state["finished"]:
                break
            if state["fuzz_round"] >= cfg.max_fuzz_rounds:
                state["termination_reason"] = "max_fuzz_rounds"
                break
            if state["no_improve_streak"] >= cfg.stagnation_limit + 1:
                state["termination_reason"] = "stagnation_early_stop"
                break

        if cfg.enable_rollback and self.env.best is not None:
            if not state["at_best_state"]:
                self.env.rollback_to_best()
            final_eval = {
                "coverage": self.env.best.metrics,
                "compile_ok": True,
                "fuzz_ok": True,
                "sanitizer": {"has_error": False, "kind": "none", "origin": "none", "summary": ""},
            }
        elif not state["workspace_dirty"] and state["last_eval"] is not None:
            final_eval = state["last_eval"]
        else:
            final_eval = self.env.build_and_fuzz(round_idx=state["fuzz_round"] + 1, auto_update_best=False)

        return {
            "mode": self.mode,
            "termination_reason": state["termination_reason"],
            "fuzz_rounds_executed": state["fuzz_round"],
            "compile_attempts": state["compile_attempts"],
            "compile_successes": state["compile_successes"],
            "sanitizer_failures": state["sanitizer_failures"],
            "hotspot_calls": state["hotspot_calls"],
            "seed_gen_calls": state["seed_gen_calls"],
            "rollback_calls": state["rollback_count"],
            "baseline_coverage": b0["coverage"],
            "best_coverage": self.env.best.metrics if self.env.best else b0["coverage"],
            "final_coverage": final_eval.get("coverage", {}),
            "final_compile_ok": final_eval.get("compile_ok", False),
            "final_fuzz_ok": final_eval.get("fuzz_ok", False),
            "final_sanitizer": final_eval.get("sanitizer", {}),
            "agent_summary": state["agent_summary"],
            "rounds": rounds_history,
        }


def _compact_log(result: dict[str, Any]) -> dict[str, Any]:
    """Keep trajectory JSONL readable without duplicating multi-KB source code slices."""
    out = {}
    for k, v in result.items():
        if isinstance(v, str) and len(v) > 800:
            out[k] = v[:800] + "...[truncated]"
        else:
            out[k] = v
    return out
