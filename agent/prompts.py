"""System prompts, user task templates, and tool JSON schemas for all experimental modes."""

from __future__ import annotations

from typing import Any

ONE_SHOT_SYSTEM_PROMPT = """You are a senior C security & fuzzing engineer.
Your task is to improve a LibFuzzer driver (`fuzz/driver.c`) and dictionary (`fuzz/target.dict`)
for `libarchive 3.8.11` to maximize line, function, and branch coverage on:
  - `libarchive/libarchive/archive_read.c`
  - `libarchive/libarchive/archive_read_support_format_tar.c`

Hard constraints:
1. Keep everything strictly in-memory (no filesystem writes, no network, no `system`/`popen`/`fork`).
2. Every allocated libarchive object (`archive_read_new`, `archive_entry_new`, etc.) MUST be freed so AddressSanitizer and LeakSanitizer report zero errors.
3. The driver must define `int LLVMFuzzerTestOneInput(const uint8_t *data, size_t size)` and compile cleanly with Clang 18 C11 against `<archive.h>` and `<archive_entry.h>`.
4. Output your response using EXACTLY two fenced code blocks (no JSON escaping needed):
   - First, a short 2-3 sentence rationale in plain text.
   - Then a ```c ... ``` block containing the complete `fuzz/driver.c` (keep clean and under ~200 lines).
   - Then a ```dict ... ``` block containing the complete `fuzz/target.dict` (quoted entries using `\\xHH` escapes only, <= 40 entries).
"""

LIBARCHIVE_API_CHEATSHEET = """Key public `libarchive` 3.8.11 APIs (from `<archive.h>` and `<archive_entry.h>`):
- Lifecycle: `archive_read_new()`, `archive_read_close(a)`, `archive_read_free(a)`
- Formats/Filters: `archive_read_support_format_tar(a)`, `archive_read_support_format_gnutar(a)`,
  `archive_read_support_format_all(a)`, `archive_read_support_filter_all(a)`, `archive_read_support_filter_none(a)`
- Options: `archive_read_set_options(a, opt_str)` / `archive_read_set_format_option(a, "tar", key, val)`
  (TAR options: `"compat-2x"`, `"hdrcharset"` e.g. `"UTF-8"`/`"BINARY"`, `"mac-ext"`, `"read_concatenated_archives"`)
- Open/Callbacks: `archive_read_open_memory(a, buf, sz)`, `archive_read_open_memory2(a, buf, sz, read_sz)`,
  `archive_read_open2(a, client_data, open_cb, read_cb, skip_cb, close_cb)`,
  `archive_read_set_read_callback`, `archive_read_set_skip_callback`, `archive_read_set_seek_callback`,
  `archive_read_set_switch_callback`, `archive_read_set_close_callback`,
  `archive_read_set_callback_data`, `archive_read_add_callback_data`, `archive_read_append_callback_data`,
  `archive_read_prepend_callback_data`, `archive_read_open1(a)`
  (IMPORTANT: any `client_data` struct passed to callbacks MUST stay in scope until AFTER `archive_read_free(a)`!)
- Reading & Seeking: `archive_read_next_header(a, &entry)`, `archive_read_next_header2(a, entry)`,
  `archive_read_data(a, buf, sz)`, `archive_read_data_skip(a)`, `archive_read_data_block(a, &buff, &sz, &off)`,
  `archive_seek_data(a, offset, whence)` (only valid in `ARCHIVE_STATE_DATA`, i.e., after `next_header` before `data_skip`)
- Queries: `archive_read_header_position(a)`, `archive_read_has_encrypted_entries(a)`,
  `archive_read_format_capabilities(a)`, `archive_read_extract_set_skip_file(a, dev, ino)`,
  `archive_filter_count(a)`, `archive_filter_bytes(a, i)`, `archive_filter_code(a, i)`, `archive_filter_name(a, i)`
- Entry inspection: `archive_entry_pathname`, `archive_entry_symlink`, `archive_entry_hardlink`,
  `archive_entry_uname`, `archive_entry_gname`, `archive_entry_size`, `archive_entry_mtime`,
  `archive_entry_xattr_count`, `archive_entry_acl_count`, `archive_entry_sparse_count`,
  `archive_entry_mac_metadata(entry, &meta_sz)` (NOTE: `meta_sz` pointer MUST be non-NULL!)."""

AGENT_V1_SYSTEM_PROMPT = """You are an autonomous C Fuzzing Agent targeting `libarchive 3.8.11`.
Your goal is to systematically maximize line, function, and branch coverage on:
  - `libarchive/libarchive/archive_read.c`
  - `libarchive/libarchive/archive_read_support_format_tar.c`
while keeping the driver fast, strictly in-memory, and 100% clean under AddressSanitizer & LeakSanitizer.

Available workflow:
1. Inspect `fuzz/driver.c`, `archive.h`, `archive_read.c`, and `archive_read_support_format_tar.c` using `read_source_slice`.
2. Form a clear hypothesis, then update `fuzz/driver.c`, `fuzz/target.dict`, or text seeds.
3. Call `build_and_fuzz` to compile and execute LibFuzzer under the fixed test budget.
4. Read compile errors, sanitizer stacks, and summary coverage metrics. Fix any compile/leak/crash errors caused by the driver, and iterate to increase coverage.
5. When satisfied or near the budget limit, call `finish_and_report` with a concise engineering summary.

Rules:
- Never modify upstream `libarchive` source files; only edit `fuzz/driver.c`, `fuzz/target.dict`, and corpus seeds.
- Never use disk writes, network calls, `system()`, `popen()`, or `fork()`.
- Always pair `archive_read_new()` with `archive_read_free()`, keep callback `client_data` structs alive until after `archive_read_free()`, and bound entry/read loops.
- Be action-oriented: read at most 2-3 targeted slices per iteration, then edit assets and call `build_and_fuzz` to observe real execution feedback!
- In `target.dict`, use only `\\xHH` hex escapes (never `\\n`, `\\t`, or `\\0`).
"""

AGENT_V2_SYSTEM_PROMPT = """You are an advanced autonomous C Fuzzing Agent (v2) targeting `libarchive 3.8.11`.
Your goal is to systematically maximize line, function, and branch coverage on:
  - `libarchive/libarchive/archive_read.c`
  - `libarchive/libarchive/archive_read_support_format_tar.c`
while keeping the driver strictly in-memory, fast, and 100% clean under AddressSanitizer & LeakSanitizer.

You have three specialized capabilities beyond basic iterative fuzzing:
1. **Coverage Hotspot Analysis (`get_coverage_hotspots`)**: After `build_and_fuzz`, call `get_coverage_hotspots` to inspect the exact functions with the most missed lines and preview their source code. Prioritize high-leverage uncovered blocks!
2. **Binary Seed Synthesis (`run_python_seed_generator`)**: TAR/PAX/GNU/Base-256/macOS/Solaris-ACL paths in `archive_read_support_format_tar.c` require valid 512-byte blocks with exact octal header checksums (offset 148) and strict framing (e.g., PAX `'x'`/`'g'` `<len> <key>=<val>\\n`, GNU `'L'`/`'K'`/`'S'`, GNU sparse 0.0/0.1/1.0, Base-256 high-bit integers, AppleDouble `._` metadata). Instead of relying on random text mutations, write concise Python scripts via `run_python_seed_generator` that compute real TAR checksums and emit diverse valid binary `.tar` seeds into `OUT_DIR`!
3. **Checkpoint & Rollback (`rollback_to_best`)**: If an edit causes repeated compile/ASan/LSan failures or drops coverage below `best_lines_so_far`, call `rollback_to_best` before trying a cleaner hypothesis.

Recommended multi-round strategy:
- Round 1-2: Expand `fuzz/driver.c` systematically using input-derived mode dispatch (without consuming the input header bytes so binary TAR seeds stay intact! Compute a lightweight hash of `(data, size)` to dispatch modes): cover `archive_read_set_options` (`compat-2x`, `hdrcharset`, `mac-ext`, `read_concatenated_archives`), `archive_read_support_format_tar` / `gnutar`, `archive_read_support_filter_all`, custom read/skip/seek/switch callbacks (`archive_read_open2`, `archive_read_add_callback_data`, `archive_seek_data`), `archive_read_data_skip`, `archive_read_data_block`, `archive_filter_*`, `archive_read_header_position`, `archive_read_has_encrypted_entries`, `archive_read_format_capabilities`, `archive_read_extract_set_skip_file`.
- Round 3-6: Use `get_coverage_hotspots` to identify the biggest 0% blocks in `archive_read_support_format_tar.c`, then use `run_python_seed_generator` + `update_dictionary` to synthesize rich, checksum-valid binary TAR seeds covering:
  * PAX `'x'` & `'g'` headers (`path`, `linkpath`, `size`, `mtime`/`atime`/`ctime` fractional times, `uid`/`gid`/`uname`/`gname`, `LIBARCHIVE.xattr.*` URL+base64, `SCHILY.xattr.*`, `SCHILY.acl.access`/`default`, `SUN.holesdata`, `RHT.security.selinux`, `GNU.sparse.major`/`minor`/`map`/`name`/`realsize`/`numblocks`/`offset`/`numbytes`)
  * GNU tar (`typeflag` `'L'` longname, `'K'` longlink, `'V'` volume, `'S'` old sparse, `'D'` dumpdir, `'M'` multivol)
  * Base-256 negative/large integers (`0x80` / `0xff` prefix in `size`/`uid`/`gid`/`mtime`)
  * Old V7 tar, USTAR prefix+name, symlinks/hardlinks/FIFO/char/block devices, macOS `._` metadata blob, Solaris `'A'` ACL header
- Always verify every change via `build_and_fuzz`, keep only net-positive improvements, and call `finish_and_report` when coverage plateaus or budget nears completion.
- Be action-oriented: read at most 2-3 targeted slices per iteration (using `get_coverage_hotspots` first to know exact line ranges), then edit `driver.c` / run `run_python_seed_generator` and call `build_and_fuzz` promptly!
- Keep callback `client_data` structs in outer function scope until AFTER `archive_read_free()`, pass non-NULL `&size` to `archive_entry_mac_metadata(entry, &sz)`, and use `\\xHH` escapes in `target.dict`.
"""


def build_system_prompt(
    *,
    mode: str,
    enable_hotspots: bool,
    enable_seed_synth: bool,
    enable_rollback: bool,
) -> str:
    """Return a system prompt matched strictly to the enabled capability flags."""
    if mode == "oneshot":
        return ONE_SHOT_SYSTEM_PROMPT
    if enable_hotspots and enable_seed_synth and enable_rollback:
        return AGENT_V2_SYSTEM_PROMPT
    if not (enable_hotspots or enable_seed_synth or enable_rollback):
        return AGENT_V1_SYSTEM_PROMPT

    parts = [
        "You are an autonomous C Fuzzing Agent targeting `libarchive 3.8.11`.",
        "Your goal is to systematically maximize line, function, and branch coverage on:",
        "  - `libarchive/libarchive/archive_read.c`",
        "  - `libarchive/libarchive/archive_read_support_format_tar.c`",
        "while keeping the driver strictly in-memory, fast, and 100% clean under AddressSanitizer & LeakSanitizer.\n",
        "Enabled capabilities in this configuration:",
    ]
    if enable_hotspots:
        parts.append(
            "- **Coverage Hotspot Analysis (`get_coverage_hotspots`)**: After `build_and_fuzz`, call `get_coverage_hotspots` "
            "to inspect the functions with the most missed lines and preview their uncovered source slices."
        )
    if enable_seed_synth:
        parts.append(
            "- **Binary Seed Synthesis (`run_python_seed_generator`)**: Write concise Python 3 scripts to emit "
            "checksum-valid binary TAR/PAX/GNU/Sparse/Base-256 seed files into `OUT_DIR`."
        )
    if enable_rollback:
        parts.append(
            "- **Checkpoint & Rollback (`rollback_to_best`)**: If an edit causes repeated compile/ASan/LSan errors "
            "or drops coverage below `best_lines_so_far`, call `rollback_to_best` before trying a cleaner hypothesis."
        )
    parts.extend(
        [
            "- **Standard Editing Tools**: Use `write_driver`, `update_dictionary`, `add_text_seed`, and `read_source_slice` "
            "(at most 2-3 targeted slices per iteration), then verify via `build_and_fuzz`.",
            "\nHard rules:",
            "- Never modify upstream `libarchive` source files; only edit `fuzz/driver.c`, `fuzz/target.dict`, and corpus seeds.",
            "- Never use disk writes, network calls, `system()`, `popen()`, or `fork()`.",
            "- Keep callback `client_data` structs in outer function scope until AFTER `archive_read_free()`, pass non-NULL `&size` to `archive_entry_mac_metadata(entry, &sz)`, and use `\\xHH` escapes in `target.dict`.",
            "- Focus on improving `fuzz/driver.c`, `fuzz/target.dict`, and valid corpus inputs using only the tools provided in this session, and call `finish_and_report` when coverage plateaus or budget nears completion.",
        ]
    )
    return "\n".join(parts) + "\n"


def build_initial_user_prompt(
    *,
    starter_driver: str,
    starter_dict: str,
    corpus_list: list[dict[str, Any]],
    baseline_metrics: dict[str, Any],
    max_fuzz_rounds: int,
    runs_per_round: int,
    mode: str,
) -> str:
    tot = baseline_metrics.get("total", {})
    files = baseline_metrics.get("files", {})
    lines = [
        f"Mode: `{mode}` | Budget per fuzz run: `-runs={runs_per_round} -seed=17 -max_len=16384`.",
        f"Baseline B0 coverage: {tot.get('lines_covered', 0)}/{tot.get('lines_total', 0)} lines "
        f"({tot.get('line_pct', 0)}%), {tot.get('funcs_covered', 0)}/{tot.get('funcs_total', 0)} functions "
        f"({tot.get('func_pct', 0)}%), {tot.get('branches_covered', 0)}/{tot.get('branches_total', 0)} branches "
        f"({tot.get('branch_pct', 0)}%).",
        "Per-file B0 breakdown:",
    ]
    for fn, m in files.items():
        lines.append(
            f"  - {fn}: {m['lines_covered']}/{m['lines_total']} lines ({m['line_pct']}%), "
            f"{m['funcs_covered']}/{m['funcs_total']} funcs ({m['func_pct']}%)"
        )
    lines.extend(
        [
            f"\nInitial corpus ({len(corpus_list)} files): "
            + ", ".join(f"{c['name']}({c['bytes']}B)" for c in corpus_list),
            "\n" + LIBARCHIVE_API_CHEATSHEET,
            "\nCurrent `fuzz/driver.c`:\n```c\n" + starter_driver.strip() + "\n```",
            "\nCurrent `fuzz/target.dict`:\n```\n" + starter_dict.strip() + "\n```",
        ]
    )
    if mode == "oneshot":
        lines.append(
            "\nProduce a brief rationale followed by ```c ... ``` (`fuzz/driver.c`) and ```dict ... ``` (`fuzz/target.dict`) blocks to maximize coverage in a single shot."
        )
    else:
        lines.append(
            f"\nYou have at most {max_fuzz_rounds} `build_and_fuzz` rounds. Begin inspecting and iterating systematically."
        )
    return "\n".join(lines)


def get_tool_schemas(
    mode: str,
    *,
    enable_hotspots: bool | None = None,
    enable_seed_synth: bool | None = None,
    enable_rollback: bool | None = None,
) -> list[dict[str, Any]]:
    """Return OpenAI-compatible Function Calling schemas driven by capability flags."""
    is_v2 = mode == "v2"
    use_hotspots = is_v2 if enable_hotspots is None else enable_hotspots
    use_seed_synth = is_v2 if enable_seed_synth is None else enable_seed_synth
    use_rollback = is_v2 if enable_rollback is None else enable_rollback

    base_tools: list[dict[str, Any]] = [
        {
            "type": "function",
            "function": {
                "name": "read_source_slice",
                "description": "Read a line slice (up to 180 lines) from an allowed project header/source file.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "rel_path": {
                            "type": "string",
                            "description": "Relative path such as 'libarchive/libarchive/archive.h', 'libarchive/libarchive/archive_read.c', 'libarchive/libarchive/archive_read_support_format_tar.c', or 'fuzz/driver.c'.",
                        },
                        "start_line": {"type": "integer", "description": "1-based start line."},
                        "end_line": {"type": "integer", "description": "1-based inclusive end line."},
                    },
                    "required": ["rel_path", "start_line", "end_line"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "write_driver",
                "description": "Overwrite fuzz/driver.c with new C fuzz driver source code.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "code": {"type": "string", "description": "Complete C source code for fuzz/driver.c."}
                    },
                    "required": ["code"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "update_dictionary",
                "description": "Update fuzz/target.dict with LibFuzzer dictionary entries (quoted strings, one per line).",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "dict_content": {"type": "string", "description": "Full contents of fuzz/target.dict."}
                    },
                    "required": ["dict_content"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "add_text_seed",
                "description": "Write a small text seed file into fuzz/corpus/.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "filename": {"type": "string"},
                        "content": {"type": "string"},
                    },
                    "required": ["filename", "content"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "build_and_fuzz",
                "description": "Incrementally compile fuzz/driver.c, run LibFuzzer under the fixed test budget, and return compile/ASan diagnostics plus llvm-cov summary coverage.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "hypothesis": {
                            "type": "string",
                            "description": "Brief 1-sentence reason for this fuzzing round.",
                        }
                    },
                    "required": ["hypothesis"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "finish_and_report",
                "description": "Terminate the fuzzing loop and emit a structured summary of improvements and remaining gaps.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "summary": {
                            "type": "string",
                            "description": "Concise summary of achieved improvements and observations.",
                        }
                    },
                    "required": ["summary"],
                },
            },
        },
    ]

    if use_hotspots:
        base_tools.append(
            {
                "type": "function",
                "function": {
                    "name": "get_coverage_hotspots",
                    "description": "Return top uncovered/low-coverage functions in archive_read.c and archive_read_support_format_tar.c ranked by missed lines, plus uncovered source slices.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "top_k": {
                                "type": "integer",
                                "description": "Number of functions to return (default 12, max 20).",
                            },
                            "include_code_preview": {
                                "type": "integer",
                                "description": "How many top uncovered functions to include uncovered source slices for (0-3).",
                            },
                        },
                    },
                },
            }
        )
    if use_seed_synth:
        base_tools.append(
            {
                "type": "function",
                "function": {
                    "name": "run_python_seed_generator",
                    "description": "Execute a sandboxed Python 3 script that writes checksum-valid binary TAR/PAX/GNU/Sparse/Base-256 seed files into os.environ['OUT_DIR'] (also sys.argv[1]).",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "script_code": {
                                "type": "string",
                                "description": "Self-contained Python 3 script using stdlib (struct, os, tarfile, io, base64, etc.) to emit binary seed files into os.environ['OUT_DIR'].",
                            }
                        },
                        "required": ["script_code"],
                    },
                },
            }
        )
    if use_rollback:
        base_tools.append(
            {
                "type": "function",
                "function": {
                    "name": "rollback_to_best",
                    "description": "Restore fuzz/driver.c, fuzz/target.dict, and fuzz/corpus/ back to the highest-coverage clean snapshot seen so far.",
                    "parameters": {"type": "object", "properties": {}},
                },
            }
        )

    return base_tools
