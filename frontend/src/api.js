const API_BASE = "http://127.0.0.1:8007/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.detail || `请求失败：${response.status}`);
  }
  return data;
}

export function getSettings() {
  return request("/settings");
}

export function saveSettings(payload) {
  return request("/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getAssets() {
  return request("/assets");
}

export function addUrlAsset(payload) {
  return request("/assets/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function addGeneratedAsset(payload) {
  return request("/assets/generated", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function uploadStorageAsset({ kind, title, file }) {
  const form = new FormData();
  form.append("file", file);
  return request(`/assets/upload?kind=${encodeURIComponent(kind)}&title=${encodeURIComponent(title)}`, {
    method: "POST",
    body: form,
  });
}

export function deleteAsset(id) {
  return request(`/assets/${id}`, { method: "DELETE" });
}

export function generateImage(payload) {
  return request("/images/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function createVideo(payload) {
  return request("/videos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getVideo(taskId) {
  return request(`/videos/${taskId}`);
}
