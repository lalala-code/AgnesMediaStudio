from __future__ import annotations

from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
import json
import mimetypes
import shutil
import uuid

import requests

from .config import ASSETS_DIR, LIBRARY_PATH, UPLOADS_DIR, ensure_dirs


@dataclass
class Asset:
    id: str
    kind: str
    title: str
    source: str
    remote_url: str | None
    local_path: str | None
    mime_type: str | None
    created_at: str
    prompt: str | None = None
    model: str | None = None
    params: dict[str, Any] | None = None
    raw_response: dict[str, Any] | None = None


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_assets() -> list[dict[str, Any]]:
    ensure_dirs()
    if not LIBRARY_PATH.exists():
        return []
    try:
        data = json.loads(LIBRARY_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []
    return data if isinstance(data, list) else []


def save_assets(assets: list[dict[str, Any]]) -> None:
    ensure_dirs()
    LIBRARY_PATH.write_text(json.dumps(assets, ensure_ascii=False, indent=2), encoding="utf-8")


def add_asset(asset: Asset) -> dict[str, Any]:
    assets = load_assets()
    item = asdict(asset)
    assets.insert(0, item)
    save_assets(assets)
    return item


def delete_asset(asset_id: str) -> None:
    assets = load_assets()
    kept = []
    for asset in assets:
        if asset.get("id") == asset_id:
            local_path = asset.get("local_path")
            if local_path:
                path = Path(local_path)
                if path.exists() and path.is_file():
                    path.unlink()
            continue
        kept.append(asset)
    save_assets(kept)


def guess_kind(url_or_path: str, fallback: str = "image") -> str:
    mime_type, _ = mimetypes.guess_type(url_or_path)
    if mime_type and mime_type.startswith("video/"):
        return "video"
    if mime_type and mime_type.startswith("image/"):
        return "image"
    return fallback


def extension_from_url(url: str, fallback_ext: str) -> str:
    path = urlparse(url).path
    ext = Path(path).suffix
    if ext:
        return ext
    return fallback_ext


def download_remote_asset(url: str, kind: str) -> tuple[str | None, str | None]:
    ensure_dirs()
    fallback_ext = ".mp4" if kind == "video" else ".png"
    ext = extension_from_url(url, fallback_ext)
    filename = f"{uuid.uuid4().hex}{ext}"
    target = ASSETS_DIR / filename
    try:
        with requests.get(url, stream=True, timeout=180) as response:
            response.raise_for_status()
            with target.open("wb") as file:
                for chunk in response.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        file.write(chunk)
        mime_type, _ = mimetypes.guess_type(str(target))
        return str(target), mime_type
    except Exception:
        if target.exists():
            target.unlink()
        return None, None


def add_remote_generated_asset(
    *,
    kind: str,
    url: str,
    title: str,
    prompt: str,
    model: str,
    params: dict[str, Any],
    raw_response: dict[str, Any],
    download_copy: bool,
) -> dict[str, Any]:
    local_path = None
    mime_type = None
    if download_copy:
        local_path, mime_type = download_remote_asset(url, kind)

    return add_asset(
        Asset(
            id=uuid.uuid4().hex,
            kind=kind,
            title=title,
            source="generated",
            remote_url=url,
            local_path=local_path,
            mime_type=mime_type,
            created_at=now_iso(),
            prompt=prompt,
            model=model,
            params=params,
            raw_response=raw_response,
        )
    )


def add_registered_url(kind: str, url: str, title: str) -> dict[str, Any]:
    return add_asset(
        Asset(
            id=uuid.uuid4().hex,
            kind=kind,
            title=title,
            source="registered_url",
            remote_url=url,
            local_path=None,
            mime_type=None,
            created_at=now_iso(),
        )
    )


def add_uploaded_file(kind: str, file_name: str, source_path: Path, title: str) -> dict[str, Any]:
    ensure_dirs()
    suffix = Path(file_name).suffix or (".mp4" if kind == "video" else ".png")
    target = UPLOADS_DIR / f"{uuid.uuid4().hex}{suffix}"
    shutil.copyfile(source_path, target)
    mime_type, _ = mimetypes.guess_type(str(target))
    return add_asset(
        Asset(
            id=uuid.uuid4().hex,
            kind=kind,
            title=title,
            source="local_upload",
            remote_url=None,
            local_path=str(target),
            mime_type=mime_type,
            created_at=now_iso(),
        )
    )


def selectable_remote_assets(kind: str | None = None) -> list[dict[str, Any]]:
    assets = load_assets()
    return [
        asset
        for asset in assets
        if asset.get("remote_url") and (kind is None or asset.get("kind") == kind)
    ]
