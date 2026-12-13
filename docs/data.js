// Auto-generated from real experiment outputs by scripts/export_demo_data.py
window.DEMO_DATA = {
  "meta": {
    "target_project": "libarchive 3.8.11",
    "target_files": [
      "libarchive/libarchive/archive_read.c",
      "libarchive/libarchive/archive_read_support_format_tar.c"
    ],
    "budget": {
      "runs": 20000,
      "seed": 17,
      "max_len": 16384
    },
    "model": "deepseek-chat",
    "toolchain": "Ubuntu 24.04 (WSL2) · Clang/LLVM 18.1.3 · LibFuzzer · ASan/LSan · llvm-cov",
    "totals": {
      "lines": 3656,
      "functions": 111,
      "branches": 1830
    }
  },
  "groups": {
    "b0": {
      "label_zh": "B0（原始基线）",
      "label_en": "B0 (Baseline)",
      "short": "B0",
      "compile_ok": true,
      "fuzz_ok": true,
      "coverage": {
        "total": {
          "lines_covered": 1046,
          "lines_total": 3656,
          "line_pct": 28.61,
          "funcs_covered": 52,
          "funcs_total": 111,
          "func_pct": 46.85,
          "branches_covered": 394,
          "branches_total": 1830,
          "branch_pct": 21.53
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 559,
            "lines_total": 1160,
            "line_pct": 48.19,
            "funcs_covered": 32,
            "funcs_total": 55,
            "func_pct": 58.18,
            "branches_covered": 177,
            "branches_total": 486,
            "branch_pct": 36.42
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 487,
            "lines_total": 2496,
            "line_pct": 19.51,
            "funcs_covered": 20,
            "funcs_total": 56,
            "func_pct": 35.71,
            "branches_covered": 217,
            "branches_total": 1344,
            "branch_pct": 16.15
          }
        }
      },
      "token_usage": {
        "api_calls": 0,
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "cache_hit_tokens": 0,
        "total_tokens": 0,
        "total_latency_sec": 0.4
      },
      "bugs_triggered": 0,
      "bugs_reached": 0
    },
    "oneshot": {
      "label_zh": "One-Shot（无反馈消融）",
      "label_en": "One-Shot (Ablation)",
      "short": "One-Shot",
      "compile_ok": false,
      "fuzz_ok": false,
      "compile_error": "[1/2] Building C object CMakeFiles/fuzz_driver.dir/driver.c.o\nFAILED: CMakeFiles/fuzz_driver.dir/driver.c.o \n/usr/lib/llvm-18/bin/clang-18  -I<WORKSPACE>/workspaces/ws_one_shot/libarchive/libarchive -I<WORKSPACE>/workspaces/ws_one_shot/libarchive/libarchive/. -O2 -g -DNDEBUG -O1 -g -fno-omit-frame-pointer -fsanitize=fuzzer-no-link,address -fprofile-instr-generate -fcoverage-mapping -ffile-prefix-map=<WORKSPACE>/workspaces/ws_one_shot=. -fcoverage-compilation-dir=. -MD -MT CMakeFiles/fuzz_driver.dir/driver.c.o -MF CMakeFiles/fuzz_driver.dir/driver.c.o.d -o CMakeFiles/fuzz_driver.dir/driver.c.o -c <WORKSPACE>/workspaces/ws_one_shot/fuzz/driver.c\n<WORKSPACE>/workspaces/ws_one_shot/fuzz/driver.c:150:63: error: incompatible function pointer types passing 'la_int64_t (struct archive *, void *, la_int64_t, int)' (aka 'long (struct archive *, void *, long, int)') to parameter of type 'archive_switch_callback *' (aka 'int (*)(struct archive *, void *, void *)') [-Wincompatible-function-pointer-types]\n  150 |         if (cd.do_switch) archive_read_set_switch_callback(a, cb_seek);\n      |                                                               ^~~~~~~\n<WORKSPACE>/workspaces/ws_one_shot/libarchive/libarchive/archive.h:543:30: note: passing argument to parameter here\n  543 |     archive_switch_callback *);\n      |                              ^\n1 error generated.\nninja: build stopped: subcommand failed.",
      "rationale": "Rationale: The starter only exercises the happy path of `archive_read_next_header` + `archive_read_data` with the default tar reader, missing the many option/format variants, callback-based I/O, seeking, and entry-inspection APIs that drive `archive_read.c` and the tar reader's branchy code. I'll add a deterministic PRNG-driven \"mode\" selector that varies format support (tar/gnutar/all), options (`compat-2x`, `hdrcharset`, `mac-ext`, `read_concatenated_archives`), open method (`open_memory`, `op",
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
          "branch_pct": 0.0
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 0,
            "lines_total": 1160,
            "line_pct": 0.0,
            "funcs_covered": 0,
            "funcs_total": 55,
            "func_pct": 0.0
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 0,
            "lines_total": 2496,
            "line_pct": 0.0,
            "funcs_covered": 0,
            "funcs_total": 56,
            "func_pct": 0.0
          }
        }
      },
      "token_usage": {
        "api_calls": 1,
        "prompt_tokens": 1538,
        "completion_tokens": 4096,
        "cache_hit_tokens": 1404,
        "total_tokens": 5634,
        "total_latency_sec": 9.53
      },
      "bugs_triggered": 0,
      "bugs_reached": 0
    },
    "v1": {
      "label_zh": "Agent v1（基础闭环）",
      "label_en": "Agent v1 (Basic Loop)",
      "short": "Agent v1",
      "compile_ok": true,
      "fuzz_ok": true,
      "coverage": {
        "total": {
          "lines_covered": 1238,
          "lines_total": 3656,
          "line_pct": 33.86,
          "funcs_covered": 66,
          "funcs_total": 111,
          "func_pct": 59.46,
          "branches_covered": 481,
          "branches_total": 1830,
          "branch_pct": 26.28
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 724,
            "lines_total": 1160,
            "line_pct": 62.41,
            "funcs_covered": 44,
            "funcs_total": 55,
            "func_pct": 80,
            "branches_covered": 256,
            "branches_total": 486,
            "branch_pct": 52.67
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 514,
            "lines_total": 2496,
            "line_pct": 20.59,
            "funcs_covered": 22,
            "funcs_total": 56,
            "func_pct": 39.29,
            "branches_covered": 225,
            "branches_total": 1344,
            "branch_pct": 16.74
          }
        }
      },
      "best_coverage": {
        "total": {
          "lines_covered": 1245,
          "lines_total": 3656,
          "line_pct": 34.05,
          "funcs_covered": 66,
          "funcs_total": 111,
          "func_pct": 59.46,
          "branches_covered": 486,
          "branches_total": 1830,
          "branch_pct": 26.56
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 728,
            "lines_total": 1160,
            "line_pct": 62.76,
            "funcs_covered": 44,
            "funcs_total": 55,
            "func_pct": 80,
            "branches_covered": 258,
            "branches_total": 486,
            "branch_pct": 53.09
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 517,
            "lines_total": 2496,
            "line_pct": 20.71,
            "funcs_covered": 22,
            "funcs_total": 56,
            "func_pct": 39.29,
            "branches_covered": 228,
            "branches_total": 1344,
            "branch_pct": 16.96
          }
        }
      },
      "stats": {
        "fuzz_rounds": 3,
        "compile_attempts": 3,
        "compile_successes": 2,
        "sanitizer_failures": 1,
        "hotspot_calls": 0,
        "seed_gen_calls": 0
      },
      "token_usage": {
        "api_calls": 36,
        "prompt_tokens": 2094496,
        "completion_tokens": 100640,
        "cache_hit_tokens": 1945984,
        "total_tokens": 2195136,
        "total_latency_sec": 262.75
      },
      "rounds": [
        {
          "round": 0,
          "hypothesis": "Baseline B0",
          "compile_ok": true,
          "fuzz_ok": true,
          "coverage": {
            "total": {
              "lines_covered": 1046,
              "lines_total": 3656,
              "line_pct": 28.61,
              "funcs_covered": 52,
              "funcs_total": 111,
              "func_pct": 46.85,
              "branches_covered": 394,
              "branches_total": 1830,
              "branch_pct": 21.53
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 559,
                "lines_total": 1160,
                "line_pct": 48.19,
                "funcs_covered": 32,
                "funcs_total": 55,
                "func_pct": 58.18,
                "branches_covered": 177,
                "branches_total": 486,
                "branch_pct": 36.42
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 487,
                "lines_total": 2496,
                "line_pct": 19.51,
                "funcs_covered": 20,
                "funcs_total": 56,
                "func_pct": 35.71,
                "branches_covered": 217,
                "branches_total": 1344,
                "branch_pct": 16.15
              }
            }
          },
          "best_lines": 1046,
          "trace": {
            "tools": [],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 1,
          "hypothesis": "Richer driver exercising options, callback open, data_block/seek, and entry inspection should raise tar coverage substantially.",
          "compile_ok": false,
          "fuzz_ok": false,
          "sanitizer_kind": "none",
          "coverage": {},
          "best_lines": 0,
          "improved_best": false,
          "corpus_seed_count": 0,
          "trace": {
            "tools": [
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [
              "[1/2] Building C object CMakeFiles/fuzz_driver.dir/driver.c.o\nFAILED: CMakeFiles/fuzz_driver.dir/driver.c.o \n/usr/lib/llvm-18/bin/clang-18  -I<WORKSPACE>/workspaces/ws_agent_v1/lib"
            ],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 2,
          "hypothesis": "Fixed includes; richer driver should raise tar coverage.",
          "compile_ok": true,
          "fuzz_ok": false,
          "sanitizer_kind": "asan_error",
          "coverage": {},
          "best_lines": 1046,
          "improved_best": false,
          "corpus_seed_count": 3,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [
              "asan_error: ==7236==ERROR: AddressSanitizer: SEGV on unknown address 0x000000000000 (pc 0x5e4d0bb5a7b8 bp 0x7ffcc88eca90 sp 0x7ffcc88eca90 T0)"
            ],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 3,
          "hypothesis": "Fix fflags NULL deref; expect coverage jump.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 1245,
              "lines_total": 3656,
              "line_pct": 34.05,
              "funcs_covered": 66,
              "funcs_total": 111,
              "func_pct": 59.46,
              "branches_covered": 486,
              "branches_total": 1830,
              "branch_pct": 26.56
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 728,
                "lines_total": 1160,
                "line_pct": 62.76,
                "funcs_covered": 44,
                "funcs_total": 55,
                "func_pct": 80,
                "branches_covered": 258,
                "branches_total": 486,
                "branch_pct": 53.09
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 517,
                "lines_total": 2496,
                "line_pct": 20.71,
                "funcs_covered": 22,
                "funcs_total": 56,
                "func_pct": 39.29,
                "branches_covered": 228,
                "branches_total": 1344,
                "branch_pct": 16.96
              }
            }
          },
          "best_lines": 1245,
          "improved_best": true,
          "corpus_seed_count": 3,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        }
      ],
      "bugs_triggered": 1,
      "bugs_reached": 1
    },
    "v2_no_seedgen": {
      "label_zh": "Agent v2（去种子合成消融）",
      "label_en": "Agent v2 (No Seed Synth)",
      "short": "v2 (-Seed)",
      "compile_ok": true,
      "fuzz_ok": true,
      "coverage": {
        "total": {
          "lines_covered": 2118,
          "lines_total": 3656,
          "line_pct": 57.93,
          "funcs_covered": 84,
          "funcs_total": 111,
          "func_pct": 75.68,
          "branches_covered": 905,
          "branches_total": 1830,
          "branch_pct": 49.45
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 744,
            "lines_total": 1160,
            "line_pct": 64.14,
            "funcs_covered": 42,
            "funcs_total": 55,
            "func_pct": 76.36,
            "branches_covered": 263,
            "branches_total": 486,
            "branch_pct": 54.12
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 1374,
            "lines_total": 2496,
            "line_pct": 55.05,
            "funcs_covered": 42,
            "funcs_total": 56,
            "func_pct": 75,
            "branches_covered": 642,
            "branches_total": 1344,
            "branch_pct": 47.77
          }
        }
      },
      "best_coverage": {
        "total": {
          "lines_covered": 2118,
          "lines_total": 3656,
          "line_pct": 57.93,
          "funcs_covered": 84,
          "funcs_total": 111,
          "func_pct": 75.68,
          "branches_covered": 905,
          "branches_total": 1830,
          "branch_pct": 49.45
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 744,
            "lines_total": 1160,
            "line_pct": 64.14,
            "funcs_covered": 42,
            "funcs_total": 55,
            "func_pct": 76.36,
            "branches_covered": 263,
            "branches_total": 486,
            "branch_pct": 54.12
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 1374,
            "lines_total": 2496,
            "line_pct": 55.05,
            "funcs_covered": 42,
            "funcs_total": 56,
            "func_pct": 75,
            "branches_covered": 642,
            "branches_total": 1344,
            "branch_pct": 47.77
          }
        }
      },
      "stats": {
        "fuzz_rounds": 6,
        "compile_attempts": 6,
        "compile_successes": 6,
        "sanitizer_failures": 0,
        "hotspot_calls": 6,
        "seed_gen_calls": 0
      },
      "token_usage": {
        "api_calls": 36,
        "prompt_tokens": 1473620,
        "completion_tokens": 59736,
        "cache_hit_tokens": 1407616,
        "total_tokens": 1533356,
        "total_latency_sec": 145.16
      },
      "rounds": [
        {
          "round": 0,
          "hypothesis": "Baseline B0",
          "compile_ok": true,
          "fuzz_ok": true,
          "coverage": {
            "total": {
              "lines_covered": 1046,
              "lines_total": 3656,
              "line_pct": 28.61,
              "funcs_covered": 52,
              "funcs_total": 111,
              "func_pct": 46.85,
              "branches_covered": 394,
              "branches_total": 1830,
              "branch_pct": 21.53
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 559,
                "lines_total": 1160,
                "line_pct": 48.19,
                "funcs_covered": 32,
                "funcs_total": 55,
                "func_pct": 58.18,
                "branches_covered": 177,
                "branches_total": 486,
                "branch_pct": 36.42
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 487,
                "lines_total": 2496,
                "line_pct": 19.51,
                "funcs_covered": 20,
                "funcs_total": 56,
                "func_pct": 35.71,
                "branches_covered": 217,
                "branches_total": 1344,
                "branch_pct": 16.15
              }
            }
          },
          "best_lines": 1046,
          "trace": {
            "tools": [],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 1,
          "hypothesis": "Richer driver exercising all formats/filters, custom callbacks, seek, data_block, and tar options plus PAX dictionary should reach pax_attribute/header_pax_records and archive_read seek paths.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 936,
              "lines_total": 3656,
              "line_pct": 25.6,
              "funcs_covered": 57,
              "funcs_total": 111,
              "func_pct": 51.35,
              "branches_covered": 345,
              "branches_total": 1830,
              "branch_pct": 18.85
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 744,
                "lines_total": 1160,
                "line_pct": 64.14,
                "funcs_covered": 45,
                "funcs_total": 55,
                "func_pct": 81.82,
                "branches_covered": 258,
                "branches_total": 486,
                "branch_pct": 53.09
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 192,
                "lines_total": 2496,
                "line_pct": 7.69,
                "funcs_covered": 12,
                "funcs_total": 56,
                "func_pct": 21.43,
                "branches_covered": 87,
                "branches_total": 1344,
                "branch_pct": 6.47
              }
            }
          },
          "best_lines": 1046,
          "improved_best": false,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "write_driver",
              "update_dictionary",
              "add_text_seed",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (486 missed)",
              "header_pax_records (236 missed)",
              "tar_read_header (136 missed)",
              "header_common (113 missed)",
              "__archive_read_filter_seek (100 missed)"
            ]
          }
        },
        {
          "round": 2,
          "hypothesis": "Keeping full buffer intact (variant from hash, not consumed byte) restores tar format detection while retaining the archive_read.c callback/seek gains.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 1317,
              "lines_total": 3656,
              "line_pct": 36.02,
              "funcs_covered": 68,
              "funcs_total": 111,
              "func_pct": 61.26,
              "branches_covered": 518,
              "branches_total": 1830,
              "branch_pct": 28.31
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 786,
                "lines_total": 1160,
                "line_pct": 67.76,
                "funcs_covered": 45,
                "funcs_total": 55,
                "func_pct": 81.82,
                "branches_covered": 286,
                "branches_total": 486,
                "branch_pct": 58.85
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 531,
                "lines_total": 2496,
                "line_pct": 21.27,
                "funcs_covered": 23,
                "funcs_total": 56,
                "func_pct": 41.07,
                "branches_covered": 232,
                "branches_total": 1344,
                "branch_pct": 17.26
              }
            }
          },
          "best_lines": 1317,
          "improved_best": true,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 3,
          "hypothesis": "Synthesizing valid PAX 'x'/'g' extension archives with correct checksums will finally exercise header_pax_records and pax_attribute (currently 0%).",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 1828,
              "lines_total": 3656,
              "line_pct": 50,
              "funcs_covered": 81,
              "funcs_total": 111,
              "func_pct": 72.97,
              "branches_covered": 763,
              "branches_total": 1830,
              "branch_pct": 41.69
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 768,
                "lines_total": 1160,
                "line_pct": 66.21,
                "funcs_covered": 43,
                "funcs_total": 55,
                "func_pct": 78.18,
                "branches_covered": 274,
                "branches_total": 486,
                "branch_pct": 56.38
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1060,
                "lines_total": 2496,
                "line_pct": 42.47,
                "funcs_covered": 38,
                "funcs_total": 56,
                "func_pct": 67.86,
                "branches_covered": 489,
                "branches_total": 1344,
                "branch_pct": 36.38
              }
            }
          },
          "best_lines": 1828,
          "improved_best": true,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (486 missed)",
              "header_pax_records (236 missed)",
              "tar_read_header (134 missed)",
              "header_common (113 missed)",
              "header_Solaris_ACL (80 missed)"
            ]
          }
        },
        {
          "round": 4,
          "hypothesis": "Adding synthetic GNU-format, Solaris ACL, and rich PAX (sparse/ACL/xattr/base64) archives will cover header_gnutar, header_Solaris_ACL, base64_decode, and more of pax_attribute.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2070,
              "lines_total": 3656,
              "line_pct": 56.62,
              "funcs_covered": 84,
              "funcs_total": 111,
              "func_pct": 75.68,
              "branches_covered": 883,
              "branches_total": 1830,
              "branch_pct": 48.25
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 735,
                "lines_total": 1160,
                "line_pct": 63.36,
                "funcs_covered": 43,
                "funcs_total": 55,
                "func_pct": 78.18,
                "branches_covered": 259,
                "branches_total": 486,
                "branch_pct": 53.29
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1335,
                "lines_total": 2496,
                "line_pct": 53.49,
                "funcs_covered": 41,
                "funcs_total": 56,
                "func_pct": 73.21,
                "branches_covered": 624,
                "branches_total": 1344,
                "branch_pct": 46.43
              }
            }
          },
          "best_lines": 2070,
          "improved_best": true,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "write_driver",
              "write_driver",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (341 missed)",
              "header_pax_records (113 missed)",
              "header_common (111 missed)",
              "tar_read_header (108 missed)",
              "header_Solaris_ACL (80 missed)"
            ]
          }
        },
        {
          "round": 5,
          "hypothesis": "Valid base64-encoded ACL values should finally exercise pax_attribute_SCHILY_acl and base64_decode; hdrcharset BINARY/UTF-8 records cover more pax_attribute branches.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2118,
              "lines_total": 3656,
              "line_pct": 57.93,
              "funcs_covered": 84,
              "funcs_total": 111,
              "func_pct": 75.68,
              "branches_covered": 905,
              "branches_total": 1830,
              "branch_pct": 49.45
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 744,
                "lines_total": 1160,
                "line_pct": 64.14,
                "funcs_covered": 42,
                "funcs_total": 55,
                "func_pct": 76.36,
                "branches_covered": 263,
                "branches_total": 486,
                "branch_pct": 54.12
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1374,
                "lines_total": 2496,
                "line_pct": 55.05,
                "funcs_covered": 42,
                "funcs_total": 56,
                "func_pct": 75,
                "branches_covered": 642,
                "branches_total": 1344,
                "branch_pct": 47.77
              }
            }
          },
          "best_lines": 2118,
          "improved_best": true,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "write_driver",
              "write_driver",
              "write_driver",
              "write_driver",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (252 missed)",
              "header_pax_records (111 missed)",
              "tar_read_header (88 missed)",
              "__archive_read_filter_seek (64 missed)",
              "pax_attribute_SCHILY_acl (57 missed)"
            ]
          }
        },
        {
          "round": 6,
          "hypothesis": "Corrected base64 ACL value (dXNlcjo6cnd4Cg== = \"user::rwx\\n\") should finally exercise pax_attribute_SCHILY_acl and base64_decode.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2118,
              "lines_total": 3656,
              "line_pct": 57.93,
              "funcs_covered": 84,
              "funcs_total": 111,
              "func_pct": 75.68,
              "branches_covered": 905,
              "branches_total": 1830,
              "branch_pct": 49.45
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 744,
                "lines_total": 1160,
                "line_pct": 64.14,
                "funcs_covered": 42,
                "funcs_total": 55,
                "func_pct": 76.36,
                "branches_covered": 263,
                "branches_total": 486,
                "branch_pct": 54.12
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1374,
                "lines_total": 2496,
                "line_pct": 55.05,
                "funcs_covered": 42,
                "funcs_total": 56,
                "func_pct": 75,
                "branches_covered": 642,
                "branches_total": 1344,
                "branch_pct": 47.77
              }
            }
          },
          "best_lines": 2118,
          "improved_best": false,
          "corpus_seed_count": 4,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "write_driver",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (234 missed)",
              "header_pax_records (111 missed)",
              "tar_read_header (89 missed)",
              "pax_attribute_SCHILY_acl (57 missed)",
              "archive_read_open1 (57 missed)"
            ]
          }
        }
      ],
      "bugs_triggered": 2,
      "bugs_reached": 3
    },
    "v2": {
      "label_zh": "Agent v2（热点 + 种子合成 + 回滚）",
      "label_en": "Agent v2 (Hotspots + Seed Synth + Rollback)",
      "short": "Agent v2",
      "compile_ok": true,
      "fuzz_ok": true,
      "coverage": {
        "total": {
          "lines_covered": 2771,
          "lines_total": 3656,
          "line_pct": 75.79,
          "funcs_covered": 108,
          "funcs_total": 111,
          "func_pct": 97.3,
          "branches_covered": 1208,
          "branches_total": 1830,
          "branch_pct": 66.01
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 915,
            "lines_total": 1160,
            "line_pct": 78.88,
            "funcs_covered": 53,
            "funcs_total": 55,
            "func_pct": 96.36,
            "branches_covered": 329,
            "branches_total": 486,
            "branch_pct": 67.7
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 1856,
            "lines_total": 2496,
            "line_pct": 74.36,
            "funcs_covered": 55,
            "funcs_total": 56,
            "func_pct": 98.21,
            "branches_covered": 879,
            "branches_total": 1344,
            "branch_pct": 65.4
          }
        }
      },
      "best_coverage": {
        "total": {
          "lines_covered": 2769,
          "lines_total": 3656,
          "line_pct": 75.74,
          "funcs_covered": 108,
          "funcs_total": 111,
          "func_pct": 97.3,
          "branches_covered": 1219,
          "branches_total": 1830,
          "branch_pct": 66.61
        },
        "files": {
          "archive_read.c": {
            "lines_covered": 915,
            "lines_total": 1160,
            "line_pct": 78.88,
            "funcs_covered": 53,
            "funcs_total": 55,
            "func_pct": 96.36,
            "branches_covered": 329,
            "branches_total": 486,
            "branch_pct": 67.7
          },
          "archive_read_support_format_tar.c": {
            "lines_covered": 1854,
            "lines_total": 2496,
            "line_pct": 74.28,
            "funcs_covered": 55,
            "funcs_total": 56,
            "func_pct": 98.21,
            "branches_covered": 890,
            "branches_total": 1344,
            "branch_pct": 66.22
          }
        }
      },
      "stats": {
        "fuzz_rounds": 8,
        "compile_attempts": 8,
        "compile_successes": 6,
        "sanitizer_failures": 1,
        "hotspot_calls": 4,
        "seed_gen_calls": 7
      },
      "token_usage": {
        "api_calls": 33,
        "prompt_tokens": 1466562,
        "completion_tokens": 46880,
        "cache_hit_tokens": 1400960,
        "total_tokens": 1513442,
        "total_latency_sec": 130.94
      },
      "rounds": [
        {
          "round": 0,
          "hypothesis": "Baseline B0",
          "compile_ok": true,
          "fuzz_ok": true,
          "coverage": {
            "total": {
              "lines_covered": 1046,
              "lines_total": 3656,
              "line_pct": 28.61,
              "funcs_covered": 52,
              "funcs_total": 111,
              "func_pct": 46.85,
              "branches_covered": 394,
              "branches_total": 1830,
              "branch_pct": 21.53
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 559,
                "lines_total": 1160,
                "line_pct": 48.19,
                "funcs_covered": 32,
                "funcs_total": 55,
                "func_pct": 58.18,
                "branches_covered": 177,
                "branches_total": 486,
                "branch_pct": 36.42
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 487,
                "lines_total": 2496,
                "line_pct": 19.51,
                "funcs_covered": 20,
                "funcs_total": 56,
                "func_pct": 35.71,
                "branches_covered": 217,
                "branches_total": 1344,
                "branch_pct": 16.15
              }
            }
          },
          "best_lines": 1046,
          "trace": {
            "tools": [],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 1,
          "hypothesis": "Broaden driver: custom callbacks (read/skip/seek/switch), open_memory2, options, data_block/seek_data, entry metadata inspection.",
          "compile_ok": false,
          "fuzz_ok": false,
          "sanitizer_kind": "none",
          "coverage": {},
          "best_lines": 0,
          "improved_best": false,
          "corpus_seed_count": 0,
          "trace": {
            "tools": [
              "read_source_slice",
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [
              "[1/2] Building C object CMakeFiles/fuzz_driver.dir/driver.c.o\nFAILED: CMakeFiles/fuzz_driver.dir/driver.c.o \n/usr/lib/llvm-18/bin/clang-18  -I<WORKSPACE>/workspaces/ws_agent_v2/lib"
            ],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (486 missed)",
              "header_pax_records (236 missed)",
              "tar_read_header (136 missed)",
              "header_common (113 missed)",
              "__archive_read_filter_seek (100 missed)"
            ]
          }
        },
        {
          "round": 2,
          "hypothesis": "Fixed ACL API usage; broadened driver with callbacks, options, seek_data, metadata inspection.",
          "compile_ok": false,
          "fuzz_ok": false,
          "sanitizer_kind": "none",
          "coverage": {},
          "best_lines": 0,
          "improved_best": false,
          "corpus_seed_count": 0,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [
              "[1/2] Building C object CMakeFiles/fuzz_driver.dir/driver.c.o\nFAILED: CMakeFiles/fuzz_driver.dir/driver.c.o \n/usr/lib/llvm-18/bin/clang-18  -I<WORKSPACE>/workspaces/ws_agent_v2/lib"
            ],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 3,
          "hypothesis": "Corrected ACL API signature; broadened driver with callbacks, options, seek_data, metadata inspection.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 1362,
              "lines_total": 3656,
              "line_pct": 37.25,
              "funcs_covered": 73,
              "funcs_total": 111,
              "func_pct": 65.77,
              "branches_covered": 534,
              "branches_total": 1830,
              "branch_pct": 29.18
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 837,
                "lines_total": 1160,
                "line_pct": 72.16,
                "funcs_covered": 50,
                "funcs_total": 55,
                "func_pct": 90.91,
                "branches_covered": 298,
                "branches_total": 486,
                "branch_pct": 61.32
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 525,
                "lines_total": 2496,
                "line_pct": 21.03,
                "funcs_covered": 23,
                "funcs_total": 56,
                "func_pct": 41.07,
                "branches_covered": 236,
                "branches_total": 1344,
                "branch_pct": 17.56
              }
            }
          },
          "best_lines": 1362,
          "improved_best": true,
          "corpus_seed_count": 3,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 4,
          "hypothesis": "Rich checksum-valid PAX/GNU/sparse/Base-256 seeds plus TAR dictionary should unlock pax_attribute, header_pax_records, header_gnutar, header_Solaris_ACL.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2537,
              "lines_total": 3656,
              "line_pct": 69.39,
              "funcs_covered": 104,
              "funcs_total": 111,
              "func_pct": 93.69,
              "branches_covered": 1117,
              "branches_total": 1830,
              "branch_pct": 61.04
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 860,
                "lines_total": 1160,
                "line_pct": 74.14,
                "funcs_covered": 50,
                "funcs_total": 55,
                "func_pct": 90.91,
                "branches_covered": 312,
                "branches_total": 486,
                "branch_pct": 64.2
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1677,
                "lines_total": 2496,
                "line_pct": 67.19,
                "funcs_covered": 54,
                "funcs_total": 56,
                "func_pct": 96.43,
                "branches_covered": 805,
                "branches_total": 1344,
                "branch_pct": 59.9
              }
            }
          },
          "best_lines": 2537,
          "improved_best": true,
          "corpus_seed_count": 27,
          "trace": {
            "tools": [
              "run_python_seed_generator",
              "update_dictionary",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 24,
            "hotspots_top": []
          }
        },
        {
          "round": 5,
          "hypothesis": "Solaris ACL, GNU sparse 1.0/0.0 variants, SCHILY sparse/ACL/xattr, PAX framing errors should unlock header_Solaris_ACL, gnu_sparse_10_read, pax_attribute sub-branches.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2657,
              "lines_total": 3656,
              "line_pct": 72.68,
              "funcs_covered": 105,
              "funcs_total": 111,
              "func_pct": 94.59,
              "branches_covered": 1162,
              "branches_total": 1830,
              "branch_pct": 63.5
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 860,
                "lines_total": 1160,
                "line_pct": 74.14,
                "funcs_covered": 50,
                "funcs_total": 55,
                "func_pct": 90.91,
                "branches_covered": 312,
                "branches_total": 486,
                "branch_pct": 64.2
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1797,
                "lines_total": 2496,
                "line_pct": 72.0,
                "funcs_covered": 55,
                "funcs_total": 56,
                "func_pct": 98.21,
                "branches_covered": 850,
                "branches_total": 1344,
                "branch_pct": 63.24
              }
            }
          },
          "best_lines": 2657,
          "improved_best": true,
          "corpus_seed_count": 51,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "run_python_seed_generator",
              "run_python_seed_generator",
              "run_python_seed_generator",
              "run_python_seed_generator",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 24,
            "hotspots_top": [
              "pax_attribute (159 missed)",
              "header_common (83 missed)",
              "header_Solaris_ACL (80 missed)",
              "header_pax_records (64 missed)",
              "tar_read_header (60 missed)"
            ]
          }
        },
        {
          "round": 6,
          "hypothesis": "Add callback-data list APIs (set_callback_data2/add/append/prepend + open1) and NFS4 ACL/birthtime/symlink_type inspection to cover archive_read_add_callback_data and open1.",
          "compile_ok": true,
          "fuzz_ok": false,
          "sanitizer_kind": "asan_error",
          "coverage": {},
          "best_lines": 2657,
          "improved_best": false,
          "corpus_seed_count": 51,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [
              "asan_error: ==12530==ERROR: AddressSanitizer: SEGV on unknown address 0x000000000010 (pc 0x5a9ac8ea0853 bp 0x7fffef489620 sp 0x7fffef4895f0 T0)"
            ],
            "seed_added": 0,
            "hotspots_top": [
              "pax_attribute (135 missed)",
              "header_pax_records (58 missed)",
              "archive_read_open1 (57 missed)",
              "header_common (56 missed)",
              "header_Solaris_ACL (48 missed)"
            ]
          }
        },
        {
          "round": 7,
          "hypothesis": "NULL-guard callbacks so callback-data list APIs (set_callback_data2/add/append/prepend + open1) can be exercised safely.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2681,
              "lines_total": 3656,
              "line_pct": 73.33,
              "funcs_covered": 108,
              "funcs_total": 111,
              "func_pct": 97.3,
              "branches_covered": 1171,
              "branches_total": 1830,
              "branch_pct": 63.99
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 910,
                "lines_total": 1160,
                "line_pct": 78.45,
                "funcs_covered": 53,
                "funcs_total": 55,
                "func_pct": 96.36,
                "branches_covered": 326,
                "branches_total": 486,
                "branch_pct": 67.08
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1771,
                "lines_total": 2496,
                "line_pct": 70.95,
                "funcs_covered": 55,
                "funcs_total": 56,
                "func_pct": 98.21,
                "branches_covered": 845,
                "branches_total": 1344,
                "branch_pct": 62.87
              }
            }
          },
          "best_lines": 2681,
          "improved_best": true,
          "corpus_seed_count": 51,
          "trace": {
            "tools": [
              "write_driver",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 0,
            "hotspots_top": []
          }
        },
        {
          "round": 8,
          "hypothesis": "Targeted PAX attribute edge cases (hdrcharset, symlinktype, xattr URL/base64, selinux, SUN.holesdata, sparse map errors, ACL text, long names) should fill pax_attribute and header_Solaris_ACL gaps.",
          "compile_ok": true,
          "fuzz_ok": true,
          "sanitizer_kind": "none",
          "coverage": {
            "total": {
              "lines_covered": 2769,
              "lines_total": 3656,
              "line_pct": 75.74,
              "funcs_covered": 108,
              "funcs_total": 111,
              "func_pct": 97.3,
              "branches_covered": 1219,
              "branches_total": 1830,
              "branch_pct": 66.61
            },
            "files": {
              "archive_read.c": {
                "lines_covered": 915,
                "lines_total": 1160,
                "line_pct": 78.88,
                "funcs_covered": 53,
                "funcs_total": 55,
                "func_pct": 96.36,
                "branches_covered": 329,
                "branches_total": 486,
                "branch_pct": 67.7
              },
              "archive_read_support_format_tar.c": {
                "lines_covered": 1854,
                "lines_total": 2496,
                "line_pct": 74.28,
                "funcs_covered": 55,
                "funcs_total": 56,
                "func_pct": 98.21,
                "branches_covered": 890,
                "branches_total": 1344,
                "branch_pct": 66.22
              }
            }
          },
          "best_lines": 2769,
          "improved_best": true,
          "corpus_seed_count": 75,
          "trace": {
            "tools": [
              "get_coverage_hotspots",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "read_source_slice",
              "run_python_seed_generator",
              "run_python_seed_generator",
              "build_and_fuzz"
            ],
            "errors": [],
            "seed_added": 24,
            "hotspots_top": [
              "pax_attribute (139 missed)",
              "archive_read_open1 (57 missed)",
              "header_common (56 missed)",
              "header_pax_records (53 missed)",
              "header_Solaris_ACL (48 missed)"
            ]
          }
        }
      ],
      "bugs_triggered": 5,
      "bugs_reached": 5
    }
  },
  "pilot": {
    "v1": {
      "steps": 36,
      "read_calls": 35,
      "fuzz_calls": 0,
      "total_tokens": 1732310
    },
    "v2": {
      "steps": 36,
      "read_calls": 33,
      "fuzz_calls": 2,
      "total_tokens": 1949131
    }
  },
  "bugs_matrix": [
    {
      "id": "BUG-01",
      "tier": "Tier-1 (Basic USTAR)",
      "file": "libarchive/libarchive/archive_read_support_format_tar.c",
      "function": "header_ustar",
      "vulnerability_class": "Off-by-one / missing-slash prefix-name join (CWE-193)",
      "description": "Triggered when a USTAR header specifies a non-empty prefix field not terminated with '/'.",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        }
      }
    },
    {
      "id": "BUG-02",
      "tier": "Tier-2 (Reader API)",
      "file": "libarchive/libarchive/archive_read_support_format_tar.c",
      "function": "archive_read_format_tar_options",
      "vulnerability_class": "Format option state mismatch (CWE-665)",
      "description": "Triggered when the driver configures TAR reader options via archive_read_set_options / archive_read_set_format_option.",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 17258,
          "triggered": 17258
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 8555,
          "triggered": 8555
        },
        "v2": {
          "compile_ok": true,
          "reached": 22567,
          "triggered": 22567
        }
      }
    },
    {
      "id": "BUG-03",
      "tier": "Tier-2 (Reader API)",
      "file": "libarchive/libarchive/archive_read.c",
      "function": "archive_seek_data",
      "vulnerability_class": "Unchecked seek-data state transition (CWE-754)",
      "description": "Triggered when the driver invokes archive_seek_data() in ARCHIVE_STATE_DATA with a non-trivial offset or whence.",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 14125,
          "triggered": 0
        },
        "v2": {
          "compile_ok": true,
          "reached": 3358,
          "triggered": 2236
        }
      }
    },
    {
      "id": "BUG-04",
      "tier": "Tier-3 (Deep PAX Format)",
      "file": "libarchive/libarchive/archive_read_support_format_tar.c",
      "function": "pax_attribute",
      "vulnerability_class": "PAX extended key=value parser edge case (CWE-125)",
      "description": "Triggered when parsing a valid checksum-verified PAX 'x'/'g' extended header with a key=value attribute.",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 81959,
          "triggered": 74951
        },
        "v2": {
          "compile_ok": true,
          "reached": 30769,
          "triggered": 29007
        }
      }
    },
    {
      "id": "BUG-05",
      "tier": "Tier-3 (Deep GNU Format)",
      "file": "libarchive/libarchive/archive_read_support_format_tar.c",
      "function": "header_gnu_longname",
      "vulnerability_class": "GNU 'L' longname >100B buffer boundary (CWE-120)",
      "description": "Triggered when parsing a checksum-verified GNU 'L' long filename header exceeding the 100-byte USTAR name limit.",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2": {
          "compile_ok": true,
          "reached": 454,
          "triggered": 141
        }
      }
    },
    {
      "id": "BUG-06",
      "tier": "Tier-3 (Deep Base-256)",
      "file": "libarchive/libarchive/archive_read_support_format_tar.c",
      "function": "tar_atol256",
      "vulnerability_class": "Base-256 signed integer sign-extension overflow (CWE-190)",
      "description": "Triggered when decoding a checksum-verified TAR header containing a base-256 encoded numeric field (high bit 0x80 set).",
      "results": {
        "b0": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "oneshot": {
          "compile_ok": false,
          "reached": 0,
          "triggered": 0
        },
        "v1": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2_no_seedgen": {
          "compile_ok": true,
          "reached": 0,
          "triggered": 0
        },
        "v2": {
          "compile_ok": true,
          "reached": 576,
          "triggered": 576
        }
      }
    }
  ],
  "assets": {
    "b0": {
      "driver_lines": 30,
      "driver_code": "#include <archive.h>\n#include <archive_entry.h>\n#include <stddef.h>\n#include <stdint.h>\n\n/* Starter: read entries from an in-memory TAR stream. */\nint LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {\n    struct archive *reader = archive_read_new();\n    if (reader == NULL) {\n        return 0;\n    }\n\n    if (archive_read_support_format_tar(reader) == ARCHIVE_OK &&\n        archive_read_open_memory(reader, data, size) == ARCHIVE_OK) {\n        char chunk[512];\n        struct archive_entry *entry = NULL;\n        for (unsigned i = 0; i < 32; ++i) {\n            if (archive_read_next_header(reader, &entry) != ARCHIVE_OK) {\n                break;\n            }\n            if (archive_entry_filetype(entry) == AE_IFREG) {\n                if (archive_read_data(reader, chunk, sizeof(chunk)) < 0) {\n                    break;\n                }\n            }\n        }\n    }\n    archive_read_free(reader);\n    return 0;\n}\n",
      "dict_entries": 5,
      "dict_text": "\"\\x75\\x73\\x74\\x61\\x72\\x00\"\n\"\\x30\\x30\"\n\"\\x30\\x30\\x30\\x30\\x36\\x34\\x34\"\n\"\\x30\\x30\\x30\\x30\\x37\\x35\\x35\"\n\"\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\"\n",
      "corpus_count": 3,
      "corpus": [
        {
          "name": "blocks.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "single.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "two-files.tar",
          "bytes": 10240,
          "category": "starter"
        }
      ]
    },
    "v1": {
      "driver_lines": 209,
      "driver_code": "#include <archive.h>\n#include <archive_entry.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdlib.h>\n#include <string.h>\n\n/* In-memory callback client data; must outlive archive_read_free(). */\nstruct mem {\n    const uint8_t *data;\n    size_t size;\n    size_t pos;\n};\n\nstatic la_ssize_t mem_read(struct archive *a, void *cd, const void **buf) {\n    struct mem *m = (struct mem *)cd;\n    size_t avail;\n    (void)a;\n    if (m->pos >= m->size) {\n        *buf = NULL;\n        return 0;\n    }\n    avail = m->size - m->pos;\n    if (avail > 4096)\n        avail = 4096;\n    *buf = m->data + m->pos;\n    m->pos += avail;\n    return (la_ssize_t)avail;\n}\n\nstatic la_int64_t mem_skip(struct archive *a, void *cd, la_int64_t req) {\n    struct mem *m = (struct mem *)cd;\n    size_t avail;\n    (void)a;\n    if (req < 0)\n        return 0;\n    avail = m->size - m->pos;\n    if ((size_t)req > avail)\n        req = (la_int64_t)avail;\n    m->pos += (size_t)req;\n    return req;\n}\n\nstatic la_int64_t mem_seek(struct archive *a, void *cd, la_int64_t off, int whence) {\n    struct mem *m = (struct mem *)cd;\n    la_int64_t base;\n    (void)a;\n    switch (whence) {\n    case SEEK_SET: base = 0; break;\n    case SEEK_CUR: base = (la_int64_t)m->pos; break;\n    case SEEK_END: base = (la_int64_t)m->size; break;\n    default: return -1;\n    }\n    if (off < -base || off > (la_int64_t)m->size - base)\n        return -1;\n    m->pos = (size_t)(base + off);\n    return (la_int64_t)m->pos;\n}\n\nstatic int mem_close(struct archive *a, void *cd) {\n    (void)a; (void)cd;\n    return ARCHIVE_OK;\n}\n\nstatic void inspect_entry(struct archive *r, struct archive_entry *e) {\n    const char *p;\n    unsigned long fl = 0;\n    size_t msz = 0;\n    const void *meta;\n\n    p = archive_entry_pathname(e);\n    (void)p;\n    (void)archive_entry_pathname_utf8(e);\n    (void)archive_entry_symlink(e);\n    (void)archive_entry_hardlink(e);\n    (void)archive_entry_uname(e);\n    (void)archive_entry_gname(e);\n    (void)archive_entry_size(e);\n    (void)archive_entry_mtime(e);\n    (void)archive_entry_mtime_nsec(e);\n    (void)archive_entry_mode(e);\n    (void)archive_entry_filetype(e);\n    (void)archive_entry_uid(e);\n    (void)archive_entry_gid(e);\n    (void)archive_entry_nlink(e);\n    (void)archive_entry_dev(e);\n    (void)archive_entry_ino(e);\n    (void)archive_entry_rdev(e);\n    (void)archive_entry_xattr_count(e);\n    (void)archive_entry_xattr_reset(e);\n    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);\n    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);\n    (void)archive_entry_sparse_count(e);\n    (void)archive_entry_fflags(e, &fl, &p);\n    meta = archive_entry_mac_metadata(e, &msz);\n    (void)meta;\n    (void)archive_read_header_position(r);\n    (void)archive_read_has_encrypted_entries(r);\n    (void)archive_read_format_capabilities(r);\n}\n\nstatic void read_entries(struct archive *r) {\n    struct archive_entry *entry = NULL;\n    char chunk[1024];\n    unsigned i;\n\n    for (i = 0; i < 64; ++i) {\n        int rv = archive_read_next_header(r, &entry);\n        if (rv == ARCHIVE_EOF)\n            break;\n        if (rv < ARCHIVE_WARN)\n            break;\n        inspect_entry(r, entry);\n        if ((i & 1) == 0) {\n            const void *buf;\n            size_t bsz;\n            la_int64_t off;\n            while (archive_read_data_block(r, &buf, &bsz, &off) == ARCHIVE_OK) {\n                if (bsz == 0)\n                    break;\n            }\n        } else {\n            la_ssize_t n;\n            while ((n = archive_read_data(r, chunk, sizeof(chunk))) > 0)\n                ;\n            if (n < 0)\n                break;\n        }\n        if ((i % 3) == 2)\n            (void)archive_seek_data(r, 0, SEEK_SET);\n        (void)archive_read_data_skip(r);\n    }\n}\n\nint LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {\n    struct archive *r;\n    int mode;\n    int fmt;\n\n    if (size < 1)\n        return 0;\n\n    mode = data[0] % 3;\n    fmt = (data[0] / 3) % 3;\n\n    r = archive_read_new();\n    if (r == NULL)\n        return 0;\n\n    if (fmt == 0) {\n        archive_read_support_format_tar(r);\n    } else if (fmt == 1) {\n        archive_read_support_format_gnutar(r);\n    } else {\n        archive_read_support_format_all(r);\n    }\n    archive_read_support_filter_all(r);\n\n    switch ((data[0] >> 1) & 7) {\n    case 0:\n        archive_read_set_options(r, \"tar:compat-2x\");\n        break;\n    case 1:\n        archive_read_set_options(r, \"tar:hdrcharset=UTF-8\");\n        break;\n    case 2:\n        archive_read_set_options(r, \"tar:hdrcharset=BINARY\");\n        break;\n    case 3:\n        archive_read_set_options(r, \"tar:mac-ext\");\n        break;\n    case 4:\n        archive_read_set_options(r, \"tar:read_concatenated_archives\");\n        break;\n    case 5:\n        archive_read_set_format_option(r, \"tar\", \"hdrcharset\", \"UTF-8\");\n        break;\n    default:\n        break;\n    }\n\n    if (mode == 0) {\n        if (archive_read_open_memory(r, data, size) == ARCHIVE_OK)\n            read_entries(r);\n        archive_read_free(r);\n    } else if (mode == 1) {\n        if (archive_read_open_memory2(r, data, size, 512) == ARCHIVE_OK)\n            read_entries(r);\n        archive_read_free(r);\n    } else {\n        struct mem *m = (struct mem *)calloc(1, sizeof(*m));\n        if (m == NULL) {\n            archive_read_free(r);\n            return 0;\n        }\n        m->data = data;\n        m->size = size;\n        archive_read_set_callback_data(r, m);\n        archive_read_set_read_callback(r, mem_read);\n        archive_read_set_skip_callback(r, mem_skip);\n        archive_read_set_seek_callback(r, mem_seek);\n        archive_read_set_close_callback(r, mem_close);\n        if (archive_read_open1(r) == ARCHIVE_OK)\n            read_entries(r);\n        archive_read_free(r);\n        free(m);\n    }\n    return 0;\n}\n",
      "dict_entries": 5,
      "dict_text": "\"\\x75\\x73\\x74\\x61\\x72\\x00\"\n\"\\x30\\x30\"\n\"\\x30\\x30\\x30\\x30\\x36\\x34\\x34\"\n\"\\x30\\x30\\x30\\x30\\x37\\x35\\x35\"\n\"\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\"\n",
      "corpus_count": 3,
      "corpus": [
        {
          "name": "blocks.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "single.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "two-files.tar",
          "bytes": 10240,
          "category": "starter"
        }
      ]
    },
    "v2_no_seedgen": {
      "driver_lines": 218,
      "driver_code": "#include <archive.h>\n#include <archive_entry.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <string.h>\n\nstruct mem_src { const uint8_t *data; size_t size; size_t pos; };\n\nstatic la_ssize_t rd_cb(struct archive *a, void *cd, const void **buf) {\n    struct mem_src *m = (struct mem_src *)cd; size_t rem; (void)a;\n    if (m->pos >= m->size) { *buf = NULL; return 0; }\n    rem = m->size - m->pos; *buf = m->data + m->pos; m->pos = m->size;\n    return (la_ssize_t)rem;\n}\nstatic int64_t sk_cb(struct archive *a, void *cd, int64_t req) {\n    struct mem_src *m = (struct mem_src *)cd; size_t rem; (void)a;\n    if (req < 0) return 0;\n    rem = m->size - m->pos;\n    if ((uint64_t)req > rem) req = (int64_t)rem;\n    m->pos += (size_t)req; return req;\n}\nstatic int64_t se_cb(struct archive *a, void *cd, int64_t off, int wh) {\n    struct mem_src *m = (struct mem_src *)cd; int64_t base, np; (void)a;\n    if (wh == SEEK_SET) base = 0; else if (wh == SEEK_CUR) base = (int64_t)m->pos;\n    else if (wh == SEEK_END) base = (int64_t)m->size; else return -1;\n    np = base + off;\n    if (np < 0 || (uint64_t)np > m->size) return -1;\n    m->pos = (size_t)np; return np;\n}\nstatic int cl_cb(struct archive *a, void *cd) { (void)a; (void)cd; return ARCHIVE_OK; }\n\nstatic void inspect(struct archive *r, struct archive_entry *e) {\n    void *meta; size_t ms = 0;\n    (void)archive_entry_pathname(e); (void)archive_entry_symlink(e);\n    (void)archive_entry_hardlink(e); (void)archive_entry_uname(e);\n    (void)archive_entry_gname(e); (void)archive_entry_size(e);\n    (void)archive_entry_mtime(e); (void)archive_entry_filetype(e);\n    (void)archive_entry_xattr_count(e);\n    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);\n    (void)archive_entry_acl_count(e, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);\n    (void)archive_entry_sparse_count(e);\n    meta = archive_entry_mac_metadata(e, &ms); (void)meta; (void)ms;\n    (void)archive_read_header_position(r);\n}\n\nstatic void run(struct archive *r, const uint8_t *data, size_t size, int cb) {\n    struct mem_src src; char chunk[1024]; struct archive_entry *e = NULL; unsigned i;\n    src.data = data; src.size = size; src.pos = 0;\n    if (cb) {\n        archive_read_set_read_callback(r, rd_cb);\n        archive_read_set_skip_callback(r, sk_cb);\n        archive_read_set_seek_callback(r, se_cb);\n        archive_read_set_close_callback(r, cl_cb);\n        archive_read_set_callback_data(r, &src);\n        if (archive_read_open1(r) != ARCHIVE_OK) return;\n    } else if (archive_read_open_memory(r, data, size) != ARCHIVE_OK) return;\n    for (i = 0; i < 64; ++i) {\n        int rr = archive_read_next_header(r, &e);\n        if (rr == ARCHIVE_EOF) break;\n        if (rr < ARCHIVE_WARN) break;\n        if (rr == ARCHIVE_OK || rr == ARCHIVE_WARN) inspect(r, e);\n        if ((i & 1) == 0) {\n            const void *b = NULL; size_t bs = 0; la_int64_t off = 0; int j;\n            for (j = 0; j < 8; ++j) {\n                int dr = archive_read_data_block(r, &b, &bs, &off);\n                if (dr == ARCHIVE_EOF || dr < ARCHIVE_WARN) break;\n            }\n            (void)archive_seek_data(r, 0, SEEK_SET);\n            (void)archive_read_data(r, chunk, sizeof(chunk));\n        } else {\n            (void)archive_read_data(r, chunk, sizeof(chunk));\n            (void)archive_read_data_skip(r);\n        }\n    }\n    (void)archive_filter_count(r);\n    (void)archive_read_has_encrypted_entries(r);\n    (void)archive_read_format_capabilities(r);\n}\n\nstatic void octal(char *f, size_t len, unsigned long long v) {\n    size_t i; for (i = 0; i < len; ++i) f[i] = '0'; f[len-1] = '\\0'; i = len-1;\n    while (i > 0 && v > 0) { f[--i] = (char)('0' + (v & 7)); v >>= 3; }\n}\nstatic void cksum(unsigned char *h) {\n    unsigned long s = 0; size_t i; char t[8]; int k;\n    for (i = 0; i < 512; ++i) s += (i >= 148 && i < 156) ? ' ' : h[i];\n    t[7] = '\\0';\n    for (k = 6; k >= 0; --k) { t[k] = (char)('0' + (s & 7)); s >>= 3; }\n    memcpy(h + 148, t, 7); h[155] = ' ';\n}\nstatic void hdr(unsigned char *h, const char *name, char tf, unsigned long long sz, int gnu) {\n    memset(h, 0, 512); strncpy((char *)h, name, 99);\n    octal((char *)h + 100, 8, 0644); octal((char *)h + 108, 8, 0);\n    octal((char *)h + 116, 8, 0); octal((char *)h + 124, 12, sz);\n    octal((char *)h + 136, 12, 0); h[156] = (unsigned char)tf;\n    if (gnu) { memcpy(h + 257, \"ustar  \", 7); h[264] = '\\0'; }\n    else { memcpy(h + 257, \"ustar\", 5); h[262] = '\\0'; memcpy(h + 263, \"00\", 2); }\n    cksum(h);\n}\nstatic size_t rec(unsigned char *b, size_t bl, size_t cap, const char *k, const char *v) {\n    size_t kl = strlen(k), vl = strlen(v), rl, d, t, ll; char lb[24];\n    if (bl + kl + vl + 32 > cap) return bl;\n    rl = kl + vl + 4; d = 1; t = rl; while (t >= 10) { t /= 10; d++; }\n    rl = d + kl + vl + 3; d = 1; t = rl; while (t >= 10) { t /= 10; d++; }\n    rl = d + kl + vl + 3; ll = 0;\n    { char tmp[24]; size_t tt = rl; int kk = 0;\n      do { tmp[kk++] = (char)('0' + (tt % 10)); tt /= 10; } while (tt);\n      while (kk > 0) lb[ll++] = tmp[--kk]; }\n    memcpy(b + bl, lb, ll); bl += ll; b[bl++] = ' ';\n    memcpy(b + bl, k, kl); bl += kl; b[bl++] = '=';\n    memcpy(b + bl, v, vl); bl += vl; b[bl++] = '\\n'; return bl;\n}\nstatic void mkval(char *o, const uint8_t *d, size_t sz, unsigned s) {\n    size_t vl = 0, i;\n    for (i = 0; i < 8 && (s*8+i) < sz && vl < 40; ++i) {\n        unsigned char c = d[s*8+i];\n        o[vl++] = (c >= 0x20 && c < 0x7f && c != '\\n') ? (char)c : 'A';\n    }\n    if (vl == 0) { o[0] = 'v'; vl = 1; } o[vl] = '\\0';\n}\n\n/* base64 of \"user::rwx\\ngroup::r-x\\nother::r--\\n\" */\n#define ACL_B64 \"dXNlcjo6cnd4Cmdyb3VwOjp yLXgKb3RoZXI6OnItLS0K\"\n\nstatic size_t build_pax(unsigned char *out, size_t cap, const uint8_t *d, size_t sz, int mode) {\n    size_t pos, bl = 0, pad; unsigned char *body = out + 512; unsigned char h[512];\n    char val[64]; unsigned k;\n    static const char *kb[] = { \"path\",\"linkpath\",\"uname\",\"gname\",\"comment\",\n        \"SCHILY.xattr.user.x\",\"LIBARCHIVE.xattr.user.y\",\"mtime\",\"size\",\"uid\",\"gid\",\n        \"atime\",\"ctime\",\"charset\" };\n    static const char *ks[] = { \"GNU.sparse.numblocks\",\"GNU.sparse.offset\",\n        \"GNU.sparse.numbytes\",\"GNU.sparse.size\",\"GNU.sparse.name\",\"GNU.sparse.realsize\",\n        \"GNU.sparse.major\",\"GNU.sparse.minor\",\"GNU.sparse.map\" };\n    static const char *ka[] = { \"SCHILY.fflags\",\"SCHILY.dev\",\"SCHILY.ino\",\"SCHILY.nlink\",\n        \"SUN.holesdata\",\"RHT.security.selinux\",\"LIBARCHIVE.creationtime\",\n        \"LIBARCHIVE.secureflags\",\"LIBARCHIVE.symlinktype\",\"LIBARCHIVE.digest\" };\n    if (cap < 4096) return 0;\n    if (mode == 0) {\n        for (k = 0; k < sizeof(kb)/sizeof(kb[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,kb[k],val); }\n        bl = rec(body,bl,3500,\"hdrcharset\",\"BINARY\");\n        bl = rec(body,bl,3500,\"hdrcharset\",\"ISO-IR 10646 2000 UTF-8\");\n    } else if (mode == 1) {\n        for (k = 0; k < sizeof(ks)/sizeof(ks[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,ks[k],val); }\n        bl = rec(body,bl,3500,\"GNU.sparse.offset\",\"0\");\n        bl = rec(body,bl,3500,\"GNU.sparse.numbytes\",\"4\");\n        bl = rec(body,bl,3500,\"GNU.sparse.offset\",\"8\");\n        bl = rec(body,bl,3500,\"GNU.sparse.numbytes\",\"4\");\n        bl = rec(body,bl,3500,\"GNU.sparse.map\",\"0,4,8,4\");\n    } else {\n        for (k = 0; k < sizeof(ka)/sizeof(ka[0]); ++k) { mkval(val,d,sz,k); bl = rec(body,bl,3500,ka[k],val); }\n        bl = rec(body,bl,3500,\"SCHILY.acl.access\", ACL_B64);\n        bl = rec(body,bl,3500,\"SCHILY.acl.default\", ACL_B64);\n        bl = rec(body,bl,3500,\"SCHILY.acl.ace\", ACL_B64);\n    }\n    hdr(h, \"PaxHeaders/fuzz\", (mode == 2) ? 'g' : 'x', bl, 0);\n    memcpy(out, h, 512); pad = (bl + 511) & ~(size_t)511;\n    memset(out + 512 + bl, 0, pad - bl); pos = 512 + pad;\n    hdr(h, \"file.txt\", '0', 4, 0); memcpy(out + pos, h, 512); pos += 512;\n    memcpy(out + pos, \"data\", 4); pos += 4; memset(out + pos, 0, 508); pos += 508;\n    memset(out + pos, 0, 1024); pos += 1024; return pos;\n}\nstatic size_t build_gnu(unsigned char *out, size_t cap) {\n    size_t pos = 0; unsigned char h[512]; unsigned t;\n    static const char ty[] = { '0','1','2','3','4','5','6','7','D','M','S','V' };\n    if (cap < 4096) return 0;\n    for (t = 0; t < sizeof(ty); ++t) {\n        unsigned long long fs = (ty[t] == '0') ? 4 : 0;\n        hdr(h, \"gnu_entry\", ty[t], fs, 1); memcpy(out + pos, h, 512); pos += 512;\n        if (fs) { memcpy(out + pos, \"abcd\", 4); pos += 4; memset(out + pos, 0, 508); pos += 508; }\n    }\n    memset(out + pos, 0, 1024); pos += 1024; return pos;\n}\nstatic size_t build_sol(unsigned char *out, size_t cap) {\n    size_t pos, bl; unsigned char h[512]; const char *acl = \"0000644 user::rwx\\ngroup::r-x\\n\";\n    if (cap < 4096) return 0;\n    bl = strlen(acl); hdr(h, \"ACL\", 'A', bl, 0); memcpy(out, h, 512); pos = 512;\n    memcpy(out + pos, acl, bl); pos += bl;\n    { size_t pad = (bl + 511) & ~(size_t)511; memset(out + pos, 0, pad - bl); pos += pad - bl; }\n    hdr(h, \"file.txt\", '0', 4, 0); memcpy(out + pos, h, 512); pos += 512;\n    memcpy(out + pos, \"data\", 4); pos += 4; memset(out + pos, 0, 508); pos += 508;\n    memset(out + pos, 0, 1024); pos += 1024; return pos;\n}\n\nint LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {\n    struct archive *r; int variant;\n    if (size < 1) return 0;\n    variant = (int)((size + data[0] + data[size - 1]) % 12);\n    if (variant >= 6) {\n        unsigned char buf[8192]; size_t n = 0; int s = variant - 6;\n        if (s == 0) n = build_pax(buf, sizeof(buf), data, size, 0);\n        else if (s == 1) n = build_pax(buf, sizeof(buf), data, size, 1);\n        else if (s == 2) n = build_pax(buf, sizeof(buf), data, size, 2);\n        else if (s == 3) n = build_gnu(buf, sizeof(buf));\n        else if (s == 4) n = build_sol(buf, sizeof(buf));\n        else n = build_pax(buf, sizeof(buf), data, size, 0);\n        if (n == 0) return 0;\n        r = archive_read_new(); if (!r) return 0;\n        archive_read_support_format_tar(r); archive_read_support_filter_all(r);\n        if (s == 2) archive_read_set_options(r, \"tar:hdrcharset=UTF-8\");\n        run(r, buf, n, 0); archive_read_free(r); return 0;\n    }\n    r = archive_read_new(); if (!r) return 0;\n    switch (variant) {\n    case 0: archive_read_support_format_tar(r); archive_read_support_filter_none(r); break;\n    case 1: archive_read_support_format_tar(r); archive_read_support_filter_all(r);\n            archive_read_set_options(r, \"tar:hdrcharset=UTF-8\"); break;\n    case 2: archive_read_support_format_gnutar(r); archive_read_support_filter_all(r);\n            archive_read_set_options(r, \"tar:mac-ext\"); break;\n    case 3: archive_read_support_format_all(r); archive_read_support_filter_all(r);\n            archive_read_set_options(r, \"tar:read_concatenated_archives\"); break;\n    case 4: archive_read_support_format_tar(r); archive_read_support_filter_all(r);\n            archive_read_set_options(r, \"tar:compat-2x\"); break;\n    default: archive_read_support_format_all(r); archive_read_support_filter_all(r); break;\n    }\n    run(r, data, size, variant >= 3);\n    archive_read_free(r);\n    return 0;\n}\n",
      "dict_entries": 49,
      "dict_text": "\"\\x75\\x73\\x74\\x61\\x72\\x00\"\n\"\\x75\\x73\\x74\\x61\\x72\\x20\\x20\\x00\"\n\"\\x30\\x30\"\n\"\\x30\\x30\\x30\\x30\\x36\\x34\\x34\"\n\"\\x30\\x30\\x30\\x30\\x37\\x35\\x35\"\n\"\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\"\n\"path=\"\n\"linkpath=\"\n\"size=\"\n\"uid=\"\n\"gid=\"\n\"uname=\"\n\"gname=\"\n\"mtime=\"\n\"atime=\"\n\"ctime=\"\n\"charset=\"\n\"comment=\"\n\"hdrcharset=\"\n\"GNU.sparse.\"\n\"GNU.sparse.numblocks=\"\n\"GNU.sparse.offset=\"\n\"GNU.sparse.numbytes=\"\n\"GNU.sparse.size=\"\n\"GNU.sparse.name=\"\n\"GNU.sparse.realsize=\"\n\"GNU.sparse.major=\"\n\"GNU.sparse.minor=\"\n\"SCHILY.acl.access=\"\n\"SCHILY.acl.default=\"\n\"SCHILY.xattr.\"\n\"SUN.holesdata=\"\n\"LIBARCHIVE.xattr.\"\n\"LIBARCHIVE.creationtime=\"\n\"LIBARCHIVE.secureflags=\"\n\"LIBARCHIVE.symlinktype=\"\n\"LIBARCHIVE.digest=\"\n\"RHT.security.selinux=\"\n\"Mac OS X xattr\"\n\"mac-ext\"\n\"read_concatenated_archives\"\n\"compat-2x\"\n\"\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\"\n\"ustar  \\x00\"\n\"ustar\\x0000\"\n\"x\"\n\"g\"\n\"L\"\n\"K\"\n",
      "corpus_count": 4,
      "corpus": [
        {
          "name": "blocks.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "pax_seed.tar",
          "bytes": 87,
          "category": "pax"
        },
        {
          "name": "single.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "two-files.tar",
          "bytes": 10240,
          "category": "starter"
        }
      ]
    },
    "v2": {
      "driver_lines": 401,
      "driver_code": "#include <archive.h>\n#include <archive_entry.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdlib.h>\n#include <string.h>\n\n/* ------------------------------------------------------------------ */\n/* In-memory client data for custom callbacks.                        */\n/* ------------------------------------------------------------------ */\nstruct memdata {\n    const uint8_t *buf;\n    size_t size;\n    size_t pos;\n    int skip_mode;   /* 0: real skip, 1: skip returns 0, 2: skip returns -1 */\n    int seek_mode;   /* 0: real seek, 1: seek fails */\n};\n\nstatic la_ssize_t cb_read(struct archive *a, void *cd, const void **buff) {\n    struct memdata *m = (struct memdata *)cd;\n    size_t avail;\n    (void)a;\n    if (m == NULL) {\n        *buff = NULL;\n        return 0;\n    }\n    if (m->pos >= m->size) {\n        *buff = NULL;\n        return 0;\n    }\n    avail = m->size - m->pos;\n    if (avail > 4096)\n        avail = 4096;\n    *buff = m->buf + m->pos;\n    m->pos += avail;\n    return (la_ssize_t)avail;\n}\n\nstatic la_int64_t cb_skip(struct archive *a, void *cd, la_int64_t request) {\n    struct memdata *m = (struct memdata *)cd;\n    size_t avail;\n    (void)a;\n    if (m == NULL)\n        return 0;\n    if (m->skip_mode == 1)\n        return 0;\n    if (m->skip_mode == 2)\n        return -1;\n    if (request < 0)\n        return 0;\n    avail = m->size - m->pos;\n    if ((size_t)request > avail)\n        request = (la_int64_t)avail;\n    m->pos += (size_t)request;\n    return request;\n}\n\nstatic la_int64_t cb_seek(struct archive *a, void *cd, la_int64_t offset, int whence) {\n    struct memdata *m = (struct memdata *)cd;\n    la_int64_t base;\n    (void)a;\n    if (m == NULL)\n        return -1;\n    if (m->seek_mode == 1)\n        return -1;\n    switch (whence) {\n    case SEEK_SET: base = 0; break;\n    case SEEK_CUR: base = (la_int64_t)m->pos; break;\n    case SEEK_END: base = (la_int64_t)m->size; break;\n    default: return -1;\n    }\n    base += offset;\n    if (base < 0 || (size_t)base > m->size)\n        return -1;\n    m->pos = (size_t)base;\n    return base;\n}\n\nstatic int cb_close(struct archive *a, void *cd) {\n    (void)a; (void)cd;\n    return ARCHIVE_OK;\n}\n\nstatic int cb_open(struct archive *a, void *cd) {\n    (void)a; (void)cd;\n    return ARCHIVE_OK;\n}\n\nstatic int cb_switch(struct archive *a, void *cd1, void *cd2) {\n    (void)a; (void)cd1; (void)cd2;\n    return ARCHIVE_OK;\n}\n\n/* ------------------------------------------------------------------ */\n/* Lightweight hash over the input (does not consume bytes).          */\n/* ------------------------------------------------------------------ */\nstatic uint32_t hash_input(const uint8_t *data, size_t size) {\n    uint32_t h = 2166136261u;\n    size_t i;\n    for (i = 0; i < size; ++i) {\n        h ^= data[i];\n        h *= 16777619u;\n    }\n    h ^= (uint32_t)size * 2654435761u;\n    return h;\n}\n\nstatic void inspect_entry(struct archive *reader, struct archive_entry *entry) {\n    const char *p;\n    const void *meta;\n    size_t meta_sz = 0;\n    int n;\n\n    p = archive_entry_pathname(entry);\n    (void)p;\n    p = archive_entry_pathname_utf8(entry);\n    (void)p;\n    p = archive_entry_symlink(entry);\n    (void)p;\n    p = archive_entry_hardlink(entry);\n    (void)p;\n    p = archive_entry_uname(entry);\n    (void)p;\n    p = archive_entry_gname(entry);\n    (void)p;\n    (void)archive_entry_size(entry);\n    (void)archive_entry_size_is_set(entry);\n    (void)archive_entry_mtime(entry);\n    (void)archive_entry_mtime_nsec(entry);\n    (void)archive_entry_atime(entry);\n    (void)archive_entry_ctime(entry);\n    (void)archive_entry_birthtime(entry);\n    (void)archive_entry_mode(entry);\n    (void)archive_entry_filetype(entry);\n    (void)archive_entry_uid(entry);\n    (void)archive_entry_gid(entry);\n    (void)archive_entry_dev(entry);\n    (void)archive_entry_ino(entry);\n    (void)archive_entry_nlink(entry);\n    (void)archive_entry_rdev(entry);\n    (void)archive_entry_rdevmajor(entry);\n    (void)archive_entry_rdevminor(entry);\n    (void)archive_entry_symlink_type(entry);\n    {\n        unsigned long fflags_set = 0, fflags_clear = 0;\n        (void)archive_entry_fflags(entry, &fflags_set, &fflags_clear);\n    }\n    (void)archive_entry_strmode(entry);\n\n    n = archive_entry_xattr_count(entry);\n    if (n > 0) {\n        const char *name = NULL;\n        const void *value = NULL;\n        size_t vsize = 0;\n        int i;\n        for (i = 0; i < n && i < 8; ++i) {\n            if (archive_entry_xattr_next(entry, &name, &value, &vsize) != ARCHIVE_OK)\n                break;\n        }\n    }\n    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_ACCESS);\n    if (n > 0) {\n        int type = 0, permset = 0, tag = 0, qual = 0;\n        const char *name = NULL;\n        int i;\n        for (i = 0; i < n && i < 8; ++i) {\n            if (archive_entry_acl_next(entry, ARCHIVE_ENTRY_ACL_TYPE_ACCESS,\n                    &type, &permset, &tag, &qual, &name) != ARCHIVE_OK)\n                break;\n        }\n    }\n    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_DEFAULT);\n    (void)n;\n    n = archive_entry_acl_count(entry, ARCHIVE_ENTRY_ACL_TYPE_NFS4);\n    if (n > 0) {\n        int type = 0, permset = 0, tag = 0, qual = 0;\n        const char *name = NULL;\n        int i;\n        for (i = 0; i < n && i < 8; ++i) {\n            if (archive_entry_acl_next(entry, ARCHIVE_ENTRY_ACL_TYPE_NFS4,\n                    &type, &permset, &tag, &qual, &name) != ARCHIVE_OK)\n                break;\n        }\n    }\n    n = archive_entry_sparse_count(entry);\n    if (n > 0) {\n        la_int64_t off = 0, len = 0;\n        int i;\n        for (i = 0; i < n && i < 8; ++i) {\n            if (archive_entry_sparse_next(entry, &off, &len) != ARCHIVE_OK)\n                break;\n        }\n    }\n    meta = archive_entry_mac_metadata(entry, &meta_sz);\n    (void)meta;\n    (void)meta_sz;\n}\n\nstatic void read_body(struct archive *reader, int mode) {\n    char chunk[1024];\n    int i;\n    if (mode == 0) {\n        for (i = 0; i < 8; ++i) {\n            la_ssize_t r = archive_read_data(reader, chunk, sizeof(chunk));\n            if (r <= 0)\n                break;\n        }\n    } else if (mode == 1) {\n        const void *buff = NULL;\n        size_t sz = 0;\n        la_int64_t off = 0;\n        for (i = 0; i < 8; ++i) {\n            int r = archive_read_data_block(reader, &buff, &sz, &off);\n            if (r != ARCHIVE_OK)\n                break;\n        }\n    } else if (mode == 2) {\n        (void)archive_seek_data(reader, 0, SEEK_SET);\n        (void)archive_read_data(reader, chunk, sizeof(chunk));\n        (void)archive_seek_data(reader, 1, SEEK_CUR);\n        (void)archive_seek_data(reader, -1, SEEK_END);\n        (void)archive_read_data(reader, chunk, sizeof(chunk));\n    } else if (mode == 3) {\n        (void)archive_read_data(reader, chunk, 1);\n        (void)archive_read_data_skip(reader);\n    } else {\n        /* no body read at all */\n    }\n}\n\nstatic void run_session(const uint8_t *data, size_t size, uint32_t h) {\n    struct archive *reader;\n    struct archive_entry *entry = NULL;\n    struct memdata m;\n    int use_cb = (int)((h >> 3) & 1);\n    int fmt_all = (int)((h >> 4) & 1);\n    int body_mode = (int)((h >> 5) & 3);\n    int opt_mode = (int)((h >> 7) & 7);\n    int i;\n\n    reader = archive_read_new();\n    if (reader == NULL)\n        return;\n\n    if (fmt_all) {\n        archive_read_support_format_all(reader);\n    } else {\n        archive_read_support_format_tar(reader);\n        if ((h >> 9) & 1)\n            archive_read_support_format_gnutar(reader);\n    }\n    archive_read_support_filter_all(reader);\n\n    switch (opt_mode) {\n    case 1:\n        archive_read_set_options(reader, \"tar:compat-2x\");\n        break;\n    case 2:\n        archive_read_set_options(reader, \"tar:hdrcharset=UTF-8\");\n        break;\n    case 3:\n        archive_read_set_options(reader, \"tar:hdrcharset=BINARY\");\n        break;\n    case 4:\n        archive_read_set_options(reader, \"tar:mac-ext\");\n        break;\n    case 5:\n        archive_read_set_options(reader, \"read_concatenated_archives\");\n        break;\n    case 6:\n        archive_read_set_format_option(reader, \"tar\", \"hdrcharset\", \"UTF-8\");\n        archive_read_set_option(reader, \"tar\", \"mac-ext\", \"1\");\n        break;\n    case 7:\n        archive_read_set_options(reader, \"tar:compat-2x,read_concatenated_archives\");\n        break;\n    default:\n        break;\n    }\n\n    if (use_cb) {\n        m.buf = data;\n        m.size = size;\n        m.pos = 0;\n        m.skip_mode = (int)((h >> 10) & 3);\n        m.seek_mode = (int)((h >> 12) & 1);\n        (void)archive_read_set_seek_callback(reader, cb_seek);\n        (void)archive_read_set_switch_callback(reader, cb_switch);\n        if (archive_read_open2(reader, &m, cb_open, cb_read, cb_skip, cb_close) != ARCHIVE_OK) {\n            archive_read_free(reader);\n            return;\n        }\n    } else {\n        if ((h >> 13) & 1) {\n            if (archive_read_open_memory2(reader, data, size, 512) != ARCHIVE_OK) {\n                archive_read_free(reader);\n                return;\n            }\n        } else {\n            if (archive_read_open_memory(reader, data, size) != ARCHIVE_OK) {\n                archive_read_free(reader);\n                return;\n            }\n        }\n    }\n\n    (void)archive_read_format_capabilities(reader);\n    (void)archive_read_has_encrypted_entries(reader);\n    (void)archive_read_extract_set_skip_file(reader, 0, 0);\n\n    for (i = 0; i < 24; ++i) {\n        int r = archive_read_next_header(reader, &entry);\n        if (r == ARCHIVE_EOF)\n            break;\n        if (r < ARCHIVE_WARN)\n            break;\n        (void)archive_read_header_position(reader);\n        inspect_entry(reader, entry);\n        read_body(reader, body_mode);\n    }\n\n    {\n        int nf = archive_filter_count(reader);\n        int j;\n        for (j = 0; j < nf && j < 4; ++j) {\n            (void)archive_filter_bytes(reader, j);\n            (void)archive_filter_code(reader, j);\n            (void)archive_filter_name(reader, j);\n        }\n    }\n\n    archive_read_close(reader);\n    archive_read_free(reader);\n}\n\n/* Second session: exercise the callback-data list APIs and open1(). */\nstatic void run_callback_list_session(const uint8_t *data, size_t size, uint32_t h) {\n    struct archive *reader;\n    struct archive_entry *entry = NULL;\n    struct memdata m1, m2;\n    int i;\n\n    reader = archive_read_new();\n    if (reader == NULL)\n        return;\n    archive_read_support_format_tar(reader);\n    archive_read_support_filter_all(reader);\n\n    m1.buf = data; m1.size = size; m1.pos = 0; m1.skip_mode = 0; m1.seek_mode = 0;\n    m2.buf = data; m2.size = size; m2.pos = 0; m2.skip_mode = 0; m2.seek_mode = 0;\n\n    (void)archive_read_set_read_callback(reader, cb_read);\n    (void)archive_read_set_skip_callback(reader, cb_skip);\n    (void)archive_read_set_seek_callback(reader, cb_seek);\n    (void)archive_read_set_close_callback(reader, cb_close);\n    (void)archive_read_set_switch_callback(reader, cb_switch);\n\n    switch ((h >> 3) & 3) {\n    case 0:\n        (void)archive_read_set_callback_data(reader, &m1);\n        break;\n    case 1:\n        (void)archive_read_set_callback_data2(reader, &m1, 2);\n        (void)archive_read_add_callback_data(reader, &m2, 1);\n        break;\n    case 2:\n        (void)archive_read_append_callback_data(reader, &m1);\n        (void)archive_read_append_callback_data(reader, &m2);\n        break;\n    default:\n        (void)archive_read_prepend_callback_data(reader, &m1);\n        (void)archive_read_prepend_callback_data(reader, &m2);\n        break;\n    }\n\n    if (archive_read_open1(reader) != ARCHIVE_OK) {\n        archive_read_free(reader);\n        return;\n    }\n\n    for (i = 0; i < 8; ++i) {\n        int r = archive_read_next_header(reader, &entry);\n        if (r == ARCHIVE_EOF || r < ARCHIVE_WARN)\n            break;\n        inspect_entry(reader, entry);\n        (void)archive_read_data_skip(reader);\n    }\n    archive_read_close(reader);\n    archive_read_free(reader);\n}\n\nint LLVMFuzzerTestOneInput(const uint8_t *data, size_t size) {\n    uint32_t h;\n    if (size == 0)\n        return 0;\n    h = hash_input(data, size);\n    run_session(data, size, h);\n    if ((h >> 14) & 1)\n        run_callback_list_session(data, size, h);\n    return 0;\n}\n",
      "dict_entries": 56,
      "dict_text": "\"\\x75\\x73\\x74\\x61\\x72\\x00\"\n\"\\x75\\x73\\x74\\x61\\x72\\x20\\x20\\x00\"\n\"\\x30\\x30\"\n\"\\x30\\x30\\x30\\x30\\x36\\x34\\x34\"\n\"\\x30\\x30\\x30\\x30\\x37\\x35\\x35\"\n\"\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\\x30\"\n\"ustar\\x0000\"\n\"ustar  \\x00\"\n\"././@LongLink\"\n\"GNUSparseFile.0/\"\n\"PaxHeader\"\n\"GlobalHead\"\n\"ACLHeader\"\n\"GNU.sparse.\"\n\"GNU.sparse.map\"\n\"GNU.sparse.name\"\n\"GNU.sparse.size\"\n\"GNU.sparse.realsize\"\n\"GNU.sparse.major\"\n\"GNU.sparse.minor\"\n\"GNU.sparse.numblocks\"\n\"GNU.sparse.offset\"\n\"GNU.sparse.numbytes\"\n\"LIBARCHIVE.xattr.\"\n\"SCHILY.xattr.\"\n\"SCHILY.acl.access\"\n\"SCHILY.acl.default\"\n\"SCHILY.dev\"\n\"SCHILY.ino\"\n\"SCHILY.nlink\"\n\"SCHILY.fflags\"\n\"SCHILY.filetype\"\n\"SCHILY.realsize\"\n\"SUN.holesdata\"\n\"RHT.security.selinux\"\n\"hdrcharset\"\n\"BINARY\"\n\"UTF-8\"\n\"path=\"\n\"linkpath=\"\n\"size=\"\n\"mtime=\"\n\"atime=\"\n\"ctime=\"\n\"uid=\"\n\"gid=\"\n\"uname=\"\n\"gname=\"\n\"comment=\"\n\"\\x80\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x00\\x05\"\n\"\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\\xff\"\n\"\\x00\\x05\\x16\\x07\"\n\"Mac OS X        \"\n\"compat-2x\"\n\"mac-ext\"\n\"read_concatenated_archives\"\n",
      "corpus_count": 75,
      "corpus": [
        {
          "name": "blocks.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "gen_bad_checksum.tar",
          "bytes": 2048,
          "category": "ustar_other"
        },
        {
          "name": "gen_base256.tar",
          "bytes": 2048,
          "category": "base256"
        },
        {
          "name": "gen_base256_mode.tar",
          "bytes": 2048,
          "category": "base256"
        },
        {
          "name": "gen_base256_neg.tar",
          "bytes": 1536,
          "category": "base256"
        },
        {
          "name": "gen_concat.tar",
          "bytes": 4096,
          "category": "ustar_other"
        },
        {
          "name": "gen_empty.tar",
          "bytes": 1536,
          "category": "ustar_other"
        },
        {
          "name": "gen_gnu_atime_ctime.tar",
          "bytes": 2048,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_dumpdir.tar",
          "bytes": 3072,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_generated.tar",
          "bytes": 10240,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_isextended.tar",
          "bytes": 2048,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_longlink.tar",
          "bytes": 2560,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_longlink_nonul.tar",
          "bytes": 2560,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_longname.tar",
          "bytes": 3072,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_longname_empty.tar",
          "bytes": 3072,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_longname_nonul.tar",
          "bytes": 3072,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_oldsparse.tar",
          "bytes": 2560,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_oldsparse_ext.tar",
          "bytes": 14848,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_realsize.tar",
          "bytes": 2048,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_sparse00.tar",
          "bytes": 3584,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse00_bad.tar",
          "bytes": 3584,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse00b.tar",
          "bytes": 4608,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse01.tar",
          "bytes": 3584,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse10.tar",
          "bytes": 4096,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse10_huge.tar",
          "bytes": 2056,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse10_size.tar",
          "bytes": 4096,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse10_trunc.tar",
          "bytes": 1644,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse10b.tar",
          "bytes": 6144,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_sparse_noext.tar",
          "bytes": 2560,
          "category": "sparse"
        },
        {
          "name": "gen_gnu_types.tar",
          "bytes": 5632,
          "category": "gnu"
        },
        {
          "name": "gen_gnu_volume.tar",
          "bytes": 2560,
          "category": "gnu"
        },
        {
          "name": "gen_mac_meta.tar",
          "bytes": 3072,
          "category": "mac"
        },
        {
          "name": "gen_mac_meta2.tar",
          "bytes": 3072,
          "category": "mac"
        },
        {
          "name": "gen_multi.tar",
          "bytes": 6144,
          "category": "gnu"
        },
        {
          "name": "gen_pax_acl_bad.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_acl_many.tar",
          "bytes": 5632,
          "category": "pax"
        },
        {
          "name": "gen_pax_bad.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_binary.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_comment.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_dev.tar",
          "bytes": 2560,
          "category": "pax"
        },
        {
          "name": "gen_pax_empty_vals.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_fflags_long.tar",
          "bytes": 7680,
          "category": "pax"
        },
        {
          "name": "gen_pax_framing.tar",
          "bytes": 6144,
          "category": "pax"
        },
        {
          "name": "gen_pax_generated.tar",
          "bytes": 10240,
          "category": "pax"
        },
        {
          "name": "gen_pax_global.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_global_local.tar",
          "bytes": 4096,
          "category": "pax"
        },
        {
          "name": "gen_pax_hardlink_data.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_hdrcharset.tar",
          "bytes": 9216,
          "category": "pax"
        },
        {
          "name": "gen_pax_holes.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_holes2.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_holes_bad.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_holes_odd.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_longnames.tar",
          "bytes": 23040,
          "category": "pax"
        },
        {
          "name": "gen_pax_many.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_nonnum.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_schily_ace.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_schily_misc.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_schily_realsize.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_schily_sparse.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_selinux.tar",
          "bytes": 7680,
          "category": "pax"
        },
        {
          "name": "gen_pax_size_bad.tar",
          "bytes": 5632,
          "category": "pax"
        },
        {
          "name": "gen_pax_sparse_bad.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_sparse_bare.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_sparse_major.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_sparse_map_bad.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_sparse_nameonly.tar",
          "bytes": 3584,
          "category": "pax"
        },
        {
          "name": "gen_pax_times.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_times2.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_unknown.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_xattr.tar",
          "bytes": 3072,
          "category": "pax"
        },
        {
          "name": "gen_pax_zero.tar",
          "bytes": 2560,
          "category": "pax"
        },
        {
          "name": "gen_solaris_acl_bad.tar",
          "bytes": 6144,
          "category": "acl"
        },
        {
          "name": "gen_solaris_acl_nfs4.tar",
          "bytes": 3072,
          "category": "acl"
        },
        {
          "name": "single.tar",
          "bytes": 10240,
          "category": "starter"
        },
        {
          "name": "two-files.tar",
          "bytes": 10240,
          "category": "starter"
        }
      ]
    }
  },
  "oneshot_k5": {
    "mode": "oneshot_k",
    "k": 5,
    "compile_successes": 4,
    "fuzz_successes": 4,
    "compile_rate": 0.8,
    "fuzz_pass_rate": 0.8,
    "best_trial": 3,
    "best_lines_covered": 1335,
    "best_line_pct": 36.52,
    "mean_lines_covered": 1189.5,
    "mean_all_trials_lines": 951.6,
    "token_usage": {
      "api_calls": 5,
      "prompt_tokens": 7690,
      "completion_tokens": 20480,
      "cache_hit_tokens": 5744,
      "total_tokens": 28170,
      "total_latency_sec": 48.39
    },
    "trials": [
      {
        "trial": 1,
        "compile_ok": true,
        "fuzz_ok": true,
        "lines_covered": 1272,
        "line_pct": 34.79,
        "funcs_covered": 69,
        "branch_pct": 27.38,
        "compile_error": "",
        "sanitizer": {
          "has_error": false,
          "kind": "none",
          "origin": "none",
          "summary": ""
        },
        "token_usage": {
          "api_calls": 1,
          "prompt_tokens": 1538,
          "completion_tokens": 4096,
          "cache_hit_tokens": 128,
          "total_tokens": 5634,
          "total_latency_sec": 9.18
        }
      },
      {
        "trial": 2,
        "compile_ok": true,
        "fuzz_ok": true,
        "lines_covered": 829,
        "line_pct": 22.68,
        "funcs_covered": 47,
        "branch_pct": 17.32,
        "compile_error": "",
        "sanitizer": {
          "has_error": false,
          "kind": "none",
          "origin": "none",
          "summary": ""
        },
        "token_usage": {
          "api_calls": 1,
          "prompt_tokens": 1538,
          "completion_tokens": 4096,
          "cache_hit_tokens": 1404,
          "total_tokens": 5634,
          "total_latency_sec": 9.9
        }
      },
      {
        "trial": 3,
        "compile_ok": true,
        "fuzz_ok": true,
        "lines_covered": 1335,
        "line_pct": 36.52,
        "funcs_covered": 69,
        "branch_pct": 28.63,
        "compile_error": "",
        "sanitizer": {
          "has_error": false,
          "kind": "none",
          "origin": "none",
          "summary": ""
        },
        "token_usage": {
          "api_calls": 1,
          "prompt_tokens": 1538,
          "completion_tokens": 4096,
          "cache_hit_tokens": 1404,
          "total_tokens": 5634,
          "total_latency_sec": 10.16
        }
      },
      {
        "trial": 4,
        "compile_ok": false,
        "fuzz_ok": false,
        "lines_covered": 0,
        "line_pct": 0.0,
        "funcs_covered": 0,
        "branch_pct": 0.0,
        "compile_error": "[1/2] Building C object CMakeFiles/fuzz_driver.dir/driver.c.o\nFAILED: CMakeFiles/fuzz_driver.dir/driver.c.o \n/usr/lib/llvm-18/bin/clang-18  -I<WORKSPACE>/workspaces/ws_oneshot_k5_t4/libarchive/libarchive -I<WORKSPACE>/workspaces/ws_oneshot_k5_t4/libarchive/libarchive/. -O2 -g -DNDEBUG -O1 -g -fno-omit-frame-pointer -fsanitize=fuzzer-no-link,address -fprofile-i",
        "sanitizer": {},
        "token_usage": {
          "api_calls": 1,
          "prompt_tokens": 1538,
          "completion_tokens": 4096,
          "cache_hit_tokens": 1404,
          "total_tokens": 5634,
          "total_latency_sec": 9.0
        }
      },
      {
        "trial": 5,
        "compile_ok": true,
        "fuzz_ok": true,
        "lines_covered": 1322,
        "line_pct": 36.16,
        "funcs_covered": 70,
        "branch_pct": 27.98,
        "compile_error": "",
        "sanitizer": {
          "has_error": false,
          "kind": "none",
          "origin": "none",
          "summary": ""
        },
        "token_usage": {
          "api_calls": 1,
          "prompt_tokens": 1538,
          "completion_tokens": 4096,
          "cache_hit_tokens": 1404,
          "total_tokens": 5634,
          "total_latency_sec": 10.15
        }
      }
    ]
  }
};
