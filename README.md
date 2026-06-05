# Agnes 媒体创作台

一个本地 React + FastAPI 应用，用于调用 Agnes AI 做图片生成、视频生成，并管理可复用资源库。

## 运行

后端：

```powershell
cd E:\AgnesMediaStudio
.\.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8007
```

前端：

```powershell
cd E:\AgnesMediaStudio\frontend
npm install
npm run dev
```

浏览器打开：

```text
http://127.0.0.1:5173
```

在左侧点击“设置”，填写并保存 API Key 和统一 Base URL。配置会保存在本地：

```text
E:\AgnesMediaStudio\data\settings.yaml
```

生成资源和元数据保存在 `E:\AgnesMediaStudio\data`。

YAML 设置：

```yaml
api_key: your_key_here
base_url: https://apihub.agnes-ai.com/v1
timeout: 120
```

## 页面

- 图片生成：支持文生图、图生图、选择资源库图片 URL。
- 视频生成：支持文生视频、图生视频、多图、关键帧模式和异步轮询。
- 资源库：浏览、上传本地预览文件、登记公网 URL、复用生成资源。
