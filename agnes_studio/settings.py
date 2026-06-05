from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Any
import os

import yaml

from .config import DEFAULT_BASE_URL, SETTINGS_PATH, ensure_dirs


@dataclass
class Settings:
    api_key: str = ""
    base_url: str = DEFAULT_BASE_URL
    timeout: int = 120


def load_settings() -> Settings:
    ensure_dirs()
    values: dict[str, Any] = {}
    if SETTINGS_PATH.exists():
        loaded = yaml.safe_load(SETTINGS_PATH.read_text(encoding="utf-8")) or {}
        if isinstance(loaded, dict):
            values.update(loaded)

    fallback_base_url = str(
        values.get("base_url")
        or values.get("image_base_url")
        or values.get("video_base_url")
        or os.environ.get("AGNES_BASE_URL", DEFAULT_BASE_URL)
    )
    return Settings(
        api_key=str(values.get("api_key") or os.environ.get("AGNES_API_KEY", "")),
        base_url=str(os.environ.get("AGNES_BASE_URL", fallback_base_url)),
        timeout=int(values.get("timeout") or os.environ.get("AGNES_TIMEOUT", 120)),
    )


def save_settings(settings: Settings) -> None:
    ensure_dirs()
    SETTINGS_PATH.write_text(
        yaml.safe_dump(asdict(settings), allow_unicode=True, sort_keys=False),
        encoding="utf-8",
    )
