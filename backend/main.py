from __future__ import annotations

from pathlib import Path
from typing import Any
import tempfile

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from agnes_studio.agnes_client import AgnesClient, AgnesError
from agnes_studio.config import ROOT_DIR, SETTINGS_PATH, ensure_dirs
from agnes_studio.library import (
    add_registered_url,
    add_remote_generated_asset,
    add_uploaded_file,
    delete_asset,
    load_assets,
)
from agnes_studio.settings import Settings, load_settings, save_settings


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
        "settings_path": str(SETTINGS_PATH),
        "project_path": str(ROOT_DIR),
    }


@app.put("/api/settings")
def update_settings(payload: SettingsPayload) -> dict[str, Any]:
    settings = Settings(
        api_key=payload.api_key.strip(),
        base_url=payload.base_url.strip(),
        timeout=payload.timeout,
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
    suffix = Path(file.filename or "").suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
        temp.write(await file.read())
        temp_path = Path(temp.name)
    try:
        item = add_uploaded_file(kind, file.filename or "upload", temp_path, title.strip() or file.filename or "本地上传")
        return public_asset(item)
    finally:
        temp_path.unlink(missing_ok=True)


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
