# Agnes 媒体创作台

Agnes 媒体创作台是一个本地运行的 React + FastAPI 桌面化 Web 应用，用于调用 Agnes AI 进行图片生成、视频生成，并管理可复用的图片和视频资源。

## 功能

- 图片生成：支持 `agnes-image-2.1-flash`、`agnes-image-2.0-flash`。
- 图片输入：`agnes-image-2.0-flash` 支持本地图片转 Data URI 后直接作为 `extra_body.image` 传入。
- 视频生成：支持 `agnes-video-v2.0`，按 Agnes Video V2.0 推荐接口创建任务并轮询结果。
- 视频输入：支持资源库公网 URL、本地图片/视频上传到对象存储后作为视频输入。
- 资源库：登记公网 URL、上传到 S3/OSS 兼容对象存储、复制资源链接、复用生成结果。
- 媒体预览：资源库、生成结果和资源下拉项支持图片/视频预览。
- 本地配置：API Key、Base URL、超时时间和对象存储配置保存到本地 YAML。
- EXE 打包：内置前端静态资源和 FastAPI 后端，一键启动本地服务。

## 技术栈

- 前端：React、Vite、react-select、Radix HoverCard、yet-another-react-lightbox
- 后端：FastAPI、Uvicorn
- 存储：本地资源库、S3/OSS 兼容对象存储
- 打包：PyInstaller

## 目录结构

```text
.
├── agnes_studio/          # 配置、Agnes API 客户端、资源库和对象存储逻辑
├── backend/               # FastAPI 接口
├── frontend/              # React 前端
├── data/                  # 本地配置与资源数据，运行时生成
├── desktop_launcher.py    # EXE/桌面启动入口
├── AgnesMediaStudio.spec  # PyInstaller 打包配置
└── requirements.txt       # Python 依赖
```

## 开发运行

安装 Python 依赖：

```powershell
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

安装前端依赖：

```powershell
cd frontend
npm install
```

启动后端：

```powershell
cd ..
.\.venv\Scripts\activate
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8007
```

启动前端：

```powershell
cd frontend
npm run dev
```

开发模式打开：

```text
http://127.0.0.1:5173
```

## 配置

在左侧点击“设置”，填写：

- API Key
- 统一 Base URL，例如 `https://apihub.agnes-ai.com/v1`
- HTTP 超时时间
- S3/OSS 兼容对象存储配置

配置文件会保存到：

```text
data/settings.yaml
```

对象存储用于把本地图片或视频上传为公网 URL。Agnes 视频接口需要公网 URL 时，会使用这里配置的对象存储。

## 生产构建

构建前端：

```powershell
cd frontend
npm run build
```

使用桌面启动器运行构建后的前后端：

```powershell
cd ..
.\.venv\Scripts\activate
python desktop_launcher.py
```

默认打开：

```text
http://127.0.0.1:8007
```

## 打包 EXE

```powershell
.\.venv\Scripts\activate
python -m PyInstaller --noconfirm --clean AgnesMediaStudio.spec
```

打包产物位于：

```text
dist/AgnesMediaStudio.exe
```

## CI/CD 发布

仓库包含两个 GitHub Actions workflow：

- `.github/workflows/ci.yml`：推送到 `main` 或发起 Pull Request 时自动安装依赖、校验后端导入并构建前端。
- `.github/workflows/release.yml`：推送 `v*` 版本 tag 或手动运行 workflow 时，在 Windows runner 上构建 EXE 并上传到 GitHub Releases。

创建一个版本发布：

```powershell
git tag v0.1.0
git push origin v0.1.0
```

发布完成后，可以在 GitHub Releases 下载：

```text
AgnesMediaStudio-v0.1.0-windows.exe
```

## 数据与安全

- `data/settings.yaml` 保存本地 API Key 和对象存储密钥，不应提交到 Git。
- `data/assets/`、`data/uploads/` 和 `data/library.json` 是运行时数据，不应提交到 Git。
- `.gitignore` 已默认忽略本地配置、资源、虚拟环境、构建产物和前端依赖目录。

## 许可证

本项目使用 MIT License，详见 [LICENSE](LICENSE)。
