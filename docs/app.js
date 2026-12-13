/* ==========================================================================
   DeepSeek FuzzAgent · Interactive Demo Application (Zero External Deps)
   Reads 100% real experimental data from window.DEMO_DATA (docs/data.js)
   ========================================================================== */

(() => {
  "use strict";

  const DATA = window.DEMO_DATA;
  if (!DATA) {
    document.body.innerHTML = "<p style='padding:32px;font-family:sans-serif'>Failed to load docs/data.js.</p>";
    return;
  }

  const STATE = {
    lang: "zh",
    archIdx: 0,
    metric: "lines",
    trajGroup: "v2",
    trajRoundIdx: 8,
    playTimer: null,
    selectedBugId: "BUG-04",
    artifactTab: "v2_driver",
    corpusCategory: "all",
    corpusQuery: "",
  };

  const I18N = {
    zh: {
      nav_arch: "架构闭环",
      nav_bench: "全景对比",
      nav_traj: "轨迹回放",
      nav_bugs: "盲测缺陷",
      nav_art: "代码与语料",
      hero_eyebrow: "覆盖率引导模糊测试 · 交互式实验演示",
      hero_title: "面向 C 语言归档库的自主模糊测试 Agent",
      hero_lead:
        "基于 DeepSeek Function Calling 构建显式五阶段反馈闭环，对未修改的 <code>libarchive 3.8.11</code> 开展同预算（20,000 次 / seed=17）自动化测试，通过五组对照消融（含 One-Shot k=5 与去种子合成单因素消融）及 6 缺陷 Magma 盲测全面评估其覆盖与检出边界。",
      arch_title: "五阶段自主测试闭环与复用边界",
      arch_desc: "点击下方任意阶段节点，查看对应源码模块、工具接口、设计考量及 “复用 vs 自研” 边界。",
      badge_reused: "复用部分",
      badge_original: "本人工作",
      boundary_reused_text:
        "DeepSeek Chat API（OpenAI 兼容接口）、官方 libarchive 3.8.11 源码与初始 CMake/LibFuzzer Harness、Clang/LLVM 18 工具链（LibFuzzer、ASan/LSan、llvm-cov）。",
      boundary_original_text:
        "零依赖 DeepSeek 客户端与 Token 熔断统计（agent/llm_client.py）、五阶段状态机与单轮读限护栏（agent/runner.py）、0.22s 增量链接与 ASan 解析（tools/fuzz_env.py）、llvm-cov 零覆盖块解析（tools/coverage_parser.py）、AST 白名单二进制种子沙箱（tools/seed_sandbox.py）、自动回滚与 6 缺陷 Magma 盲测框架（benchmarks/）。",
      bench_title: "五组同预算受控实验与单因素消融对比",
      bench_desc:
        "在完全相同的目标源码与 20,000 次执行预算下，对比基线 B0、无反馈消融（One-Shot）、基础闭环（v1）、去种子合成消融（v2 -Seed）与完整版（Agent v2）。",
      perfile_title: "分文件覆盖剖析（API vs 格式层）",
      perfile_note: "1,160 + 2,496 行",
      perfile_insight:
        "关键发现：v1 将 archive_read.c 提至 62.41% 但 tar.c 仅 20.59%；单因素消融 v2 (-Seed) 靠热点与回滚将 tar.c 拉升至 55.05%（+34.46 pp）；完整 Agent v2 叠加 Python 二进制种子后 tar.c 跃至 74.36%（55/56 函数），Token 反降 31%、耗时减半。",
      bench_left_insight:
        "Pass@5 消融补充：对 One-Shot 独立补测 5 次（k=5），4/5 通过编译，Best@5 为 1,335 行（36.52%，有效均值 1,189.5 行），验证无反馈单次生成既脆弱又存在显著覆盖上限。",
      traj_title: "逐轮执行轨迹交互回放",
      traj_desc:
        "切换不同实验组并逐步回放每轮的测试假设、工具调用、编译/ASan 自主自愈过程与覆盖率跃升曲线（点击曲线节点可直达该轮）。",
      btn_prev: "上一轮",
      btn_play: "自动播放",
      btn_pause: "暂停播放",
      btn_next: "下一轮",
      bugs_title: "Magma 风格 6 缺陷离线盲测矩阵",
      bugs_desc:
        "所有 Agent 均在未修改的官方源码上迭代；实验结束后，在独立注入 6 个分层探针缺陷的评测构建上同预算盲测。点击任意行查看触发详情。",
      limit_label: "真实局限案例 · 高覆盖 ≠ 100% 缺陷发现",
      limit_text:
        "Agent v2 在 20,000 次预算下实现了 97.30% 函数覆盖（108/111）并命中了全部 Tier-2 API 缺陷与 Tier-3 深层 PAX/GNU/Base-256 缺陷（5/6），但仍漏检了 Tier-1 的 BUG-01（无末尾斜杠的传统 USTAR 155B prefix 拼接路径）：原因在于其 Python 种子合成器优先使用现代 PAX/GNU 长路径扩展，未专门覆盖旧版 USTAR prefix 切分边界。",
      art_title: "生成驱动源码、字典与 75 种子语料浏览器",
      art_desc:
        "直接查阅各实验组最终产出的 C 驱动源码（B0 30 行 → v1 209 行 → v2 (-Seed) 218 行 → v2 401 行）、56 项字典与 Agent v2 自主合成的 75 个二进制 TAR 种子。",
      btn_copy: "复制代码",
      btn_copied: "已复制",
      btn_copy_short: "复制",
      footer_sub:
        "全部实验数据由 scripts/export_demo_data.py 从真实运行日志自动导出，支持 GitHub Pages 与本地离线浏览。",
      footer_copyright: "© 2026 DeepSeek FuzzAgent Contributors · 基于 MIT License 开源发布",
      kpi_line: "最终行覆盖率（Agent v2）",
      kpi_func: "函数覆盖率（Agent v2）",
      kpi_bugs: "Magma 盲测缺陷检出",
      kpi_eff: "Token 降幅（较 v1）",
      loop_banner: "闭环反馈：阶段 4 将编译错误 / ASan 栈 / llvm-cov 热点持续送回阶段 2，直至收敛或达预算上限",
      tab_lines: "行覆盖率",
      tab_funcs: "函数覆盖率",
      tab_branches: "分支覆盖率",
      tab_cost: "耗时与 Token",
      th_group: "实验组别",
      th_lines: "覆盖行 / 3,656",
      th_funcs: "函数 / 111",
      th_branches: "分支覆盖",
      th_bugs: "盲测缺陷",
      th_tokens: "总 Token（缓存命中）",
      th_latency: "API 耗时",
      th_status: "构建/运行",
      pass: "通过",
      compile_fail: "编译失败",
      asan_fail: "ASan 崩溃",
      triggered: "触发",
      missed: "未触发",
      search_placeholder: "按文件名搜索 75 个二进制种子...",
    },
    en: {
      nav_arch: "Architecture",
      nav_bench: "Benchmark",
      nav_traj: "Trajectory",
      nav_bugs: "Blind Bugs",
      nav_art: "Code & Seeds",
      hero_eyebrow: "Coverage-Guided Fuzzing · Interactive Benchmark",
      hero_title: "Autonomous Fuzzing Agent for C Archive Libraries",
      hero_lead:
        "An explicit five-stage feedback loop powered by DeepSeek Function Calling targeting unmodified <code>libarchive 3.8.11</code> under a fixed budget (20,000 runs / seed=17), evaluated across five controlled configurations (including single-factor & Pass@5 ablations) and a 6-bug Magma-style blind benchmark.",
      arch_title: "Five-Stage Closed Loop & Reused vs. Original Boundary",
      arch_desc: "Select any stage below to inspect its repository modules, tool interfaces, engineering rationale, and ownership boundary.",
      badge_reused: "Reused Components",
      badge_original: "Original Engineering Work",
      boundary_reused_text:
        "DeepSeek Chat API (OpenAI-compatible), upstream libarchive 3.8.11 source and starter CMake/LibFuzzer harness, Clang/LLVM 18 toolchain (LibFuzzer, ASan/LSan, llvm-cov).",
      boundary_original_text:
        "Zero-dependency DeepSeek client with token circuit breaker (agent/llm_client.py), five-stage state machine & read-budget guard (agent/runner.py), 0.22s incremental linking & ASan parser (tools/fuzz_env.py), llvm-cov uncovered-slice extractor (tools/coverage_parser.py), AST-allowlisted Python binary seed sandbox (tools/seed_sandbox.py), auto-rollback snapshots, and Magma-style 6-bug blind benchmark (benchmarks/).",
      bench_title: "Five-Group Controlled Benchmark & Single-Factor Ablation",
      bench_desc:
        "Identical target code and 20,000-run budget comparing Starter B0, One-Shot (no-feedback ablation), Agent v1 (basic loop), v2 (-Seed) (hotspots + rollback only), and full Agent v2.",
      perfile_title: "Per-File Breakdown (API vs. Format)",
      perfile_note: "1,160 + 2,496 lines",
      perfile_insight:
        "Key insight: Agent v1 raised archive_read.c to 62.41% while tar.c stayed at 20.59%. Isolating hotspots + rollback in v2 (-Seed) lifted tar.c to 55.05% (+34.46 pp), and adding Python binary seed synthesis in full Agent v2 reached 74.36% (55/56 functions) while cutting tokens by 31%.",
      bench_left_insight:
        "Pass@5 check: across 5 independent One-Shot trials (k=5), 4/5 compiled and Best@5 reached only 1,335 lines (36.52%, valid mean 1,189.5), confirming both fragility and a sharp no-feedback ceiling.",
      traj_title: "Interactive Round-by-Round Trajectory Replay",
      traj_desc:
        "Switch experiment groups and step through each round's hypothesis, tool invocations, compiler/ASan self-healing, and live coverage progression (click any point on the chart to jump).",
      btn_prev: "Prev",
      btn_play: "Auto-Play",
      btn_pause: "Pause",
      btn_next: "Next",
      bugs_title: "Magma-Style 6-Bug Offline Blind Evaluation Matrix",
      bugs_desc:
        "Agents iterate strictly on unmodified libarchive 3.8.11. Final assets are then evaluated completely blind against a separate canary-instrumented build under the same 20,000-run budget. Click any bug row for details.",
      limit_label: "Honest Limitation Case · High Coverage ≠ 100% Defect Detection",
      limit_text:
        "Despite reaching 97.30% function coverage (108/111) and triggering 5/6 blind bugs (all Tier-2 API and Tier-3 PAX/GNU/Base-256 bugs), Agent v2 missed Tier-1 BUG-01 (legacy USTAR 155-byte prefix join without trailing '/'): its Python seed scripts prioritized modern PAX/GNU long-path headers over legacy USTAR prefix splitting.",
      art_title: "Generated Driver Source, Dictionary & 75-Seed Explorer",
      art_desc:
        "Inspect the final C fuzz drivers (B0 30 lines → v1 209 lines → v2 (-Seed) 218 lines → v2 401 lines), 56-entry dictionary, and all 75 binary TAR seeds synthesized autonomously by Agent v2.",
      btn_copy: "Copy Code",
      btn_copied: "Copied",
      btn_copy_short: "Copy",
      footer_sub:
        "100% real benchmark data exported from verified logs via scripts/export_demo_data.py. Works on GitHub Pages and offline.",
      footer_copyright: "© 2026 DeepSeek FuzzAgent Contributors · Released under the MIT License",
      kpi_line: "Final Line Coverage (Agent v2)",
      kpi_func: "Function Coverage (Agent v2)",
      kpi_bugs: "Magma Blind Bugs Triggered",
      kpi_eff: "Token Reduction vs. v1",
      loop_banner: "Closed Feedback Loop: Stage 4 routes compiler diagnostics, ASan stacks, and llvm-cov hotspots back to Stage 2 until convergence or budget limit.",
      tab_lines: "Line Coverage",
      tab_funcs: "Function Coverage",
      tab_branches: "Branch Coverage",
      tab_cost: "Latency & Tokens",
      th_group: "Group",
      th_lines: "Lines / 3,656",
      th_funcs: "Funcs / 111",
      th_branches: "Branch %",
      th_bugs: "Blind Bugs",
      th_tokens: "Total Tokens (Cached)",
      th_latency: "API Time",
      th_status: "Status",
      pass: "Pass",
      compile_fail: "Compile Err",
      asan_fail: "ASan Crash",
      triggered: "Triggered",
      missed: "Missed",
      search_placeholder: "Filter 75 binary seeds by filename...",
    },
  };

  const ARCH_STAGES = [
    {
      num: "01",
      title_zh: "隔离初始化与上下文加载",
      title_en: "Isolated Init & Context Loading",
      sub_zh: "克隆干净工作区、跑 B0 基线并注入精简 API 速查表",
      sub_en: "Clone clean workspace, measure B0 baseline & inject compact API reference",
      desc_zh:
        "在 WSL2 独立目录克隆初始 fuzz/ 与只读符号链接的 libarchive 源码，先测第 0 轮 B0 基线（1,046 行）。向 DeepSeek 提供当前 driver.c、target.dict、语料清单及共享 API 速查表，并针对首轮试跑暴露的“过度读源码僵局”启用单轮最多 3 次 read_source_slice 的读限护栏。",
      desc_en:
        "Clones an isolated fuzz/ workspace with symlinked read-only libarchive source, measures Round 0 B0 baseline (1,046 lines), and provides starter driver/dict/corpus plus a shared API cheat sheet. Enforces a 3-slice per-round read budget to prevent the over-reading paralysis observed in our pilot run.",
      highlights_zh: [
        "只读符号链接隔离官方 libarchive 源码，全过程不修改被测目标库",
        "max_reads_per_round = 3 配合精简 API 速查表消除盲目读源码停滞",
      ],
      highlights_en: [
        "Read-only symlinks keep upstream libarchive 3.8.11 strictly unmodified",
        "max_reads_per_round = 3 plus API cheat sheet prevents over-reading stalls",
      ],
      io_zh: "输入：初始模板与 B0 驱动 → 输出：干净工作区与 1,046 行基线快照",
      io_en: "Input: starter template + B0 driver → Output: clean workspace + 1,046-line baseline",
      files: ["tools/fuzz_env.py", "agent/prompts.py", "agent/runner.py"],
      tools: ["read_source_slice"],
      v2_tools: [],
    },
    {
      num: "02",
      title_zh: "DeepSeek 策略规划与资产生成",
      title_en: "DeepSeek Planning & Asset Synthesis",
      sub_zh: "基于 Function Calling 自主规划驱动扩展、字典与二进制种子",
      sub_en: "Function-calling planning for C driver edits, dictionary & binary seeds",
      desc_zh:
        "使用零第三方依赖的 urllib 客户端直连 deepseek-chat 原生 Function Calling 接口，支持重试与 Token 熔断；Agent v2 开放受控 Python 种子合成器，批量生成校验和合法的 PAX/GNU/Sparse/Base-256 样本。",
      desc_en:
        "Connects directly to deepseek-chat Function Calling via a zero-dependency stdlib client with retry & token-cap circuit breaking. Agent v2 unlocks an AST-allowlisted, isolated-env Python seed synthesizer to compute valid octal TAR checksums and emit PAX/GNU/Sparse/Base-256 archives.",
      highlights_zh: [
        "Prompt 与 Tool Schema 按消融开关动态裁剪，杜绝禁用工具幻觉",
        "AST 白名单校验与最小化环境隔离，确保零 DEEPSEEK_API_KEY 泄漏",
      ],
      highlights_en: [
        "System prompt and tool schemas dynamically match enabled ablation flags",
        "AST allowlist and stripped env prevent DEEPSEEK_API_KEY leakage",
      ],
      io_zh: "输入：上下文与热点反馈 → 输出：新版 driver.c、字典与二进制种子",
      io_en: "Input: context + coverage hotspots → Output: driver.c, target.dict & .tar seeds",
      files: ["agent/llm_client.py", "tools/seed_sandbox.py"],
      tools: ["write_driver", "update_dictionary", "add_text_seed"],
      v2_tools: ["run_python_seed_generator"],
    },
    {
      num: "03",
      title_zh: "0.22s 增量编译与沙箱模糊测试",
      title_en: "0.22s Incremental Build & Sandboxed Fuzzing",
      sub_zh: "静态拦截危险调用、复用静态库秒级重编并运行 LibFuzzer",
      sub_en: "Static unsafe-call guard, fast relink against libarchive.a & LibFuzzer run",
      desc_zh:
        "写入 driver.c 前静态拦截 system/popen/fork/socket 等危险系统调用；复用预编译的插桩版 libarchive.a 实现 0.22 秒增量链接；在受控超时下执行固定预算（-runs=20000 -seed=17 -max_len=16384）并开启 ASan、LSan 与 llvm-cov 覆盖率采集。",
      desc_en:
        "Blocks unsafe host calls (system/popen/fork/socket) statically before writing driver.c; reuses prebuilt instrumented libarchive.a for 0.22s incremental linking; executes LibFuzzer under fixed budget (-runs=20000 -seed=17 -max_len=16384) with ASan, LSan, and llvm-cov profiling.",
      highlights_zh: [
        "写入驱动前静态扫描阻断 system/popen/fork/socket 等危险调用",
        "复用预编译插桩静态库 libarchive.a，单轮重编链接耗时仅 0.22 秒",
      ],
      highlights_en: [
        "Static guard blocks unsafe host syscalls before writing driver.c",
        "Reuses prebuilt instrumented libarchive.a for 0.22s incremental relinking",
      ],
      io_zh: "输入：测试驱动、字典与语料 → 输出：20,000 次运行覆盖剖面与日志",
      io_en: "Input: harness + dict + corpus → Output: 20k-run llvm-cov profile & logs",
      files: ["tools/fuzz_env.py"],
      tools: ["build_and_fuzz"],
      v2_tools: [],
    },
    {
      num: "04",
      title_zh: "反馈解析、热点定位与自动回滚",
      title_en: "Feedback Parsing, Hotspot Guidance & Rollback",
      sub_zh: "分流编译/ASan 错因，v2 引入 llvm-cov 零覆盖热点与最佳快照保护",
      sub_en: "Route compiler/ASan diagnostics; v2 adds llvm-cov hotspots & best-snapshot rollback",
      desc_zh:
        "将 Clang 编译错、ASan 崩溃摘要与覆盖增量封装为紧凑 JSON 返回模型以驱动自愈；Agent v2 叠加 llvm-cov 零覆盖热点定位与历史最优快照保护，持续定向突破深层格式分支。",
      desc_en:
        "Returns structured compiler diagnostics, concise ASan/LSan stack summaries, and coverage deltas to enable self-healing. Agent v2 adds: (1) get_coverage_hotspots extracting real 0| uncovered line slices from llvm-cov show, and (2) best-snapshot checkpointing (including fuzz.log) with drift-free automatic rollback.",
      highlights_zh: [
        "coverage_parser.py 解析 llvm-cov show，定位真实 0| 零覆盖代码切片",
        "Snapshot 同步保存驱动、语料与 fuzz.log，负收益自动回滚零漂移",
      ],
      highlights_en: [
        "coverage_parser.py extracts real 0| uncovered slices from llvm-cov show",
        "Snapshot checkpoints driver, corpus & fuzz.log for drift-free rollback",
      ],
      io_zh: "输入：编译/崩溃/覆盖产物 → 输出：JSON 诊断摘要与零覆盖热点列表",
      io_en: "Input: build/ASan/cov artifacts → Output: structured JSON + uncovered hotspots",
      files: ["tools/fuzz_env.py", "tools/coverage_parser.py", "agent/runner.py"],
      tools: ["build_and_fuzz (diagnostics)"],
      v2_tools: ["get_coverage_hotspots", "rollback_to_best"],
    },
    {
      num: "05",
      title_zh: "终止判定、轨迹归档与离线盲测",
      title_en: "Termination, Trajectory Logging & Blind Eval",
      sub_zh: "达预算/收敛退出，落盘全链路 JSONL 并进行 6 缺陷 Magma 盲测",
      sub_en: "Stop on budget/convergence, archive JSONL traces & run 6-bug Magma eval",
      desc_zh:
        "满足目标阈值、最大轮数（8 轮）或连续无提升早停条件后终止，全链路导出 trajectory.jsonl、summary.json 与最终资产；随后在独立编译的 6 缺陷 Magma 探针版 libarchive 上离线盲测，量化缺陷检出率并人工核查误报。",
      desc_en:
        "Terminates on coverage target, max rounds (8), or stagnation early-stop, archiving full trajectory.jsonl, summary.json, and final assets. Offline blind evaluation then runs every group's assets against a separate 6-bug Magma-instrumented build.",
      highlights_zh: [
        "达到预算上限或收敛早停后回滚至最优快照并导出可复现资产包",
        "在独立 6 缺陷 Magma 探针构建上同预算盲测，量化真实漏洞检出率",
      ],
      highlights_en: [
        "Exports reproducible assets anchored at the highest-coverage snapshot",
        "Runs blind 20k-run evaluation on an isolated 6-bug Magma canary build",
      ],
      io_zh: "输入：全周期轨迹与最佳资产 → 输出：trajectory.jsonl 与盲测报告",
      io_en: "Input: full trajectory & best assets → Output: JSONL logs + 6-bug matrix",
      files: ["agent/runner.py", "benchmarks/bug_injector.py", "scripts/run_demo.py"],
      tools: ["finish_and_report"],
      v2_tools: ["MagmaBugEvaluator (offline)"],
    },
  ];

  const BUG_EXPLANATIONS = {
    "BUG-01": {
      zh: "传统 USTAR 头部允许将长路径拆分为 155B prefix + 100B name；当 prefix 非空且末尾不含 '/' 时进入补斜杠拼接路径。Agent v2 合成的 75 个种子优先采用现代 PAX path 与 GNU 'L' 长文件名扩展，未专门构造传统 USTAR prefix 切分，因此漏检——是“高覆盖 ≠ 100% 缺陷发现”的典型实证。",
      en: "Legacy USTAR splits long paths into 155B prefix + 100B name; a non-empty prefix without trailing '/' enters the slash-append path. Agent v2's 75 seeds favored modern PAX path and GNU 'L' longnames rather than legacy USTAR prefix splitting, cleanly illustrating why 97.3% function coverage does not guarantee 100% bug detection.",
    },
    "BUG-02": {
      zh: "位于 archive_read_format_tar_options()，仅当驱动显式调用 archive_read_set_options / set_format_option 配置 compat-2x、hdrcharset、mac-ext 或 read_concatenated_archives 时触发。Agent v1（17,258×）、v2 (-Seed)（8,555×）与 Agent v2（22,567×）均稳定触发，B0 与单次编译失败的 One-Shot 未触达。",
      en: "Located in archive_read_format_tar_options(); requires invoking archive_read_set_options / set_format_option (compat-2x, hdrcharset, mac-ext, or read_concatenated_archives). Triggered by Agent v1 (17,258×), v2 (-Seed) (8,555×), and Agent v2 (22,567×); missed by B0 and failed One-Shot.",
    },
    "BUG-03": {
      zh: "位于 archive_read.c 的 archive_seek_data()，要求驱动在 ARCHIVE_STATE_DATA 状态下携带非零 offset 或非 SEEK_SET 参数调用 seek。v2 (-Seed) 仅固定以 (0, SEEK_SET) 触达（到达 14,125×、触发 0），仅 Agent v2 在多模式驱动中传入多样偏移/基准后稳定触发 2,236 次。",
      en: "Located in archive_seek_data() inside archive_read.c; requires calling seek in ARCHIVE_STATE_DATA with non-zero offset or non-SEEK_SET whence. v2 (-Seed) reached it 14,125× with fixed (0, SEEK_SET) without triggering; only Agent v2 triggered it (2,236×).",
    },
    "BUG-04": {
      zh: "位于 pax_attribute() 深层解析路径，需通过 512B 八进制校验和与 'x'/'g' PAX 扩展头解析。B0 与 v1 为 0 命中；v2 (-Seed) 在驱动中手写 C 版 PAX 生成器触发 74,951×，但因缺离线种子多样性仍在后两类深层格式漏检；Agent v2 通过 Python 二进制种子触发 29,007× 并兼顾全局深度。",
      en: "Deep inside pax_attribute(); requires valid 512B octal TAR checksums and PAX 'x'/'g' extended records. B0 and v1 scored 0 hits; v2 (-Seed) embedded a C PAX generator in driver.c (74,951×) yet missed BUG-05/06; Agent v2 triggered it 29,007× via Python binary seeds alongside deep GNU/Base-256 coverage.",
    },
    "BUG-05": {
      zh: "位于 header_gnu_longname()，需通过校验和并构造 GNU 'L' 长文件名扩展头且文件名长度超过 100 字节。v2 (-Seed) 的手写 C 生成器遗漏了 'L' 负载生成，仅 Agent v2 自主合成了合法 GNU 'L' 样本并触发 141 次。",
      en: "Located in header_gnu_longname(); requires a checksum-valid GNU 'L' longname header exceeding 100 bytes. Missed by v2 (-Seed)'s ad-hoc C generator; only Agent v2 synthesized valid GNU 'L' archives, triggering it 141×.",
    },
    "BUG-06": {
      zh: "位于 tar_atol256()，解析高位 0x80 置位的二进制 Base-256 编码整数。随机变异与手写简单 USTAR 头均未覆盖该分支；仅 Agent v2 通过 Python 种子合成器构造有效 Base-256 头部并稳定触发 576 次。",
      en: "Located in tar_atol256(); decodes high-bit-set (0x80/0xff) binary Base-256 integer fields. Missed by random mutation and v2 (-Seed); only Agent v2 synthesized valid Base-256 headers and triggered it 576×.",
    },
  };

  function t(key) {
    return (I18N[STATE.lang] && I18N[STATE.lang][key]) || key;
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("en-US");
  }

  function applyStaticI18n() {
    document.documentElement.lang = STATE.lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key === "hero_lead") {
        el.innerHTML = t(key);
      } else {
        el.textContent = t(key);
      }
    });
    document.querySelector(".lang-switch")?.setAttribute("data-active", STATE.lang);
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const active = btn.dataset.lang === STATE.lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  /* ---- Hero KPIs ---- */
  function renderKpis() {
    const g = DATA.groups;
    const v2 = g.v2.coverage.total;
    const b0 = g.b0.coverage.total;
    const lineGainPct = Math.round(((v2.lines_covered - b0.lines_covered) / b0.lines_covered) * 100);
    const tokSavePct = Math.round(
      ((g.v1.token_usage.total_tokens - g.v2.token_usage.total_tokens) /
        g.v1.token_usage.total_tokens) *
        100
    );

    const cards = [
      {
        highlight: true,
        label: t("kpi_line"),
        value: `${v2.line_pct.toFixed(2)}%`,
        sub: `${fmtNum(v2.lines_covered)} / ${fmtNum(v2.lines_total)}`,
        delta: `+${lineGainPct}% vs B0`,
      },
      {
        label: t("kpi_func"),
        value: `${v2.func_pct.toFixed(2)}%`,
        sub: `${v2.funcs_covered} / ${v2.funcs_total} ${STATE.lang === "zh" ? "个函数" : "functions"}`,
        delta: `+${v2.funcs_covered - b0.funcs_covered}`,
      },
      {
        label: t("kpi_bugs"),
        value: `${g.v2.bugs_triggered} / 6`,
        sub: `B0: 0 · v1: 1 · -Seed: 2 · v2: 5`,
        delta: "Tier 2 & 3 100%",
      },
      {
        label: t("kpi_eff"),
        value: `-${tokSavePct}%`,
        sub: `${(g.v2.token_usage.total_tokens / 1e6).toFixed(2)}M vs ${(g.v1.token_usage.total_tokens / 1e6).toFixed(2)}M tok`,
        delta: `130.9s vs 262.8s`,
      },
    ];

    document.getElementById("kpi-grid").innerHTML = cards
      .map(
        (c) => `
      <div class="kpi-card ${c.highlight ? "highlight" : ""}">
        <div class="kpi-label">${esc(c.label)}</div>
        <div class="kpi-value">${esc(c.value)}</div>
        <div class="kpi-sub">${esc(c.sub)}<span class="kpi-delta">${esc(c.delta)}</span></div>
      </div>`
      )
      .join("");
  }

  /* ---- 01 Architecture ---- */
  function renderArchitecture() {
    const flowEl = document.getElementById("arch-flow");
    const connectorSvg =
      '<svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><line x1="6" y1="0" x2="6" y2="12" stroke="currentColor" stroke-width="1.6"/><path d="M2.5 10.5 L6 15.5 L9.5 10.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    flowEl.innerHTML =
      ARCH_STAGES.map((st, idx) => {
        const title = STATE.lang === "zh" ? st.title_zh : st.title_en;
        const sub = STATE.lang === "zh" ? st.sub_zh : st.sub_en;
        const isLoopEdge = idx >= 1 && idx <= 3 && (STATE.archIdx === idx || STATE.archIdx === idx + 1);
        const conn =
          idx < ARCH_STAGES.length - 1
            ? `<div class="arch-connector ${isLoopEdge ? "loop-active" : ""}">${connectorSvg}</div>`
            : "";
        return `
        <button type="button" class="arch-node ${idx === STATE.archIdx ? "active" : ""}" data-idx="${idx}">
          <span class="arch-num">${st.num}</span>
          <div>
            <div class="arch-node-title">${esc(title)}</div>
            <div class="arch-node-sub">${esc(sub)}</div>
          </div>
        </button>${conn}`;
      }).join("") +
      `<div class="arch-loop-note"><span class="arch-loop-icon">&#8634;</span><span>${esc(t("loop_banner"))}</span></div>`;

    flowEl.querySelectorAll(".arch-node").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.archIdx = Number(btn.dataset.idx);
        renderArchitecture();
      });
    });

    const cur = ARCH_STAGES[STATE.archIdx];
    const detailEl = document.getElementById("arch-detail");
    const filesLabel = STATE.lang === "zh" ? "对应仓库源码" : "Repository Modules";
    const toolsLabel = STATE.lang === "zh" ? "核心工具与 v2 增强" : "Core Tools & v2 Upgrades";
    const highlightsLabel = STATE.lang === "zh" ? "关键设计要点" : "Key Design Points";
    const highlights = STATE.lang === "zh" ? cur.highlights_zh : cur.highlights_en;
    const ioText = STATE.lang === "zh" ? cur.io_zh : cur.io_en;
    const allToolChips = [
      ...cur.tools.map((f) => `<span class="chip">${esc(f)}</span>`),
      ...cur.v2_tools.map((f) => `<span class="chip v2">v2 · ${esc(f)}</span>`),
    ].join("");

    detailEl.innerHTML = `
      <div class="arch-detail-eyebrow">STAGE ${cur.num} / 05</div>
      <h3>${esc(STATE.lang === "zh" ? cur.title_zh : cur.title_en)}</h3>
      <p>${esc(STATE.lang === "zh" ? cur.desc_zh : cur.desc_en)}</p>
      ${
        highlights && highlights.length
          ? `<div class="detail-kv">
              <div class="detail-kv-label">${highlightsLabel}</div>
              <ul class="arch-highlights">${highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
            </div>`
          : ""
      }
      <div class="detail-kv-pair">
        <div>
          <div class="detail-kv-label">${filesLabel}</div>
          <div class="chip-row">${cur.files.map((f) => `<span class="chip">${esc(f)}</span>`).join("")}</div>
        </div>
        <div>
          <div class="detail-kv-label">${toolsLabel}</div>
          <div class="chip-row">${allToolChips}</div>
        </div>
      </div>
      ${ioText ? `<p class="insight-callout">${esc(ioText)}</p>` : ""}
    `;
  }

  /* ---- 02 Benchmark Panorama ---- */
  function renderBenchmark() {
    const tabs = [
      { id: "lines", label: t("tab_lines") },
      { id: "funcs", label: t("tab_funcs") },
      { id: "branches", label: t("tab_branches") },
      { id: "cost", label: t("tab_cost") },
    ];
    const tabHost = document.getElementById("metric-tabs");
    tabHost.innerHTML = tabs
      .map(
        (tb) =>
          `<button type="button" class="seg-btn ${tb.id === STATE.metric ? "active" : ""}" data-metric="${tb.id}">${esc(tb.label)}</button>`
      )
      .join("");
    tabHost.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        STATE.metric = b.dataset.metric;
        renderBenchmark();
      });
    });

    const keys = DATA.groups.v2_no_seedgen ? ["b0", "oneshot", "v1", "v2_no_seedgen", "v2"] : ["b0", "oneshot", "v1", "v2"];
    const colors = {
      b0: "#A8A399",
      oneshot: "#C87A6D",
      v1: "#2B5B6C",
      v2_no_seedgen: "#7C6E4E",
      v2: "#D97757",
    };

    const items = keys.map((k) => {
      const g = DATA.groups[k];
      const tot = g.coverage.total;
      let val = 0;
      let labelVal = "";
      let maxVal = 100;
      if (STATE.metric === "lines") {
        val = tot.line_pct;
        labelVal = g.compile_ok ? `${tot.line_pct.toFixed(2)}% (${fmtNum(tot.lines_covered)})` : t("compile_fail");
        maxVal = 100;
      } else if (STATE.metric === "funcs") {
        val = tot.func_pct;
        labelVal = g.compile_ok ? `${tot.func_pct.toFixed(2)}% (${tot.funcs_covered}/111)` : t("compile_fail");
        maxVal = 100;
      } else if (STATE.metric === "branches") {
        val = tot.branch_pct;
        labelVal = g.compile_ok ? `${tot.branch_pct.toFixed(2)}% (${fmtNum(tot.branches_covered)})` : t("compile_fail");
        maxVal = 100;
      } else {
        val = g.token_usage.total_tokens / 1e6;
        labelVal = `${g.token_usage.total_latency_sec}s · ${val.toFixed(2)}M tok`;
        maxVal = 2.5;
      }
      return { key: k, short: g.short, val, labelVal, maxVal, color: colors[k], compileOk: g.compile_ok };
    });

    const titleMap = {
      lines: STATE.lang === "zh" ? "总行覆盖率对比（20k 预算）" : "Line Coverage (20k Budget)",
      funcs: STATE.lang === "zh" ? "函数覆盖率对比（111 函数）" : "Function Coverage (111 Funcs)",
      branches: STATE.lang === "zh" ? "分支覆盖率对比（1,830 分支）" : "Branch Coverage (1,830 Branches)",
      cost: STATE.lang === "zh" ? "API 耗时与总 Token（M）" : "API Latency & Tokens (M)",
    };
    const noteMap = {
      lines: STATE.lang === "zh" ? "3,656 可覆盖行" : "3,656 coverable lines",
      funcs: "Agent v2: 108 / 111",
      branches: "Agent v2: 1,208 / 1,830",
      cost: "-31% tok · -50% time vs v1",
    };
    document.getElementById("main-chart-title").textContent = titleMap[STATE.metric];
    document.getElementById("main-chart-note").textContent = noteMap[STATE.metric];

    // Horizontal editorial SVG bar chart
    const isFive = items.length >= 5;
    const W = 560, H = isFive ? 264 : 236, left = isFive ? 94 : 84, right = 178, barH = isFive ? 24 : 28, gap = isFive ? 20 : 24, topPad = 20;
    const plotW = W - left - right;
    const maxV = items[0].maxVal;

    const gridTicks = STATE.metric === "cost" ? [0, 0.5, 1.0, 1.5, 2.0, 2.5] : [0, 25, 50, 75, 100];
    const gridSvg = gridTicks
      .map((tk) => {
        const x = left + (tk / maxV) * plotW;
        const lbl = STATE.metric === "cost" ? `${tk}M` : `${tk}%`;
        return `
          <line x1="${x}" y1="${topPad - 6}" x2="${x}" y2="${H - 28}" stroke="#E5E0D5" stroke-dasharray="3 3" />
          <text x="${x}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#868279" font-family="Consolas,monospace">${lbl}</text>`;
      })
      .join("");

    const barsSvg = items
      .map((it, idx) => {
        const y = topPad + idx * (barH + gap);
        const bw = Math.max(it.val > 0 ? 4 : 0, (it.val / maxV) * plotW);
        return `
          <text x="${left - 10}" y="${y + barH / 2 + 4}" text-anchor="end" font-size="12" font-weight="${it.key === "v2" ? "700" : "500"}" fill="#141413">${esc(it.short)}</text>
          <rect x="${left}" y="${y}" width="${plotW}" height="${barH}" rx="6" fill="#F3F0E7" />
          ${
            bw > 0
              ? `<rect x="${left}" y="${y}" width="${bw.toFixed(1)}" height="${barH}" rx="6" fill="${it.color}" />`
              : `<rect x="${left}" y="${y}" width="6" height="${barH}" rx="3" fill="#B54231" opacity="0.55" />`
          }
          <text x="${left + bw + 10}" y="${y + barH / 2 + 4}" font-size="11.5" font-weight="${it.key === "v2" ? "700" : "500"}" fill="${!it.compileOk ? "#B54231" : "#141413"}" font-family="Consolas,monospace">${esc(it.labelVal)}</text>
        `;
      })
      .join("");

    document.getElementById("main-chart-svg").innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titleMap[STATE.metric])}">
        ${gridSvg}
        ${barsSvg}
      </svg>`;

    // Per-file grouped bar SVG (B0, v1, [v2_no_seedgen], v2)
    const pfGroups = DATA.groups.v2_no_seedgen ? ["b0", "v1", "v2_no_seedgen", "v2"] : ["b0", "v1", "v2"];
    const pW = 460, pH = 196, pLeft = 42, pBot = 36, pTop = 26;
    const pPlotW = pW - pLeft - 20;
    const pPlotH = pH - pTop - pBot;

    const pGrid = [0, 25, 50, 75, 100]
      .map((tk) => {
        const y = pTop + pPlotH - (tk / 100) * pPlotH;
        return `
          <line x1="${pLeft}" y1="${y}" x2="${pW - 14}" y2="${y}" stroke="#E5E0D5" stroke-dasharray="3 3" />
          <text x="${pLeft - 6}" y="${y + 3.5}" text-anchor="end" font-size="10" fill="#868279" font-family="Consolas,monospace">${tk}%</text>`;
      })
      .join("");

    const colW = pPlotW / pfGroups.length;
    const bw = pfGroups.length >= 4 ? 26 : 34;
    const pBars = pfGroups
      .map((gk, idx) => {
        const g = DATA.groups[gk];
        const f1 = g.coverage.files["archive_read.c"].line_pct;
        const f2 = g.coverage.files["archive_read_support_format_tar.c"].line_pct;
        const cx = pLeft + idx * colW + colW / 2;
        const h1 = (f1 / 100) * pPlotH;
        const h2 = (f2 / 100) * pPlotH;
        const y1 = pTop + pPlotH - h1;
        const y2 = pTop + pPlotH - h2;
        return `
          <rect x="${cx - bw - 4}" y="${y1.toFixed(1)}" width="${bw}" height="${h1.toFixed(1)}" rx="5" fill="#2B5B6C" />
          <text x="${cx - bw / 2 - 4}" y="${y1 - 5}" text-anchor="middle" font-size="10.5" fill="#2B5B6C" font-family="Consolas,monospace">${f1.toFixed(1)}%</text>
          <rect x="${cx + 4}" y="${y2.toFixed(1)}" width="${bw}" height="${h2.toFixed(1)}" rx="5" fill="#D97757" />
          <text x="${cx + bw / 2 + 4}" y="${y2 - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#C05F3E" font-family="Consolas,monospace">${f2.toFixed(1)}%</text>
          <text x="${cx}" y="${pH - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#141413">${esc(g.short)}</text>
        `;
      })
      .join("");

    const legendSvg = `
      <rect x="${pLeft}" y="6" width="10" height="10" rx="2" fill="#2B5B6C" />
      <text x="${pLeft + 15}" y="14.5" font-size="10.5" fill="#5A5750" font-family="Consolas,monospace">archive_read.c (API)</text>
      <rect x="${pLeft + 168}" y="6" width="10" height="10" rx="2" fill="#D97757" />
      <text x="${pLeft + 183}" y="14.5" font-size="10.5" fill="#5A5750" font-family="Consolas,monospace">format_tar.c (Deep Format)</text>
    `;

    document.getElementById("perfile-chart-svg").innerHTML = `
      <svg viewBox="0 0 ${pW} ${pH}" role="img" aria-label="Per-file coverage breakdown">
        ${legendSvg}
        ${pGrid}
        ${pBars}
      </svg>`;

    // Summary Table
    const rows = keys
      .map((k) => {
        const g = DATA.groups[k];
        const tot = g.coverage.total;
        const tok = g.token_usage;
        const name = STATE.lang === "zh" ? g.label_zh : g.label_en;
        const statusHtml = g.compile_ok
          ? `<span class="status-badge ok">${t("pass")}</span>`
          : `<span class="status-badge err">${t("compile_fail")}</span>`;
        const tokText =
          tok.total_tokens === 0
            ? "0"
            : `${fmtNum(tok.total_tokens)} (${Math.round((tok.cache_hit_tokens / Math.max(1, tok.total_tokens)) * 100)}%)`;
        return `
          <tr class="${k === "v2" ? "row-highlight" : ""}">
            <td>${esc(name)}</td>
            <td>${g.compile_ok ? `${fmtNum(tot.lines_covered)} (${tot.line_pct.toFixed(2)}%)` : "—"}</td>
            <td>${g.compile_ok ? `${tot.funcs_covered} (${tot.func_pct.toFixed(2)}%)` : "—"}</td>
            <td>${g.compile_ok ? `${tot.branch_pct.toFixed(2)}%` : "—"}</td>
            <td><strong>${g.bugs_triggered} / 6</strong></td>
            <td>${tokText}</td>
            <td>${tok.total_latency_sec < 1 ? "< 1s" : `${tok.total_latency_sec}s`}</td>
            <td>${statusHtml}</td>
          </tr>`;
      })
      .join("");

    document.getElementById("summary-table").innerHTML = `
      <thead>
        <tr>
          <th>${t("th_group")}</th>
          <th>${t("th_lines")}</th>
          <th>${t("th_funcs")}</th>
          <th>${t("th_branches")}</th>
          <th>${t("th_bugs")}</th>
          <th>${t("th_tokens")}</th>
          <th>${t("th_latency")}</th>
          <th>${t("th_status")}</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>`;
  }

  /* ---- 03 Trajectory Replay ---- */
  function stopAutoPlay() {
    if (STATE.playTimer) {
      clearInterval(STATE.playTimer);
      STATE.playTimer = null;
    }
    const playBtn = document.getElementById("btn-play");
    if (playBtn) playBtn.textContent = t("btn_play");
  }

  function renderTrajectory() {
    const groupTabs = [
      { id: "v2", label: "Agent v2 (R0 – R8)" },
      ...(DATA.groups.v2_no_seedgen
        ? [{ id: "v2_no_seedgen", label: `v2 (-Seed) (R0 – R${DATA.groups.v2_no_seedgen.rounds.length - 1})` }]
        : []),
      { id: "v1", label: "Agent v1 (R0 – R3)" },
      { id: "oneshot", label: STATE.lang === "zh" ? "One-Shot (n=1, k=5)" : "One-Shot (n=1, k=5)" },
      { id: "pilot", label: STATE.lang === "zh" ? "试跑失败案例（过度读源码）" : "Pilot Failure (Over-Read)" },
    ];
    const tabHost = document.getElementById("traj-group-tabs");
    tabHost.innerHTML = groupTabs
      .map(
        (tb) =>
          `<button type="button" class="seg-btn ${tb.id === STATE.trajGroup ? "active" : ""}" data-tg="${tb.id}">${esc(tb.label)}</button>`
      )
      .join("");
    tabHost.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        stopAutoPlay();
        STATE.trajGroup = b.dataset.tg;
        if (STATE.trajGroup === "v2") STATE.trajRoundIdx = DATA.groups.v2.rounds.length - 1;
        else if (STATE.trajGroup === "v2_no_seedgen" && DATA.groups.v2_no_seedgen) {
          STATE.trajRoundIdx = DATA.groups.v2_no_seedgen.rounds.length - 1;
        } else if (STATE.trajGroup === "v1") STATE.trajRoundIdx = DATA.groups.v1.rounds.length - 1;
        else STATE.trajRoundIdx = 0;
        renderTrajectory();
      });
    });

    const stepperBar = document.getElementById("stepper-bar");
    const host = document.getElementById("traj-content");

    if (STATE.trajGroup === "oneshot") {
      stepperBar.style.display = "none";
      const os = DATA.groups.oneshot;
      const k5 = DATA.oneshot_k5;
      const k5Html = k5
        ? `<div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--border);">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
              <strong style="font-size:0.95rem;">${STATE.lang === "zh" ? "One-Shot k=5 独立重复消融统计（Pass@5）" : "One-Shot k=5 Multi-Trial Ablation (Pass@5)"}</strong>
              <span class="card-note">${fmtNum(k5.token_usage.total_tokens)} tokens · ${k5.token_usage.total_latency_sec}s</span>
            </div>
            <div class="traj-metrics" style="margin-bottom:12px;">
              <div class="mini-stat">
                <div class="mini-stat-label">${STATE.lang === "zh" ? "单次编译通过率" : "Compile Rate"}</div>
                <div class="mini-stat-val">${k5.compile_successes} / ${k5.k} (${(k5.compile_rate * 100).toFixed(0)}%)</div>
              </div>
              <div class="mini-stat">
                <div class="mini-stat-label">${STATE.lang === "zh" ? "Pass@5 最佳覆盖" : "Best@5 Lines"}</div>
                <div class="mini-stat-val">${fmtNum(k5.best_lines_covered)} (${k5.best_line_pct}%)</div>
              </div>
              <div class="mini-stat">
                <div class="mini-stat-label">${STATE.lang === "zh" ? "有效均值 / 全均值" : "Mean (Valid / All)"}</div>
                <div class="mini-stat-val">${fmtNum(k5.mean_lines_covered)} / ${fmtNum(k5.mean_all_trials_lines)}</div>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Trial</th>
                    <th>${t("th_status")}</th>
                    <th>${t("th_lines")}</th>
                    <th>${t("th_funcs")}</th>
                    <th>${t("th_branches")}</th>
                  </tr>
                </thead>
                <tbody>
                  ${k5.trials
                    .map(
                      (tr) => `
                    <tr class="${tr.trial === k5.best_trial ? "row-highlight" : ""}">
                      <td>Trial #${tr.trial}</td>
                      <td>${tr.compile_ok ? `<span class="status-badge ok">${t("pass")}</span>` : `<span class="status-badge err">${t("compile_fail")}</span>`}</td>
                      <td>${tr.compile_ok ? `${fmtNum(tr.lines_covered)} (${tr.line_pct}%)` : "0 (0.00%)"}</td>
                      <td>${tr.compile_ok ? `${tr.funcs_covered} / 111` : "0 / 111"}</td>
                      <td>${tr.compile_ok ? `${tr.branch_pct}%` : "0.00%"}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>`
        : "";
      host.innerHTML = `
        <div class="card case-panel">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <span class="status-badge err">${t("compile_fail")}</span>
            <span class="card-note">n=1 Run · ${fmtNum(os.token_usage.total_tokens)} tokens · ${os.token_usage.total_latency_sec}s</span>
          </div>
          <h3>${STATE.lang === "zh" ? "One-Shot 无反馈消融：单次易因微小 API 错编译失败，Pass@5 上限仍仅 36.52%" : "One-Shot Ablation: Fragile Single-Shot Compilation & 36.52% Pass@5 Ceiling"}</h3>
          <p>${
            STATE.lang === "zh"
              ? "在主对比单次实验（n=1）中，DeepSeek 仅因第 150 行将 seek 回调误传给 switch 回调注册函数而整轮编译失败（0%）；为排除偶然性补测 5 次独立生成（k=5），4/5 通过编译、最佳 Trial #3 也仅达 1,335 行（36.52%），远低于完整闭环 Agent v2 的 2,771 行（75.79%）。"
              : "In the primary single-shot run (n=1), DeepSeek passed `cb_seek` to `archive_read_set_switch_callback` on line 150, failing compilation (0%). Across 5 additional independent trials (k=5), 4/5 compiled cleanly and Best@5 reached only 1,335 lines (36.52%) — less than half of closed-loop Agent v2 (75.79%)."
          }</p>
          <div class="error-box">${esc(os.compile_error)}</div>
          ${k5Html}
        </div>`;
      return;
    }

    if (STATE.trajGroup === "pilot") {
      stepperBar.style.display = "none";
      const p1 = DATA.pilot.v1;
      const p2 = DATA.pilot.v2;
      host.innerHTML = `
        <div class="card case-panel">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <span class="status-badge warn">${STATE.lang === "zh" ? "真实工程失败归档" : "Archived Pilot Failure"}</span>
            <span class="card-note">results/pilot/</span>
          </div>
          <h3>${STATE.lang === "zh" ? "首轮试跑暴露的 “过度读源码僵局（Over-Reading Paralysis）”" : "Pilot Discovery: Over-Reading Paralysis in Unconstrained Tool-Use Agents"}</h3>
          <p>${
            STATE.lang === "zh"
              ? `在初版未限制单轮源码读取次数时，模型试图以 180 行为步长线性通读 5,798 原始行（3,656 可覆盖行）源码：Agent v1 连续调用 ${p1.read_calls} 次 read_source_slice（${p1.fuzz_calls} 次 build_and_fuzz）耗尽 ${p1.steps} 步上限并消耗 ${(p1.total_tokens / 1e6).toFixed(2)}M tokens；Agent v2 同样调用了 ${p2.read_calls} 次源码读取（仅完成 ${p2.fuzz_calls} 轮构建）。我们在状态机中引入“每轮限读 3 切片 + 共享 API 速查表”护栏后，该问题被有效消除，成为报告第 4/7 节的真实设计演进证据。`
              : `Before adding per-round read budgets, both agents tried to linearly read all 5,798 raw lines (3,656 coverable lines) in 180-line chunks: Agent v1 executed ${p1.read_calls} consecutive read_source_slice calls (${p1.fuzz_calls} fuzz runs, ${(p1.total_tokens / 1e6).toFixed(2)}M tokens) before hitting the ${p1.steps}-step cap; Agent v2 spent ${p2.read_calls} read calls with only ${p2.fuzz_calls} fuzz rounds. Adding a 3-slice per-round read budget plus a compact API cheat sheet effectively resolved this failure.`
          }</p>
          <div class="traj-metrics">
            <div class="mini-stat">
              <div class="mini-stat-label">Pilot Agent v1</div>
              <div class="mini-stat-val">${p1.read_calls} reads · ${p1.fuzz_calls} fuzz</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">Pilot Agent v2</div>
              <div class="mini-stat-val">${p2.read_calls} reads · ${p2.fuzz_calls} fuzz</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "治理方案" : "Mitigation"}</div>
              <div class="mini-stat-val">max_reads_per_round = 3</div>
            </div>
          </div>
        </div>`;
      return;
    }

    // Closed-loop Agent v1 / v2 interactive replay
    stepperBar.style.display = "flex";
    const group = DATA.groups[STATE.trajGroup];
    const rounds = group.rounds;
    const idx = Math.max(0, Math.min(rounds.length - 1, STATE.trajRoundIdx));
    STATE.trajRoundIdx = idx;
    const cur = rounds[idx];

    document.getElementById("btn-prev").disabled = idx === 0;
    document.getElementById("btn-next").disabled = idx === rounds.length - 1;

    // Build SVG progression chart (best lines so far & round lines)
    const W = 540, H = 252, padL = 50, padR = 22, padT = 22, padB = 34;
    const pW = W - padL - padR;
    const pH = H - padT - padB;
    const maxY = 3000;
    const stepX = rounds.length > 1 ? pW / (rounds.length - 1) : 0;

    // Carry forward best_lines when a round failed compile (best_lines=0 in raw log -> fallback to previous valid best)
    let runningBest = 1046;
    const series = rounds.map((r, i) => {
      const covLines = r.coverage && r.coverage.total ? r.coverage.total.lines_covered : null;
      if (r.best_lines && r.best_lines > runningBest) runningBest = r.best_lines;
      const x = padL + i * stepX;
      const yBest = padT + pH - (runningBest / maxY) * pH;
      const yActual = covLines !== null ? padT + pH - (covLines / maxY) * pH : null;
      return { i, r, x, yBest, yActual, runningBest, covLines };
    });

    const yTicks = [0, 1000, 2000, 3000];
    const gridSvg = yTicks
      .map((tk) => {
        const y = padT + pH - (tk / maxY) * pH;
        return `
          <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#E5E0D5" stroke-dasharray="3 3" />
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#868279" font-family="Consolas,monospace">${tk}</text>`;
      })
      .join("");

    const linePath = series.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.yBest.toFixed(1)}`).join(" ");
    const areaPath =
      linePath +
      ` L${series[series.length - 1].x.toFixed(1)},${(padT + pH).toFixed(1)} L${series[0].x.toFixed(1)},${(padT + pH).toFixed(1)} Z`;

    const dotsSvg = series
      .map((pt) => {
        const isErr = !pt.r.compile_ok || !pt.r.fuzz_ok;
        const isSel = pt.i === idx;
        const fill = isErr ? "#B54231" : "#D97757";
        return `
          <g class="traj-dot" data-ridx="${pt.i}" style="cursor:pointer;">
            ${isSel ? `<circle cx="${pt.x}" cy="${pt.yBest}" r="11" fill="rgba(217,119,87,0.18)" />` : ""}
            <circle cx="${pt.x}" cy="${pt.yBest}" r="${isSel ? 6 : 4.5}" fill="${fill}" stroke="#FFFFFF" stroke-width="2" />
            <text x="${pt.x}" y="${H - 10}" text-anchor="middle" font-size="10.5" font-weight="${isSel ? "700" : "500"}" fill="${isSel ? "#141413" : "#868279"}" font-family="Consolas,monospace">R${pt.r.round}</text>
            ${
              isSel || pt.i === 0 || pt.i === series.length - 1 || pt.r.round === 4
                ? `<text x="${pt.x}" y="${pt.yBest - 11}" text-anchor="middle" font-size="10" font-weight="700" fill="${isErr ? "#B54231" : "#141413"}" font-family="Consolas,monospace">${pt.runningBest}</text>`
                : ""
            }
          </g>`;
      })
      .join("");

    const pillsHtml = rounds
      .map((r, i) => {
        const isErr = !r.compile_ok || !r.fuzz_ok;
        return `<button type="button" class="round-pill ${isErr ? "err" : ""} ${i === idx ? "active" : ""}" data-ridx="${i}">R${r.round}${isErr ? " !" : ""}</button>`;
      })
      .join("");

    const curTot = cur.coverage && cur.coverage.total ? cur.coverage.total : null;
    const statusBadge = !cur.compile_ok
      ? `<span class="status-badge err">${t("compile_fail")}</span>`
      : !cur.fuzz_ok
      ? `<span class="status-badge err">${t("asan_fail")}</span>`
      : `<span class="status-badge ok">${t("pass")}</span>`;

    const curBest = series[idx].runningBest;
    const deltaB0 = curBest - 1046;
    const tr = cur.trace || { tools: [], errors: [], seed_added: 0, hotspots_top: [] };
    const uniqueTools = [...new Set(tr.tools)];

    const execRounds = rounds.slice(1);
    const passExecRounds = execRounds.filter((r) => r.compile_ok && r.fuzz_ok).length;
    const gTok = group.token_usage || { total_tokens: 0, cache_hit_tokens: 0, total_latency_sec: 0 };
    const cachePct = gTok.total_tokens ? Math.round((gTok.cache_hit_tokens / gTok.total_tokens) * 100) : 0;
    const finalPct = group.coverage && group.coverage.total ? group.coverage.total.line_pct.toFixed(2) : "0.00";
    const TRAJ_TAKEAWAYS = {
      v2: {
        zh: "R1–R2 自主修复 ACL 签名与头文件报错，R4 借助沙箱合成 51 枚二进制种子实现单轮 +1,182 行跃升，R6–R8 收敛至 75.79%（5/6 盲测缺陷）。",
        en: "Self-heals ACL signatures in R1–R2, leaps +1,182 lines in R4 after synthesizing 51 binary seeds, and converges to 75.79% (5/6 blind bugs) by R8.",
      },
      v2_no_seedgen: {
        zh: "R1 发生退化后响应回退提示在 R2 恢复，R3 起在 driver.c 中内嵌 C 校验和生成器拉升至 57.93%，因缺少外部二进制语料突变收敛于此。",
        en: "Recovers from an R1 regression via rollback hints, then embeds an ad-hoc C checksum generator in driver.c from R3 onward to reach 57.93%.",
      },
      v1: {
        zh: "无热点视图与回滚机制时，模型在 R1 扩展 API 后遇头文件与空指针报错，花费多步试错修复后仅缓慢增至 33.86%（1/6 盲测缺陷）。",
        en: "Without hotspots or rollback, Agent v1 spends rounds fixing missing headers and null dereferences, reaching only 33.86% (1/6 blind bugs).",
      },
    };
    const trajNote = TRAJ_TAKEAWAYS[STATE.trajGroup]?.[STATE.lang] || "";

    const ROUND_HYPOTHESES_ZH = {
      v1: {
        1: "扩展驱动以覆盖 TAR 选项、回调打开、data_block/seek 与条目元数据查询，预期显著提升覆盖率。",
        2: "修复缺失头文件导致的编译错误，重新运行扩展后的驱动以提升 TAR 覆盖率。",
        3: "修复 fflags 空指针解引用引发的 ASan 崩溃，重新验证扩展驱动的覆盖率提升。",
      },
      v2_no_seedgen: {
        1: "扩展自定义回调、seek 与 TAR 选项，因首字节分支消耗输入前缀导致 tar.c 暂降至 936 行并触发回退。",
        2: "采纳覆盖回退提示，改用无损字节哈希分发变体并保留完整输入头，恢复格式识别后覆盖率跃升至 1,317 行。",
        3: "在无 Python 种子工具的约束下，自主在 driver.c 中嵌入 C 版 USTAR/PAX 校验和生成器，命中 header_pax_records 与 pax_attribute，跃升至 1,828 行。",
        4: "根据 llvm-cov show 零覆盖切片在驱动中继续扩充 GNU/Solaris ACL 与 PAX 稀疏字段生成逻辑，覆盖率提升至 2,070 行。",
        5: "补充 Base64 ACL 与 hdrcharset 变体测试，达到 2,118 行（57.93%）与 84/111 函数。",
        6: "尝试修正硬编码 Base64 字符串继续探测 SCHILY.acl，受限于无外部二进制语料突变，覆盖收敛在 2,118 行。",
      },
      v2: {
        1: "扩展驱动核心能力：接入自定义回调（read/skip/seek/switch）、open_memory2、选项配置与条目元数据查询。",
        2: "修正 ACL 接口用法，重新编译包含回调、选项、seek_data 与元数据查询的扩展驱动。",
        3: "修正 ACL 函数签名错误，成功运行含自定义回调、选项、seek_data 与元数据查询的驱动。",
        4: "沙箱合成校验和合法的 PAX/GNU/稀疏/Base-256 二进制种子并更新 TAR 字典，解锁 pax_attribute、header_pax_records、header_gnutar 与 header_Solaris_ACL。",
        5: "补充 Solaris ACL、GNU 稀疏 1.0/0.0 变体、SCHILY 稀疏/ACL/xattr 及 PAX 帧边界异常种子，深入覆盖对应子分支。",
        6: "新增回调数据链表 API（set_callback_data2/add/append/prepend + open1）及 NFS4 ACL/birthtime/symlink_type 查询，覆盖 archive_read_add_callback_data 与 open1。",
        7: "为回调函数补充空指针防护，安全触发回调数据链表 API 与 open1 路径。",
        8: "针对性构造 PAX 属性边界样本（hdrcharset、symlinktype、xattr、selinux、SUN.holesdata、稀疏映射与长路径），填补 pax_attribute 与 header_Solaris_ACL 剩余缺口。",
      },
    };
    const hypText =
      cur.round === 0
        ? STATE.lang === "zh"
          ? "第 0 轮：起始 B0 基线测试"
          : "Round 0: Starter B0 Baseline"
        : STATE.lang === "zh" && ROUND_HYPOTHESES_ZH[STATE.trajGroup]?.[cur.round]
        ? ROUND_HYPOTHESES_ZH[STATE.trajGroup][cur.round]
        : cur.hypothesis;

    host.innerHTML = `
      <div class="traj-grid">
        <div class="card chart-card">
          <div class="card-head">
            <h3>${esc(group.short)} · ${STATE.lang === "zh" ? "最优覆盖行演进" : "Best Covered Lines Curve"}</h3>
            <span class="card-note">${STATE.lang === "zh" ? "点击节点切换轮次" : "Click point to inspect"}</span>
          </div>
          <div class="svg-host">
            <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Round progression chart">
              ${gridSvg}
              <path d="${areaPath}" fill="rgba(217,119,87,0.09)" />
              <path d="${linePath}" fill="none" stroke="#D97757" stroke-width="2.5" stroke-linejoin="round" />
              ${dotsSvg}
            </svg>
          </div>
          <div class="round-pills">${pillsHtml}</div>
          <div class="traj-summary-grid">
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "有效执行轮" : "Valid Rounds"}</div>
              <div class="mini-stat-val">${passExecRounds} / ${execRounds.length}</div>
              <div class="mini-stat-sub">${STATE.lang === "zh" ? "含自愈轮次" : "excl. R0"}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "累计 Token" : "Total Tokens"}</div>
              <div class="mini-stat-val">${(gTok.total_tokens / 1e6).toFixed(2)}M</div>
              <div class="mini-stat-sub">${STATE.lang === "zh" ? `缓存 ${cachePct}%` : `${cachePct}% cached`}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "最终覆盖 · 耗时" : "Final · Time"}</div>
              <div class="mini-stat-val">${finalPct}%</div>
              <div class="mini-stat-sub">${gTok.total_latency_sec}s API</div>
            </div>
          </div>
          ${trajNote ? `<p class="insight-callout">${esc(trajNote)}</p>` : ""}
        </div>

        <div class="card traj-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <span class="arch-detail-eyebrow" style="margin:0;">ROUND ${cur.round} / ${rounds.length - 1}</span>
            ${statusBadge}
          </div>
          <h3 style="font-family:var(--font-sans);font-weight:600;line-height:1.5;margin:10px 0 10px;font-size:0.96rem;color:var(--ink);">${esc(hypText)}</h3>

          <div class="traj-metrics">
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "本轮覆盖行" : "Round Lines"}</div>
              <div class="mini-stat-val">${curTot ? fmtNum(curTot.lines_covered) : "—"}</div>
              <div class="mini-stat-sub">${curTot ? `${curTot.line_pct}%` : !cur.compile_ok ? t("compile_fail") : t("asan_fail")}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "历史最优" : "Best So Far"}</div>
              <div class="mini-stat-val">${fmtNum(curBest)}</div>
              <div class="mini-stat-sub">${deltaB0 > 0 ? `+${fmtNum(deltaB0)} vs B0` : "B0 baseline"}</div>
            </div>
            <div class="mini-stat">
              <div class="mini-stat-label">${STATE.lang === "zh" ? "语料种子数" : "Corpus Seeds"}</div>
              <div class="mini-stat-val">${cur.corpus_seed_count || 3}</div>
              <div class="mini-stat-sub">${tr.seed_added ? `+${tr.seed_added} ${STATE.lang === "zh" ? "新合成" : "added"}` : STATE.lang === "zh" ? "沿用当前语料" : "no new seeds"}</div>
            </div>
          </div>

          ${
            uniqueTools.length
              ? `<div class="detail-kv">
                  <div class="detail-kv-label">${STATE.lang === "zh" ? "本轮调用的工具" : "Tools Invoked"}</div>
                  <div class="chip-row">${uniqueTools.map((tl) => `<span class="chip ${tl === "get_coverage_hotspots" || tl === "run_python_seed_generator" ? "v2" : ""}">${esc(tl)}</span>`).join("")}</div>
                </div>`
              : ""
          }
          ${
            tr.hotspots_top && tr.hotspots_top.length
              ? `<div class="detail-kv">
                  <div class="detail-kv-label">${STATE.lang === "zh" ? "llvm-cov 识别的 Top 盲区函数" : "Top llvm-cov Uncovered Hotspots"}</div>
                  <div class="chip-row">${tr.hotspots_top.map((h) => `<span class="chip">${esc(h)}</span>`).join("")}</div>
                </div>`
              : ""
          }
          ${
            tr.errors && tr.errors.length
              ? `<div class="error-box-wrap"><div class="error-box">${esc(tr.errors.join("\n"))}</div></div>`
              : ""
          }
        </div>
      </div>`;

    host.querySelectorAll("[data-ridx]").forEach((el) => {
      el.addEventListener("click", () => {
        stopAutoPlay();
        STATE.trajRoundIdx = Number(el.dataset.ridx);
        renderTrajectory();
      });
    });
  }

  /* ---- 04 Magma 6-Bug Matrix ---- */
  function renderBugs() {
    const groups = DATA.groups.v2_no_seedgen ? ["b0", "oneshot", "v1", "v2_no_seedgen", "v2"] : ["b0", "oneshot", "v1", "v2"];
    const rows = DATA.bugs_matrix
      .map((b) => {
        const cells = groups
          .map((gk) => {
            const r = b.results[gk];
            if (!r.compile_ok) return `<td><span class="status-badge err">${t("compile_fail")}</span></td>`;
            if (r.triggered > 0) return `<td><span class="status-badge ok">${t("triggered")} (${fmtNum(r.triggered)})</span></td>`;
            return `<td><span class="status-badge neutral">${t("missed")}</span></td>`;
          })
          .join("");
        return `
          <tr data-bug="${b.id}" class="${b.id === STATE.selectedBugId ? "selected" : ""}">
            <td><span class="bug-id">${b.id}</span></td>
            <td><span class="tier-tag">${esc(b.tier.split(" ")[0])}</span></td>
            <td style="font-family:var(--font-mono);font-size:0.78rem;text-align:left;">${esc(b.function)}</td>
            ${cells}
          </tr>`;
      })
      .join("");

    document.getElementById("bug-matrix-table").innerHTML = `
      <thead>
        <tr>
          <th>ID</th>
          <th>Tier</th>
          <th style="text-align:left;">${STATE.lang === "zh" ? "目标函数" : "Target Function"}</th>
          <th>B0</th>
          <th>One-Shot</th>
          <th>Agent v1</th>
          ${DATA.groups.v2_no_seedgen ? "<th>v2 (-Seed)</th>" : ""}
          <th>Agent v2</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>`;

    document.querySelectorAll("#bug-matrix-table tbody tr").forEach((tr) => {
      tr.addEventListener("click", () => {
        STATE.selectedBugId = tr.dataset.bug;
        renderBugs();
      });
    });

    const bug = DATA.bugs_matrix.find((b) => b.id === STATE.selectedBugId) || DATA.bugs_matrix[0];
    const expl = BUG_EXPLANATIONS[bug.id] ? BUG_EXPLANATIONS[bug.id][STATE.lang] : bug.description;
    const hitGroups = DATA.groups.v2_no_seedgen ? ["b0", "v1", "v2_no_seedgen", "v2"] : ["b0", "v1", "v2"];
    const hitBoxes = hitGroups
      .map((gk) => {
        const r = bug.results[gk];
        const short = DATA.groups[gk].short;
        return `
          <div class="mini-stat">
            <div class="mini-stat-label">${esc(short)}</div>
            <div class="mini-stat-val" style="color:${r.triggered > 0 ? "var(--sage)" : !r.compile_ok ? "var(--rust)" : "var(--ink-muted)"}">
              ${!r.compile_ok ? t("compile_fail") : r.triggered > 0 ? `${fmtNum(r.triggered)}×` : "0"}
            </div>
          </div>`;
      })
      .join("");

    document.getElementById("bug-inspector").innerHTML = `
      <span class="tier-tag">${esc(bug.tier)}</span>
      <h3>${esc(bug.id)} · ${esc(bug.function)}</h3>
      <div class="bug-inspector-meta">${esc(bug.file)}<br/>${esc(bug.vulnerability_class)}</div>
      <p style="font-size:0.89rem;color:var(--ink-secondary);margin:0;">${esc(expl)}</p>
      <div class="bug-hits-grid">${hitBoxes}</div>
    `;
  }

  /* ---- 05 Artifacts & Code Explorer ---- */
  function highlightC(line) {
    // Simple, safe single-pass tokenizer for clean warm editorial syntax coloring
    const escaped = esc(line);
    if (/^\s*#/.test(line)) {
      return `<span class="tok-pp">${escaped}</span>`;
    }
    const commentIdx = escaped.indexOf("//");
    const blockStart = escaped.indexOf("/*");
    if (blockStart !== -1 && (commentIdx === -1 || blockStart < commentIdx)) {
      return (
        highlightCodePart(escaped.slice(0, blockStart)) +
        `<span class="tok-com">${escaped.slice(blockStart)}</span>`
      );
    }
    if (commentIdx !== -1) {
      return (
        highlightCodePart(escaped.slice(0, commentIdx)) +
        `<span class="tok-com">${escaped.slice(commentIdx)}</span>`
      );
    }
    return highlightCodePart(escaped);
  }

  function highlightCodePart(seg) {
    // Protect string literals first
    const strings = [];
    const masked = seg.replace(/&quot;(?:\\.|[^&]|&(?!quot;))*?&quot;/g, (m) => {
      strings.push(m);
      return `@@STR${strings.length - 1}@@`;
    });
    let out = masked
      .replace(
        /\b(if|else|for|while|switch|case|default|break|continue|return|struct|static|const|sizeof|typedef|enum|void)\b/g,
        '<span class="tok-kw">$1</span>'
      )
      .replace(
        /\b(int|unsigned|char|size_t|uint8_t|uint32_t|uint64_t|int64_t|la_int64_t|la_ssize_t|archive|archive_entry)\b/g,
        '<span class="tok-ty">$1</span>'
      )
      .replace(/\b(0x[0-9a-fA-F]+|\d+)\b/g, '<span class="tok-num">$1</span>');
    out = out.replace(/@@STR(\d+)@@/g, (_, i) => `<span class="tok-str">${strings[Number(i)]}</span>`);
    return out;
  }

  function getCurrentArtifactText() {
    if (STATE.artifactTab === "b0_driver") return DATA.assets.b0.driver_code;
    if (STATE.artifactTab === "v1_driver") return DATA.assets.v1.driver_code;
    if (STATE.artifactTab === "v2_ns_driver" && DATA.assets.v2_no_seedgen) return DATA.assets.v2_no_seedgen.driver_code;
    if (STATE.artifactTab === "v2_driver") return DATA.assets.v2.driver_code;
    if (STATE.artifactTab === "v2_dict") return DATA.assets.v2.dict_text;
    return "";
  }

  function renderArtifacts() {
    const a = DATA.assets;
    const tabs = [
      { id: "v2_driver", label: `Agent v2 driver.c (${a.v2.driver_lines} L)` },
      ...(a.v2_no_seedgen ? [{ id: "v2_ns_driver", label: `v2 (-Seed) driver.c (${a.v2_no_seedgen.driver_lines} L)` }] : []),
      { id: "v1_driver", label: `Agent v1 driver.c (${a.v1.driver_lines} L)` },
      { id: "b0_driver", label: `B0 driver.c (${a.b0.driver_lines} L)` },
      { id: "v2_dict", label: `target.dict (${a.v2.dict_entries})` },
      { id: "v2_corpus", label: `${STATE.lang === "zh" ? "种子库" : "Corpus"} (${a.v2.corpus_count})` },
    ];
    const tabHost = document.getElementById("artifact-tabs");
    tabHost.innerHTML = tabs
      .map(
        (tb) =>
          `<button type="button" class="seg-btn ${tb.id === STATE.artifactTab ? "active" : ""}" data-at="${tb.id}">${esc(tb.label)}</button>`
      )
      .join("");
    tabHost.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        STATE.artifactTab = b.dataset.at;
        renderArtifacts();
      });
    });

    const copyBtn = document.getElementById("btn-copy-code");
    const panel = document.getElementById("artifact-panel");

    if (STATE.artifactTab === "v2_corpus") {
      copyBtn.style.display = "none";
      const seeds = a.v2.corpus;
      const cats = [
        { id: "all", zh: "全部", en: "All" },
        { id: "pax", zh: "PAX 扩展", en: "PAX" },
        { id: "sparse", zh: "稀疏文件", en: "Sparse" },
        { id: "gnu", zh: "GNU 扩展", en: "GNU" },
        { id: "base256", zh: "Base-256", en: "Base-256" },
        { id: "acl", zh: "Solaris ACL", en: "ACL" },
        { id: "mac", zh: "macOS", en: "macOS" },
        { id: "starter", zh: "初始种子", en: "Starter" },
        { id: "ustar_other", zh: "其他 TAR", en: "Other" },
      ];
      const counts = {};
      seeds.forEach((s) => {
        counts[s.category] = (counts[s.category] || 0) + 1;
      });
      const filtered = seeds.filter((s) => {
        if (STATE.corpusCategory !== "all" && s.category !== STATE.corpusCategory) return false;
        if (STATE.corpusQuery && !s.name.toLowerCase().includes(STATE.corpusQuery.toLowerCase())) return false;
        return true;
      });

      const catColors = {
        pax: "#D97757",
        sparse: "#2B5B6C",
        gnu: "#2D6A4F",
        base256: "#A66A20",
        acl: "#7C6E4E",
        mac: "#8A4F7D",
        starter: "#A8A399",
        ustar_other: "#C87A6D",
      };
      const distCats = cats.filter((c) => c.id !== "all" && counts[c.id]);
      const distBarHtml = `
        <div class="corpus-dist-wrap">
          <div class="corpus-dist-bar" role="img" aria-label="${STATE.lang === "zh" ? "75 个二进制种子格式分布" : "75-seed format distribution"}">
            ${distCats
              .map((c) => {
                const cnt = counts[c.id];
                const pct = ((cnt / seeds.length) * 100).toFixed(2);
                const lbl = STATE.lang === "zh" ? c.zh : c.en;
                const activeCls = STATE.corpusCategory === c.id ? "active" : "";
                return `<button type="button" class="corpus-dist-seg ${activeCls}" data-cat="${c.id}" style="width:${pct}%;background:${catColors[c.id]};" title="${esc(`${lbl}: ${cnt} (${Math.round((cnt / seeds.length) * 100)}%)`)}"></button>`;
              })
              .join("")}
          </div>
          <div class="corpus-dist-legend">
            ${distCats
              .map((c) => {
                const cnt = counts[c.id];
                const lbl = STATE.lang === "zh" ? c.zh : c.en;
                const activeCls = STATE.corpusCategory === c.id ? "active" : "";
                return `<button type="button" class="corpus-dist-item ${activeCls}" data-cat="${c.id}"><span class="corpus-dist-dot" style="background:${catColors[c.id]};"></span><span>${esc(lbl)} ${cnt}</span></button>`;
              })
              .join("")}
          </div>
        </div>`;

      panel.innerHTML = `
        ${distBarHtml}
        <div class="corpus-controls">
          <div class="filter-chips">
            ${cats
              .filter((c) => c.id === "all" || counts[c.id])
              .map((c) => {
                const cnt = c.id === "all" ? seeds.length : counts[c.id];
                const lbl = STATE.lang === "zh" ? c.zh : c.en;
                return `<button type="button" class="filter-chip ${STATE.corpusCategory === c.id ? "active" : ""}" data-cat="${c.id}">${esc(lbl)} (${cnt})</button>`;
              })
              .join("")}
          </div>
          <input type="search" class="corpus-search" id="corpus-search-input" value="${esc(STATE.corpusQuery)}" placeholder="${esc(t("search_placeholder"))}" />
        </div>
        <div class="corpus-grid">
          ${filtered
            .map(
              (s) => `
            <div class="seed-item">
              <span class="seed-name" title="${esc(s.name)}">${esc(s.name)}</span>
              <span class="seed-meta">
                <span class="tier-tag">${esc(s.category)}</span>
                <span>${fmtNum(s.bytes)} B</span>
              </span>
            </div>`
            )
            .join("")}
        </div>`;

      panel.querySelectorAll(".filter-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          STATE.corpusCategory = btn.dataset.cat;
          renderArtifacts();
        });
      });
      panel.querySelectorAll(".corpus-dist-seg, .corpus-dist-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          STATE.corpusCategory = STATE.corpusCategory === btn.dataset.cat ? "all" : btn.dataset.cat;
          renderArtifacts();
        });
      });
      const searchEl = document.getElementById("corpus-search-input");
      searchEl.addEventListener("input", () => {
        STATE.corpusQuery = searchEl.value;
        renderArtifacts();
        const nextEl = document.getElementById("corpus-search-input");
        if (nextEl) {
          nextEl.focus();
          nextEl.setSelectionRange(nextEl.value.length, nextEl.value.length);
        }
      });
      return;
    }

    copyBtn.style.display = "inline-block";
    copyBtn.textContent = t("btn_copy");
    const isDict = STATE.artifactTab === "v2_dict";
    const text = getCurrentArtifactText();
    const lines = text ? text.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n") : [];
    const metaPath =
      STATE.artifactTab === "v2_driver"
        ? "results/v2/final_assets/driver.c"
        : STATE.artifactTab === "v2_ns_driver"
        ? "results/v2_no_seedgen/final_assets/driver.c"
        : STATE.artifactTab === "v1_driver"
        ? "results/v1/final_assets/driver.c"
        : STATE.artifactTab === "b0_driver"
        ? "results/b0/final_assets/driver.c"
        : "results/v2/final_assets/target.dict";

    const rowsHtml = lines
      .map(
        (ln, i) =>
          `<tr><td class="ln">${i + 1}</td><td class="src">${isDict ? `<span class="tok-str">${esc(ln)}</span>` : highlightC(ln)}</td></tr>`
      )
      .join("");

    const evoNotes = {
      v2_driver: {
        tag: "Agent v2 · 401 L",
        zh: "基于输入哈希无损分发模式，覆盖 options、多缓冲回调链表（open1/add/append/prepend）、archive_seek_data 与全量 ACL/xattr/sparse 元数据查询，含完整空指针与内存释放防护。",
        en: "Hash-dispatched multi-mode harness preserving raw TAR headers; exercises options, callback-data lists, archive_seek_data, and full ACL/xattr/sparse inspection with ASan/LSan-clean guards.",
      },
      v2_ns_driver: {
        tag: "v2 (-Seed) · 218 L",
        zh: "去种子合成单因素消融产物：模型受 llvm-cov 热点驱动在 C 驱动内嵌手写 PAX/GNU/Solaris 校验和生成器（达 57.93% 覆盖、触发 BUG-04），但硬编码生成缺乏多元二进制语料与 seek 参数组合，漏检 BUG-03/05/06。",
        en: "No-seed-synth ablation artifact: guided by llvm-cov hotspots, DeepSeek embedded an ad-hoc C TAR/PAX checksum generator in driver.c (57.93% lines, triggering BUG-04), yet lacked diverse binary corpus mutations and missed BUG-03/05/06.",
      },
      v1_driver: {
        tag: "Agent v1 · 209 L",
        zh: "在 B0 基础上扩展了 TAR 选项配置、自定义读回调与基础条目查询（解锁 BUG-02），但受限于纯文本手段未能突破深层二进制格式分支。",
        en: "Expands B0 with TAR option configuration, custom read callbacks, and basic entry inspection (unlocks BUG-02), but stalls on checksum-gated binary formats.",
      },
      b0_driver: {
        tag: "B0 · 30 L",
        zh: "原始起始驱动：仅调用 archive_read_support_format_tar + open_memory + 基础读取循环，覆盖 28.61% 行与 0/6 盲测缺陷。",
        en: "Starter harness invoking only archive_read_support_format_tar + open_memory + basic read loop (28.61% line coverage, 0/6 blind bugs).",
      },
      v2_dict: {
        tag: "target.dict",
        zh: "Agent v2 提炼的 TAR/PAX/GNU/SCHILY/Solaris 关键词字典，全部规范化为 LibFuzzer 兼容的 \\xHH 十六进制转义格式。",
        en: "TAR/PAX/GNU/SCHILY/Solaris token dictionary synthesized by Agent v2 and normalized to LibFuzzer-compatible \\xHH hex escapes.",
      },
    };
    const evo = evoNotes[STATE.artifactTab];

    panel.innerHTML = `
      <div class="code-meta-bar">
        <span>${esc(metaPath)}</span>
        <span>${lines.length} ${STATE.lang === "zh" ? "行" : "lines"}</span>
      </div>
      ${
        evo
          ? `<div class="code-evo-strip"><span class="code-evo-tag">${esc(evo.tag)}</span><span>${esc(evo[STATE.lang])}</span></div>`
          : ""
      }
      <div class="code-scroll">
        <table class="code-table"><tbody>${rowsHtml}</tbody></table>
      </div>`;
  }

  function renderAll() {
    applyStaticI18n();
    renderKpis();
    renderArchitecture();
    renderBenchmark();
    renderTrajectory();
    renderBugs();
    renderArtifacts();
  }

  /* ---- Global Event Wiring ---- */
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.lang = btn.dataset.lang;
      renderAll();
    });
  });

  document.getElementById("btn-prev").addEventListener("click", () => {
    stopAutoPlay();
    if (STATE.trajRoundIdx > 0) {
      STATE.trajRoundIdx -= 1;
      renderTrajectory();
    }
  });

  document.getElementById("btn-next").addEventListener("click", () => {
    stopAutoPlay();
    const group = DATA.groups[STATE.trajGroup];
    if (group && group.rounds && STATE.trajRoundIdx < group.rounds.length - 1) {
      STATE.trajRoundIdx += 1;
      renderTrajectory();
    }
  });

  document.getElementById("btn-play").addEventListener("click", () => {
    const group = DATA.groups[STATE.trajGroup];
    if (!group || !group.rounds) return;
    if (STATE.playTimer) {
      stopAutoPlay();
      return;
    }
    if (STATE.trajRoundIdx >= group.rounds.length - 1) {
      STATE.trajRoundIdx = 0;
      renderTrajectory();
    }
    document.getElementById("btn-play").textContent = t("btn_pause");
    STATE.playTimer = setInterval(() => {
      if (STATE.trajRoundIdx >= group.rounds.length - 1) {
        stopAutoPlay();
        return;
      }
      STATE.trajRoundIdx += 1;
      renderTrajectory();
    }, 1500);
  });

  document.getElementById("btn-copy-code").addEventListener("click", async () => {
    const text = getCurrentArtifactText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const btn = document.getElementById("btn-copy-code");
      btn.textContent = t("btn_copied");
      setTimeout(() => {
        btn.textContent = t("btn_copy");
      }, 1500);
    } catch {
      /* clipboard unavailable in restricted context */
    }
  });

  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const group = DATA.groups[STATE.trajGroup];
    if (!group || !group.rounds) return;
    if (e.key === "ArrowLeft" && STATE.trajRoundIdx > 0) {
      stopAutoPlay();
      STATE.trajRoundIdx -= 1;
      renderTrajectory();
    } else if (e.key === "ArrowRight" && STATE.trajRoundIdx < group.rounds.length - 1) {
      stopAutoPlay();
      STATE.trajRoundIdx += 1;
      renderTrajectory();
    }
  });

  const copyCmdBtn = document.getElementById("btn-copy-cmd");
  if (copyCmdBtn) {
    copyCmdBtn.addEventListener("click", async () => {
      const cmdText = document.getElementById("footer-cmd-text")?.textContent || "";
      if (!cmdText) return;
      try {
        await navigator.clipboard.writeText(cmdText);
        const badge = document.getElementById("footer-cmd-badge");
        if (badge) {
          badge.textContent = t("btn_copied");
          setTimeout(() => {
            badge.textContent = t("btn_copy_short");
          }, 1500);
        }
      } catch {
        /* clipboard unavailable in restricted context */
      }
    });
  }

  function setupScrollspy() {
    const navLinks = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);
    if (!sections.length || typeof IntersectionObserver === "undefined") return;

    const setActive = (id) => {
      navLinks.forEach((a) => {
        a.classList.toggle("active", a.getAttribute("href") === `#${id}`);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length) {
          setActive(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0.1, 0.35, 0.6] }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  renderAll();
  setupScrollspy();
})();
