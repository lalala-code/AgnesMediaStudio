from __future__ import annotations

from pathlib import Path
import sys
import threading
import time
import webbrowser

import uvicorn
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from agnes_studio.config import ensure_dirs
from backend.main import app


HOST = "127.0.0.1"
PORT = 8007


def resource_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS"))
    return Path(__file__).resolve().parent


def mount_frontend() -> None:
    dist_dir = resource_dir() / "frontend" / "dist"
    if not dist_dir.exists():
        raise RuntimeError(f"前端静态文件不存在：{dist_dir}")

    app.mount("/assets", StaticFiles(directory=dist_dir / "assets"), name="frontend-assets")

    @app.get("/")
    def index() -> FileResponse:
        return FileResponse(dist_dir / "index.html")

    @app.get("/{path:path}")
    def spa_fallback(path: str) -> FileResponse:
        candidate = dist_dir / path
        if candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(dist_dir / "index.html")


def open_browser() -> None:
    time.sleep(1.2)
    webbrowser.open(f"http://{HOST}:{PORT}/")


def main() -> None:
    ensure_dirs()
    mount_frontend()
    threading.Thread(target=open_browser, daemon=True).start()
    uvicorn.run(app, host=HOST, port=PORT, log_level="info")


if __name__ == "__main__":
    main()
