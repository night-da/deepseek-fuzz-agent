"""Pure deterministic parsers for LLVM coverage exports, reports, and show output."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

_REPORT_ROW_RE = re.compile(
    r"^(\S+)\s+(\d+)\s+(\d+)\s+([\d.]+)%\s+(\d+)\s+(\d+)\s+([\d.]+)%\s+(\d+)\s+(\d+)\s+([\d.]+)%"
)
_SHOW_LINE_RE = re.compile(r"^\s*(\d+)\|\s*([^|]*)\|(.*)$")


def parse_llvm_cov_export(export_stdout: str) -> dict[str, Any]:
    """Parse `llvm-cov export -summary-only` JSON into normalized total & per-file metrics."""
    data = json.loads(export_stdout)["data"][0]
    files_out: dict[str, Any] = {}
    for fobj in data.get("files", []):
        fname = Path(fobj["filename"]).name
        s = fobj["summary"]
        files_out[fname] = {
            "lines_covered": s["lines"]["covered"],
            "lines_total": s["lines"]["count"],
            "line_pct": round(s["lines"]["percent"], 2),
            "funcs_covered": s["functions"]["covered"],
            "funcs_total": s["functions"]["count"],
            "func_pct": round(s["functions"]["percent"], 2),
            "branches_covered": s["branches"]["covered"],
            "branches_total": s["branches"]["count"],
            "branch_pct": round(s["branches"]["percent"], 2),
        }
    tot = data["totals"]
    return {
        "total": {
            "lines_covered": tot["lines"]["covered"],
            "lines_total": tot["lines"]["count"],
            "line_pct": round(tot["lines"]["percent"], 2),
            "funcs_covered": tot["functions"]["covered"],
            "funcs_total": tot["functions"]["count"],
            "func_pct": round(tot["functions"]["percent"], 2),
            "branches_covered": tot["branches"]["covered"],
            "branches_total": tot["branches"]["count"],
            "branch_pct": round(tot["branches"]["percent"], 2),
        },
        "files": files_out,
    }


def parse_llvm_cov_functions_report(report_stdout: str, *, top_k: int = 12) -> list[dict[str, Any]]:
    """Parse `llvm-cov report -show-functions` output and rank top uncovered functions."""
    current_file = ""
    hotspots: list[dict[str, Any]] = []
    for ln in report_stdout.splitlines():
        if ln.startswith("File '"):
            m = re.search(r"File '([^']+)'", ln)
            if m:
                current_file = Path(m.group(1)).name
            continue
        m = _REPORT_ROW_RE.match(ln.strip())
        if not m:
            continue
        name = m.group(1)
        if name == "TOTAL":
            continue
        lines_tot = int(m.group(5))
        lines_miss = int(m.group(6))
        line_cov = float(m.group(7))
        if lines_miss <= 0:
            continue
        short_name = name.split(":")[-1]
        hotspots.append(
            {
                "file": current_file,
                "function": short_name,
                "lines_total": lines_tot,
                "lines_missed": lines_miss,
                "line_cover_pct": line_cov,
            }
        )

    hotspots.sort(key=lambda x: (-x["lines_missed"], x["line_cover_pct"]))
    return hotspots[: max(1, min(20, int(top_k)))]


def find_function_start_line(src_lines: list[str], func_name: str) -> int | None:
    """Locate 1-based start line of a C function definition (single-line or split return type)."""
    esc = re.escape(func_name)
    # Matches either `func_name(` at line start or `static int *func_name(` on the same line.
    def_re = re.compile(rf"^(?:(?:[A-Za-z_]\w*|\*)\s+)*\*?{esc}\s*\(")
    for idx, raw in enumerate(src_lines, 1):
        stripped = raw.strip()
        if not stripped or stripped.startswith(("//", "/*", "*", "#")):
            continue
        if not def_re.match(stripped):
            continue
        # Skip forward declarations / function calls ending in ';' on the declaration line.
        if stripped.endswith(";"):
            continue
        # Look ahead a few lines to distinguish a definition ('{') from a multi-line prototype (';').
        window = " ".join(s.strip() for s in src_lines[idx - 1 : min(len(src_lines), idx + 6)])
        brace_pos = window.find("{")
        semi_pos = window.find(";")
        if brace_pos != -1 and (semi_pos == -1 or brace_pos < semi_pos):
            return idx
    return None


def extract_uncovered_blocks_from_show(
    show_stdout: str,
    *,
    max_lines: int = 35,
    context: int = 2,
) -> list[dict[str, Any]]:
    """Extract contiguous `0|` uncovered line slices with surrounding context from `llvm-cov show`."""
    parsed: list[tuple[int, bool, str]] = []
    for raw in show_stdout.splitlines():
        m = _SHOW_LINE_RE.match(raw)
        if not m:
            continue
        lineno = int(m.group(1))
        count_tok = m.group(2).strip()
        code = m.group(3)
        is_zero = count_tok == "0"
        parsed.append((lineno, is_zero, code))

    if not parsed:
        return []

    zero_indices = [i for i, (_, is_zero, _) in enumerate(parsed) if is_zero]
    if not zero_indices:
        return []

    # Merge nearby zero-hit ranges (within 2*context + 1 lines) into readable windows.
    windows: list[tuple[int, int]] = []
    for zi in zero_indices:
        lo = max(0, zi - context)
        hi = min(len(parsed) - 1, zi + context)
        if windows and lo <= windows[-1][1] + 1:
            windows[-1] = (windows[-1][0], max(windows[-1][1], hi))
        else:
            windows.append((lo, hi))

    blocks: list[dict[str, Any]] = []
    budget = max(1, max_lines)
    for lo, hi in windows:
        if budget <= 0:
            break
        take_hi = min(hi, lo + budget - 1)
        chunk = parsed[lo : take_hi + 1]
        if not chunk:
            continue
        snippet_lines = [f"{ln}: {'[0] ' if is_z else '    '}{code}" for ln, is_z, code in chunk]
        blocks.append(
            {
                "start_line": chunk[0][0],
                "end_line": chunk[-1][0],
                "missed_in_block": sum(1 for _, is_z, _ in chunk if is_z),
                "snippet": "\n".join(snippet_lines),
            }
        )
        budget -= len(chunk)
    return blocks
