# DeepSeek FuzzAgent

[English](README.md) | **简体中文**

面向未修改开源归档库 **`libarchive 3.8.11`**（核心目标：`archive_read.c` 与 `archive_read_support_format_tar.c`）的自主反馈驱动模糊测试智能体，基于 **DeepSeek**（`deepseek-chat`，OpenAI 兼容 Function Calling 接口）构建。

## 1. 交互式演示页（GitHub Pages / 本地离线）

仓库 [`docs/`](docs/) 目录下内置了中英双语（**中文 / EN**）静态交互演示站：

- **在线访问**：[https://night-da.github.io/deepseek-fuzz-agent](https://night-da.github.io/deepseek-fuzz-agent)（由 GitHub Actions 自动部署自 [`docs/`](docs/)）。
- **本地预览**：直接用浏览器打开 [`docs/index.html`](docs/index.html) 即可查看（零后端、无跨域限制；数据由 `python3 scripts/export_demo_data.py` 从 `results/` 导出并脱敏至 [`docs/data.js`](docs/data.js)）。
- **包含模块**：五阶段闭环架构图、五组受控对照与单因素消融看板、逐轮轨迹回放（`Agent v2`、`v2 -Seed`、`Agent v1`、`One-Shot / k=5`、`Pilot Over-Read`）、Magma 风格 6 缺陷离线盲测矩阵，以及最终生成的驱动源码、字典与 75 种子语料浏览器。

## 2. 核心实验结果（`-runs=20000 -seed=17 -max_len=16384`）

| 实验组别 | 覆盖行（/3,656） | 行覆盖率 | 函数（/111） | 分支覆盖 | 盲测缺陷 | Token（缓存） | 耗时 |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **B0**（基线） | 1,046 | 28.61% | 52 | 21.53% | 0 / 6 | 0 | < 1s |
| **One-Shot**（`n=1`） | 0（失败） | 0.00% | 0 | 0.00% | 0 / 6 | 5.6k (25%) | 9.5s |
| **Agent v1** | 1,238 | 33.86% | 66 | 26.28% | 1 / 6 | 2.20M (89%) | 262.8s |
| **Agent v2 (-Seed)** | 2,118 | 57.93% | 84 | 49.45% | 2 / 6 | 1.53M (92%) | 145.2s |
| **Agent v2**（完整） | **2,771** | **75.79%** | **108** | **66.01%** | **5 / 6** | **1.51M (93%)** | **130.9s** |

- **Pass@5（`One-Shot k=5`）**：4/5 编译通过，Best@5 为 `1,335` 行（`36.52%`，有效均值 `1,189.5`）。
- **消融与缺陷检出**：热点定位 + 回滚（`v2 -Seed`）将 `v1` 从 `33.86%` 提升至 `57.93%`（检出 `BUG-02`、`BUG-04`）；Python 种子合成（`v2`）进一步提至 `75.79%`，并解锁 `BUG-03`、`BUG-05`、`BUG-06`。
- **测量边界**：固定 20,000 次预算（Ubuntu 24.04 WSL2、Clang/LLVM 18），全程面向未修改的官方 `libarchive 3.8.11` 迭代；6 个 Magma 风格缺陷仅在独立离线评测二进制中注入。

## 3. 架构与复用边界

系统采用显式五阶段状态机闭环：
`上下文加载` → `DeepSeek 规划与资产生成` → `0.22s 增量编译与沙箱 LibFuzzer 执行` → `反馈解析 / llvm-cov 热点定位 / 自动回滚` → `终止归档与 Magma 离线盲测`。

- **复用内容**：DeepSeek Chat API（`deepseek-chat`）、官方 `libarchive 3.8.11` 源码与初始 CMake/LibFuzzer Harness、Clang/LLVM 18 工具链（LibFuzzer、ASan/LSan、`llvm-cov`）。
- **本人工作**：零第三方依赖 DeepSeek 客户端与缓存统计器（`agent/llm_client.py`）、五阶段状态机与单轮读限守卫（`agent/runner.py`）、增量链接桥接与 ASan/`llvm-cov` 热点解析器（`tools/fuzz_env.py`、`tools/coverage_parser.py`）、AST 白名单受控 Python 二进制种子合成沙箱（`tools/seed_sandbox.py`）、Magma 风格 6 缺陷离线盲测框架（`benchmarks/`）、一键复现脚本（`scripts/`）、单元测试（`tests/`）及双语静态演示站（`docs/`）。

## 4. 快速开始与验证

```bash
# 1. 离线回放已归档实验结果（无需 API Key，无需安装 Clang/libarchive）
python3 scripts/run_demo.py --mode offline-replay

# 2. 配置 DeepSeek API Key（切勿提交 .env）
cp .env.example .env
# 编辑 .env 并填入 DEEPSEEK_API_KEY=...

# 3. 指向干净解压后的 libarchive 3.8.11 初始 fuzz 模板目录（Linux/WSL2 + Clang/LLVM 18）
export FUZZ_TEMPLATE_DIR=/path/to/fuzz-libarchive
# 可选：export FUZZ_WORK_BASE=/path/to/workspaces

# 4. 运行实机 Agent v2 迭代
python3 scripts/run_demo.py --mode v2 --max-rounds 8 --runs 20000

# 4b. 可选消融实验：v2 (-Seed) 单因素消融与 One-Shot (k=5) Pass@k
python3 scripts/run_experiment.py --mode v2 --no-seed-synth --run-name v2_no_seedgen
python3 scripts/run_experiment.py --mode oneshot --trials 5 --run-name oneshot_k5

# 5. 对五组产物运行 Magma 风格 6 缺陷离线盲测
python3 scripts/run_experiment.py --mode eval-bugs --runs 20000 --seed 17 --max-len 16384

# 6. 从 results/ 重新导出脱敏后的演示站数据
python3 scripts/export_demo_data.py

# 7. 安装开发工具并运行本地检查（与 GitHub Actions CI 保持一致）
python3 -m pip install -e ".[dev]"
ruff check .
ruff format --check .
pytest -p no:cacheprovider
```

## 5. 许可证

本仓库自研源码、离线盲测框架及交互演示页均基于 [MIT License](LICENSE) 开源发布。
