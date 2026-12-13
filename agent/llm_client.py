"""Zero-dependency OpenAI-compatible client for DeepSeek Chat & Function Calling.

Uses Python standard library `urllib.request` so the repository runs out-of-the-box
on Ubuntu 24.04 / WSL2 without heavy third-party agent frameworks.
"""

from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any


def load_dotenv(env_path: Path) -> None:
    """Minimal .env parser (never overwrites already-set process environment vars)."""
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


@dataclass
class TokenUsage:
    api_calls: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cache_hit_tokens: int = 0
    total_tokens: int = 0
    total_latency_sec: float = 0.0

    def add(self, usage_dict: dict[str, Any], latency: float) -> None:
        self.api_calls += 1
        self.prompt_tokens += int(usage_dict.get("prompt_tokens", 0))
        self.completion_tokens += int(usage_dict.get("completion_tokens", 0))
        self.cache_hit_tokens += int(usage_dict.get("prompt_cache_hit_tokens", 0))
        self.total_tokens += int(usage_dict.get("total_tokens", 0))
        self.total_latency_sec += latency

    def to_dict(self) -> dict[str, Any]:
        return {
            "api_calls": self.api_calls,
            "prompt_tokens": self.prompt_tokens,
            "completion_tokens": self.completion_tokens,
            "cache_hit_tokens": self.cache_hit_tokens,
            "total_tokens": self.total_tokens,
            "total_latency_sec": round(self.total_latency_sec, 2),
        }


class TokenBudgetExceededError(RuntimeError):
    """Raised when cumulative token usage reaches the configured circuit-breaker cap."""


class DeepSeekClient:
    """Thin client for DeepSeek /v1/chat/completions with tool-calling support."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        model: str | None = None,
        timeout_sec: int = 120,
        max_retries: int = 3,
        max_total_tokens: int | None = None,
    ) -> None:
        self.api_key = api_key or os.environ.get("DEEPSEEK_API_KEY", "").strip()
        self.base_url = (base_url or os.environ.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com")).rstrip("/")
        self.model = model or os.environ.get("DEEPSEEK_MODEL", "deepseek-chat")
        self.timeout_sec = timeout_sec
        self.max_retries = max_retries
        self.max_total_tokens = max_total_tokens
        self.usage = TokenUsage()

        if not self.api_key or self.api_key == "your_deepseek_api_key_here":
            raise ValueError("DEEPSEEK_API_KEY is not configured. Copy .env.example to .env and set your key.")

    def chat(
        self,
        messages: list[dict[str, Any]],
        *,
        tools: list[dict[str, Any]] | None = None,
        temperature: float = 0.2,
        max_tokens: int = 4096,
        response_format: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if self.max_total_tokens is not None and self.usage.total_tokens >= self.max_total_tokens:
            raise TokenBudgetExceededError(
                f"Token budget exceeded ({self.usage.total_tokens} >= {self.max_total_tokens})."
            )

        endpoint = f"{self.base_url}/chat/completions"
        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if tools:
            payload["tools"] = tools
            payload["tool_choice"] = "auto"
        if response_format:
            payload["response_format"] = response_format

        body = json.dumps(payload).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }

        last_err: Exception | None = None
        for attempt in range(1, self.max_retries + 1):
            t0 = time.monotonic()
            req = urllib.request.Request(endpoint, data=body, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
                    raw = resp.read().decode("utf-8")
                elapsed = time.monotonic() - t0
                data = json.loads(raw)
                choice = data["choices"][0]
                message = choice["message"]
                self.usage.add(data.get("usage", {}), elapsed)
                return {
                    "message": message,
                    "finish_reason": choice.get("finish_reason"),
                    "usage": data.get("usage", {}),
                    "latency_sec": round(elapsed, 2),
                }
            except (
                urllib.error.HTTPError,
                urllib.error.URLError,
                TimeoutError,
                json.JSONDecodeError,
                KeyError,
                IndexError,
                TypeError,
            ) as exc:
                last_err = exc
                detail = ""
                if isinstance(exc, urllib.error.HTTPError):
                    try:
                        detail = exc.read().decode("utf-8", "replace")[:400]
                    except Exception:
                        detail = ""
                    if exc.code in (400, 401, 403):
                        raise RuntimeError(f"DeepSeek API error {exc.code}: {detail}") from exc
                wait_s = min(15, 2**attempt)
                time.sleep(wait_s)
        raise RuntimeError(f"DeepSeek API failed after {self.max_retries} attempts: {last_err}")
