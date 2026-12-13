"""Sandboxed runner for Agent-generated Python binary seed synthesizers.

Used in Agent v2 to synthesize checksum-valid binary archive seeds (e.g.,
USTAR, PAX 'x'/'g' extended headers, GNU longname/longlink/sparse, Base-256
numeric fields, macOS metadata) into a dedicated corpus staging directory.
"""

from __future__ import annotations

import ast
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

ALLOWED_IMPORT_MODULES = frozenset(
    {
        "array",
        "base64",
        "binascii",
        "bz2",
        "codecs",
        "collections",
        "datetime",
        "functools",
        "gzip",
        "hashlib",
        "io",
        "itertools",
        "json",
        "lzma",
        "math",
        "os",
        "pathlib",
        "random",
        "re",
        "string",
        "struct",
        "sys",
        "tarfile",
        "time",
        "zlib",
    }
)

BLOCKED_CALL_NAMES = frozenset(
    {
        "__import__",
        "breakpoint",
        "compile",
        "delattr",
        "eval",
        "exec",
        "getattr",
        "globals",
        "input",
        "locals",
        "setattr",
        "vars",
    }
)

BLOCKED_ATTR_NAMES = frozenset(
    {
        "__builtins__",
        "__globals__",
        "__import__",
        "__subclasses__",
        "chmod",
        "chown",
        "execl",
        "execle",
        "execlp",
        "execv",
        "execve",
        "execvp",
        "fork",
        "kill",
        "link",
        "popen",
        "remove",
        "removedirs",
        "rename",
        "replace",
        "rmdir",
        "rmtree",
        "spawnl",
        "spawnlp",
        "spawnv",
        "spawnvp",
        "symlink",
        "system",
        "unlink",
    }
)

SAFE_ENV_KEYS = ("PATH", "SYSTEMROOT", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL")


def validate_seed_script(script_code: str) -> str | None:
    """Validate seed script with Python AST allowlist; return error message or None if safe."""
    try:
        tree = ast.parse(script_code)
    except SyntaxError as exc:
        return f"SyntaxError in seed script (line {exc.lineno}): {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                top_mod = alias.name.split(".", 1)[0]
                if top_mod not in ALLOWED_IMPORT_MODULES:
                    return f"Blocked disallowed import '{alias.name}' in seed script."
        elif isinstance(node, ast.ImportFrom):
            if node.level > 0 or not node.module:
                return "Blocked relative import in seed script."
            top_mod = node.module.split(".", 1)[0]
            if top_mod not in ALLOWED_IMPORT_MODULES:
                return f"Blocked disallowed import from '{node.module}' in seed script."
        elif isinstance(node, ast.Name) and node.id in BLOCKED_CALL_NAMES:
            return f"Blocked forbidden builtin/identifier '{node.id}' in seed script."
        elif isinstance(node, ast.Attribute) and node.attr in BLOCKED_ATTR_NAMES:
            return f"Blocked forbidden attribute access '.{node.attr}' in seed script."
    return None


def _build_minimal_env(out_dir: Path) -> dict[str, str]:
    """Construct a minimal child environment without leaking API keys or host secrets."""
    env = {k: os.environ[k] for k in SAFE_ENV_KEYS if k in os.environ}
    env["OUT_DIR"] = str(out_dir)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["PYTHONNOUSERSITE"] = "1"
    return env


def run_seed_generator_script(
    script_code: str,
    corpus_dir: Path,
    *,
    max_files: int = 24,
    max_file_bytes: int = 32768,
    timeout_sec: int = 10,
) -> dict[str, Any]:
    """Execute a Python seed generator script in an isolated temporary directory.

    The script receives `OUT_DIR` as an environment variable (and as `sys.argv[1]`)
    and writes binary `.tar` / `.bin` seed files into `OUT_DIR`. Valid generated
    files are copied into `corpus_dir`.
    """
    validation_err = validate_seed_script(script_code)
    if validation_err:
        return {
            "ok": False,
            "error": validation_err,
            "added_files": [],
        }

    corpus_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="fuzz_seed_gen_") as tmp:
        tmp_path = Path(tmp)
        out_dir = tmp_path / "seeds"
        out_dir.mkdir()
        script_path = tmp_path / "gen_seeds.py"
        script_path.write_text(script_code, encoding="utf-8")

        env = _build_minimal_env(out_dir)

        try:
            proc = subprocess.run(
                [sys.executable, str(script_path), str(out_dir)],
                cwd=str(out_dir),
                env=env,
                capture_output=True,
                text=True,
                timeout=timeout_sec,
            )
        except subprocess.TimeoutExpired:
            return {
                "ok": False,
                "error": f"Seed generator timed out after {timeout_sec}s",
                "added_files": [],
            }

        if proc.returncode != 0:
            return {
                "ok": False,
                "error": (proc.stderr or proc.stdout or "Non-zero exit").strip()[-1200:],
                "added_files": [],
            }

        added: list[dict[str, Any]] = []
        skipped: list[str] = []
        for entry in sorted(out_dir.iterdir()):
            if not entry.is_file():
                continue
            if len(added) >= max_files:
                skipped.append(f"{entry.name} (exceeded max_files={max_files})")
                continue
            size = entry.stat().st_size
            if size == 0 or size > max_file_bytes:
                skipped.append(f"{entry.name} (size={size}B out of 1..{max_file_bytes}B)")
                continue
            safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", entry.name)
            if not safe_name.startswith("gen_"):
                safe_name = "gen_" + safe_name
            dst = corpus_dir / safe_name
            shutil.copy2(entry, dst)
            added.append({"name": safe_name, "bytes": size})

        return {
            "ok": len(added) > 0,
            "error": "" if added else "Script exited 0 but wrote no valid seed files to OUT_DIR.",
            "stdout": proc.stdout.strip()[-400:],
            "added_files": added,
            "skipped": skipped,
        }
