# DeepSeek FuzzAgent

**English** | [简体中文](README_zh.md)

An autonomous, feedback-driven fuzzing agent powered by **DeepSeek** (`deepseek-chat`, OpenAI-compatible Function Calling API) targeting unmodified **`libarchive 3.8.11`** (`archive_read.c` & `archive_read_support_format_tar.c`).

## 1. Interactive Web Demo (GitHub Pages / Offline)

A clean editorial-style bilingual (**中文 / EN**) interactive demo is bundled under [`docs/`](docs/):

- **Live demo**: [https://night-da.github.io/deepseek-fuzz-agent](https://night-da.github.io/deepseek-fuzz-agent) (auto-deployed from [`docs/`](docs/) via GitHub Actions).
- **Local preview**: open [`docs/index.html`](docs/index.html) directly in any browser (zero backend / zero CORS issues; data is exported from `results/` into [`docs/data.js`](docs/data.js) via `python3 scripts/export_demo_data.py`).
- **Included modules**: interactive 5-stage architecture diagram, 5-group controlled benchmark & ablation dashboard, round-by-round trajectory replay (`Agent v2`, `v2 -Seed`, `Agent v1`, `One-Shot / k=5`, `Pilot Over-Read`), Magma-style 6-bug blind evaluation matrix, and driver/dictionary/75-seed corpus explorer.

## 2. Key Experimental Results (`-runs=20000 -seed=17 -max_len=16384`)

| Group | Lines (/3,656) | Line % | Funcs (/111) | Branch % | Blind Bugs | Tokens (Cache) | API Time |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **B0** (Baseline) | 1,046 | 28.61% | 52 | 21.53% | 0 / 6 | 0 | < 1s |
| **One-Shot** (`n=1`) | 0 (err) | 0.00% | 0 | 0.00% | 0 / 6 | 5.6k (25%) | 9.5s |
| **Agent v1** | 1,238 | 33.86% | 66 | 26.28% | 1 / 6 | 2.20M (89%) | 262.8s |
| **Agent v2 (-Seed)** | 2,118 | 57.93% | 84 | 49.45% | 2 / 6 | 1.53M (92%) | 145.2s |
| **Agent v2** (Full) | **2,771** | **75.79%** | **108** | **66.01%** | **5 / 6** | **1.51M (93%)** | **130.9s** |

- **Pass@5 (`One-Shot k=5`)**: 4/5 compiled; Best@5 = `1,335` lines (`36.52%`, valid mean `1,189.5`).
- **Ablation & Blind Bugs**: Hotspots + rollback (`v2 -Seed`) lift `v1` from `33.86% → 57.93%` (`BUG-02`, `BUG-04`); Python binary seed synthesis (`v2`) adds `+17.86 pp` to `75.79%` and unlocks `BUG-03`, `BUG-05`, `BUG-06`.
- **Boundary**: Fixed `20,000`-run budget (Ubuntu 24.04 WSL2, Clang/LLVM 18) on unmodified `libarchive 3.8.11`; the 6 Magma bugs are evaluated offline in a separate instrumented build.

## 3. Architecture & Ownership Boundary

The agent executes an explicit five-stage closed loop:
`Context Acquisition` → `DeepSeek Planning & Asset Synthesis` → `0.22s Incremental Build & Sandboxed LibFuzzer` → `Feedback Parsing / llvm-cov Hotspots / Auto-Rollback` → `Termination & Magma Blind Eval`.

- **Reused**: DeepSeek Chat API (`deepseek-chat`), upstream `libarchive 3.8.11` source & starter CMake/LibFuzzer harness, Clang/LLVM 18 (`LibFuzzer`, `ASan/LSan`, `llvm-cov`).
- **Original Work**: Zero-dependency DeepSeek client & cache tracker (`agent/llm_client.py`), 5-stage state machine & per-round read-budget guard (`agent/runner.py`), incremental link bridge & ASan/llvm-cov hotspot parser (`tools/fuzz_env.py`, `tools/coverage_parser.py`), AST-allowlisted Python binary seed synthesizer (`tools/seed_sandbox.py`), Magma-style 6-bug offline blind benchmark (`benchmarks/`), reproducible CLI (`scripts/`), deterministic unit tests (`tests/`), and bilingual static showcase (`docs/`).

## 4. Quick Start

```bash
# 1. Offline result replay (NO API key, NO third-party packages, NO Clang build required)
python3 scripts/run_demo.py --mode offline-replay

# 2. Configure DeepSeek API key for live runs (never commit .env!)
cp .env.example .env
# Edit .env and set DEEPSEEK_API_KEY=...

# 3. Point to the clean extracted libarchive 3.8.11 fuzz starter harness (Linux/WSL2 + Clang/LLVM 18)
export FUZZ_TEMPLATE_DIR=/path/to/fuzz-libarchive
# Optional: export FUZZ_WORK_BASE=/path/to/workspaces

# 4. Run live Agent v2 iteration on libarchive
python3 scripts/run_demo.py --mode v2 --max-rounds 8 --runs 20000

# 4b. Optional ablations: v2 (-Seed) single-factor & One-Shot (k=5) Pass@k
python3 scripts/run_experiment.py --mode v2 --no-seed-synth --run-name v2_no_seedgen
python3 scripts/run_experiment.py --mode oneshot --trials 5 --run-name oneshot_k5

# 5. Run offline 6-bug Magma blind evaluation across all groups
python3 scripts/run_experiment.py --mode eval-bugs --runs 20000 --seed 17 --max-len 16384

# 6. Regenerate web demo data bundle from results/
python3 scripts/export_demo_data.py

# 7. Install dev tools & run local checks (mirrors GitHub Actions CI)
python3 -m pip install -e ".[dev]"
ruff check .
ruff format --check .
pytest -p no:cacheprovider
```

## 5. License

This repository's original source code, evaluation harness, and static web demo are released under the [MIT License](LICENSE).
