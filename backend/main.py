from __future__ import annotations

from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from agnes_studio.agnes_client import AgnesClient, AgnesError
from agnes_studio.config import ROOT_DIR, SETTINGS_PATH, ensure_dirs
from agnes_studio.library import (
    add_registered_url,
    add_remote_generated_asset,
    add_storage_uploaded_asset,
    delete_asset,
    load_assets,
)
from agnes_studio.settings import Settings, load_settings, save_settings
from agnes_studio.storage import StorageError, upload_to_object_storage


app = FastAPI(title="Agnes Media Studio API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SettingsPayload(BaseModel):
    api_key: str = ""
    base_url: str = "https://apihub.agnes-ai.com/v1"
    timeout: int = Field(default=120, ge=10, le=600)
    storage_provider: str = "s3"
    storage_endpoint_url: str = ""
    storage_region: str = ""
    storage_bucket: str = ""
    storage_access_key_id: str = ""
    storage_secret_access_key: str = ""
    storage_public_base_url: str = ""
    storage_key_prefix: str = "agnes-assets"


class UrlAssetPayload(BaseModel):
    kind: str
    title: str
    url: str


class GeneratedAssetPayload(BaseModel):
    kind: str
    url: str
    title: str
    prompt: str = ""
    model: str = ""
    params: dict[str, Any] = Field(default_factory=dict)
    raw_response: dict[str, Any] = Field(default_factory=dict)
    download_copy: bool = True


def agnes_client() -> AgnesClient:
    settings = load_settings()
    return AgnesClient(
        api_key=settings.api_key,
        base_url=settings.base_url,
        timeout=settings.timeout,
    )


def public_asset(asset: dict[str, Any]) -> dict[str, Any]:
    item = dict(asset)
    local_path = item.get("local_path")
    if local_path:
        item["local_url"] = f"/api/files?path={local_path}"
    return item


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"ok": True, "project": str(ROOT_DIR)}


@app.get("/api/settings")
def get_settings() -> dict[str, Any]:
    settings = load_settings()
    return {
        "api_key_saved": bool(settings.api_key),
        "api_key": settings.api_key,
        "base_url": settings.base_url,
        "timeout": settings.timeout,
        "storage_provider": settings.storage_provider,
        "storage_endpoint_url": settings.storage_endpoint_url,
        "storage_region": settings.storage_region,
        "storage_bucket": settings.storage_bucket,
        "storage_access_key_id": settings.storage_access_key_id,
        "storage_secret_access_key": settings.storage_secret_access_key,
        "storage_public_base_url": settings.storage_public_base_url,
        "storage_key_prefix": settings.storage_key_prefix,
        "storage_configured": bool(settings.storage_bucket and settings.storage_access_key_id and settings.storage_secret_access_key and settings.storage_public_base_url),
        "settings_path": str(SETTINGS_PATH),
        "project_path": str(ROOT_DIR),
    }


@app.put("/api/settings")
def update_settings(payload: SettingsPayload) -> dict[str, Any]:
    settings = Settings(
        api_key=payload.api_key.strip(),
        base_url=payload.base_url.strip(),
        timeout=payload.timeout,
        storage_provider=payload.storage_provider.strip() or "s3",
        storage_endpoint_url=payload.storage_endpoint_url.strip(),
        storage_region=payload.storage_region.strip(),
        storage_bucket=payload.storage_bucket.strip(),
        storage_access_key_id=payload.storage_access_key_id.strip(),
        storage_secret_access_key=payload.storage_secret_access_key.strip(),
        storage_public_base_url=payload.storage_public_base_url.strip(),
        storage_key_prefix=payload.storage_key_prefix.strip() or "agnes-assets",
    )
    save_settings(settings)
    return get_settings()


@app.post("/api/images/generate")
def generate_image(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return agnes_client().generate_image(payload)
    except AgnesError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/videos")
def create_video(payload: dict[str, Any]) -> dict[str, Any]:
    try:
        return agnes_client().create_video(payload)
    except AgnesError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/videos/{task_id}")
def get_video(task_id: str) -> dict[str, Any]:
    try:
        return agnes_client().get_video(task_id)
    except AgnesError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/assets")
def assets() -> dict[str, Any]:
    return {"items": [public_asset(asset) for asset in load_assets()]}


@app.post("/api/assets/url")
def add_url_asset(payload: UrlAssetPayload) -> dict[str, Any]:
    item = add_registered_url(payload.kind, payload.url.strip(), payload.title.strip() or "外部资源")
    return public_asset(item)


@app.post("/api/assets/generated")
def add_generated_asset(payload: GeneratedAssetPayload) -> dict[str, Any]:
    item = add_remote_generated_asset(
        kind=payload.kind,
        url=payload.url,
        title=payload.title,
        prompt=payload.prompt,
        model=payload.model,
        params=payload.params,
        raw_response=payload.raw_response,
        download_copy=payload.download_copy,
    )
    return public_asset(item)


@app.post("/api/assets/upload")
async def upload_asset(kind: str, title: str, file: UploadFile = File(...)) -> dict[str, Any]:
    try:
        url, key, mime_type = upload_to_object_storage(load_settings(), file.file, file.filename or "asset")
        item = add_storage_uploaded_asset(kind, url, title.strip() or file.filename or "对象存储资源", mime_type, key)
        return public_asset(item)
    except StorageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/assets/{asset_id}")
def remove_asset(asset_id: str) -> dict[str, Any]:
    delete_asset(asset_id)
    return {"ok": True}


@app.get("/api/files")
def local_file(path: str) -> FileResponse:
    file_path = Path(path)
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="文件不存在")
    return FileResponse(file_path)
