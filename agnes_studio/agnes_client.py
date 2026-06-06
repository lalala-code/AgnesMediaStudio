from __future__ import annotations

from dataclasses import dataclass
from typing import Any
import time

import requests


class AgnesError(RuntimeError):
    pass


@dataclass
class AgnesClient:
    api_key: str
    base_url: str = "https://apihub.agnes-ai.com/v1"
    timeout: int = 120

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    def _url(self, path: str) -> str:
        return f"{self.base_url.rstrip('/')}/{path.lstrip('/')}"

    def _request(self, method: str, path: str, **kwargs: Any) -> dict[str, Any]:
        if not self.api_key:
            raise AgnesError("缺少 Agnes API Key。请先在左侧“设置”中填写并保存。")

        url = path if path.startswith("http://") or path.startswith("https://") else self._url(path)
        response = requests.request(
            method,
            url,
            headers=self._headers(),
            timeout=self.timeout,
            **kwargs,
        )
        if not response.ok:
            body = response.text[:2000]
            raise AgnesError(f"Agnes API 错误 {response.status_code}: {body}")

        try:
            return response.json()
        except ValueError as exc:
            raise AgnesError(f"Agnes API 返回了非 JSON 响应：{response.text[:500]}") from exc

    def generate_image(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/images/generations", json=payload)

    def create_video(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/videos", json=payload)

    def get_video(self, video_id: str, model_name: str = "agnes-video-v2.0") -> dict[str, Any]:
        api_root = self.base_url.rstrip("/")
        if api_root.endswith("/v1"):
            api_root = api_root[:-3]
        return self._request("GET", f"{api_root}/agnesapi", params={"video_id": video_id, "model_name": model_name})

    def wait_for_video(
        self,
        video_id: str,
        poll_seconds: int = 10,
        max_wait_seconds: int = 1800,
    ) -> dict[str, Any]:
        deadline = time.time() + max_wait_seconds
        last: dict[str, Any] = {}
        while time.time() < deadline:
            last = self.get_video(video_id)
            status = str(last.get("status", "")).lower()
            if status in {"completed", "failed"}:
                return last
            time.sleep(max(1, poll_seconds))
        raise AgnesError(f"视频任务在 {max_wait_seconds} 秒内没有完成。最后响应：{last}")
