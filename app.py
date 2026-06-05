from __future__ import annotations

from pathlib import Path
import json
import os
import tempfile
from typing import Any

import streamlit as st

from agnes_studio.agnes_client import AgnesClient, AgnesError
from agnes_studio.config import ROOT_DIR, ensure_dirs, load_dotenv_file, SETTINGS_PATH
from agnes_studio.library import (
    add_registered_url,
    add_remote_generated_asset,
    add_uploaded_file,
    delete_asset,
    load_assets,
    selectable_remote_assets,
)
from agnes_studio.settings import Settings, load_settings, save_settings


st.set_page_config(page_title="Agnes 媒体创作台", page_icon="A", layout="wide")

IMAGE_MODELS = ["agnes-image-2.1-flash", "agnes-image-2.0-flash"]
VIDEO_MODELS = ["agnes-video-v2.0"]

load_dotenv_file()
ensure_dirs()


def inject_css() -> None:
    st.markdown(
        """
        <style>
        :root {
            --studio-bg: #f5f7fb;
            --studio-panel: #ffffff;
            --studio-panel-soft: #f8fafc;
            --studio-text: #172033;
            --studio-muted: #667085;
            --studio-border: #d9e0ea;
            --studio-accent: #2563eb;
            --studio-accent-strong: #1d4ed8;
            --studio-accent-soft: #dbeafe;
            --studio-success: #0f9f6e;
            --studio-danger: #dc2626;
            --studio-shadow: 0 18px 45px rgba(23, 32, 51, 0.08);
        }

        .stApp {
            background:
                radial-gradient(circle at top left, rgba(37, 99, 235, 0.12), transparent 28rem),
                linear-gradient(180deg, #f8fbff 0%, var(--studio-bg) 42%, #eef3f9 100%);
            color: var(--studio-text);
        }

        div[data-testid="stSidebar"] {
            background: linear-gradient(180deg, #111827 0%, #172033 58%, #1e293b 100%);
            border-right: 1px solid rgba(255, 255, 255, 0.08);
        }

        div[data-testid="stSidebar"] * {
            color: #e5edf8 !important;
        }

        div[data-testid="stSidebar"] .stRadio > label {
            color: #9fb0c8 !important;
            font-size: 0.82rem;
            letter-spacing: 0;
        }

        div[data-testid="stSidebar"] [role="radiogroup"] label {
            border-radius: 10px;
            padding: 0.35rem 0.55rem;
        }

        div[data-testid="stSidebar"] button {
            background: #ffffff !important;
            color: #111827 !important;
            border: 0 !important;
            border-radius: 10px !important;
            font-weight: 700 !important;
        }

        .main .block-container {
            max-width: 1440px;
            padding-top: 2.1rem;
            padding-bottom: 4rem;
        }

        .studio-hero {
            background: rgba(255, 255, 255, 0.82);
            border: 1px solid rgba(217, 224, 234, 0.85);
            border-radius: 18px;
            box-shadow: var(--studio-shadow);
            padding: 1.25rem 1.35rem;
            margin-bottom: 1.25rem;
            backdrop-filter: blur(14px);
        }

        .studio-kicker {
            color: var(--studio-accent-strong);
            font-size: 0.82rem;
            font-weight: 800;
            margin-bottom: 0.35rem;
        }

        .studio-title {
            color: var(--studio-text);
            font-size: 2.15rem;
            line-height: 1.15;
            font-weight: 850;
            margin: 0;
            letter-spacing: 0;
        }

        .studio-subtitle {
            color: var(--studio-muted);
            font-size: 0.98rem;
            line-height: 1.65;
            margin-top: 0.45rem;
            max-width: 58rem;
        }

        .studio-panel-note {
            background: linear-gradient(135deg, #eef5ff 0%, #ffffff 100%);
            border: 1px solid #cfe0ff;
            border-radius: 14px;
            color: #30415f;
            padding: 0.85rem 1rem;
            margin: 0.25rem 0 1rem;
            font-size: 0.92rem;
        }

        .result-empty {
            min-height: 18rem;
            border: 1px dashed #bfd0e7;
            border-radius: 18px;
            background:
                linear-gradient(135deg, rgba(255,255,255,0.9), rgba(239,246,255,0.88));
            display: flex;
            align-items: center;
            justify-content: center;
            text-align: center;
            color: #64748b;
            padding: 2rem;
            margin-top: 0.6rem;
        }

        .result-empty strong {
            display: block;
            color: #1f2a44;
            font-size: 1.05rem;
            margin-bottom: 0.35rem;
        }

        h2, h3 {
            color: #1f2a44 !important;
            letter-spacing: 0;
        }

        div[data-testid="stVerticalBlockBorderWrapper"] {
            border-color: var(--studio-border) !important;
            border-radius: 16px !important;
            box-shadow: 0 10px 30px rgba(23, 32, 51, 0.06);
            background: rgba(255, 255, 255, 0.9);
        }

        div[data-testid="stExpander"] {
            border: 1px solid var(--studio-border) !important;
            border-radius: 14px !important;
            background: rgba(255, 255, 255, 0.86) !important;
            box-shadow: 0 8px 22px rgba(23, 32, 51, 0.045);
        }

        div[data-testid="stTabs"] button {
            border-radius: 999px !important;
            font-weight: 700 !important;
        }

        div[data-baseweb="input"] input,
        div[data-baseweb="textarea"] textarea,
        div[data-baseweb="select"] > div,
        div[data-testid="stNumberInput"] input {
            border-radius: 12px !important;
            border-color: #ccd7e6 !important;
            background: #ffffff !important;
        }

        label, div[data-testid="stMarkdownContainer"] p {
            color: #344054;
        }

        div[data-testid="stFormSubmitButton"] button,
        div.stButton > button {
            border-radius: 12px !important;
            border: 1px solid #c6d4e7 !important;
            min-height: 2.75rem;
            font-weight: 750 !important;
        }

        div.stButton > button[kind="primary"],
        div.stButton > button[data-testid="baseButton-primary"] {
            background: linear-gradient(135deg, var(--studio-accent), #14b8a6) !important;
            color: #ffffff !important;
            border: 0 !important;
            box-shadow: 0 12px 22px rgba(37, 99, 235, 0.22);
        }

        pre {
            border-radius: 14px !important;
            border: 1px solid #dbe4ef !important;
        }

        div[data-testid="stAlert"] {
            border-radius: 14px !important;
        }

        @media (max-width: 900px) {
            .main .block-container {
                padding-left: 1rem;
                padding-right: 1rem;
            }

            .studio-title {
                font-size: 1.65rem;
            }
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def page_hero(title: str, subtitle: str, kicker: str) -> None:
    st.markdown(
        f"""
        <div class="studio-hero">
            <div class="studio-kicker">{kicker}</div>
            <h1 class="studio-title">{title}</h1>
            <div class="studio-subtitle">{subtitle}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def panel_note(text: str) -> None:
    st.markdown(f'<div class="studio-panel-note">{text}</div>', unsafe_allow_html=True)


def empty_result(title: str, body: str) -> None:
    st.markdown(
        f'<div class="result-empty"><div><strong>{title}</strong>{body}</div></div>',
        unsafe_allow_html=True,
    )


def init_state() -> None:
    st.session_state.setdefault("page", "图片生成")
    legacy_pages = {
        "Image Generation": "图片生成",
        "Video Generation": "视频生成",
        "Resource Library": "资源库",
    }
    if st.session_state.page in legacy_pages:
        st.session_state.page = legacy_pages[st.session_state.page]
    st.session_state.setdefault("selected_image_urls", [])
    st.session_state.setdefault("selected_video_image_urls", [])
    st.session_state.setdefault("settings", load_settings())
    if not hasattr(st.session_state.settings, "base_url"):
        st.session_state.settings = load_settings()


@st.dialog("Agnes API 设置")
def settings_dialog() -> None:
    current: Settings = st.session_state.settings
    api_key = st.text_input(
        "API Key",
        value=current.api_key,
        type="password",
        help="会保存到本地 data/settings.yaml。",
    )
    base_url = st.text_input("统一 Base URL", value=current.base_url)
    timeout = st.number_input("HTTP 超时时间（秒）", min_value=10, max_value=600, value=int(current.timeout), step=10)
    st.caption(f"设置文件：{SETTINGS_PATH}")

    col_a, col_b = st.columns(2)
    with col_a:
        if st.button("保存设置", type="primary", use_container_width=True):
            updated = Settings(
                api_key=api_key.strip(),
                base_url=base_url.strip(),
                timeout=int(timeout),
            )
            save_settings(updated)
            st.session_state.settings = updated
            st.success("已保存。")
            st.rerun()
    with col_b:
        if st.button("取消", use_container_width=True):
            st.rerun()


def sidebar() -> Settings:
    st.sidebar.title("Agnes 媒体创作台")
    page = st.sidebar.radio(
        "页面",
        ["图片生成", "视频生成", "资源库"],
        index=["图片生成", "视频生成", "资源库"].index(st.session_state.page),
    )
    st.session_state.page = page

    if st.sidebar.button("设置", use_container_width=True):
        settings_dialog()

    settings: Settings = st.session_state.settings
    st.sidebar.caption("API Key：已保存" if settings.api_key else "API Key：未设置")
    st.sidebar.caption(f"Base URL：{settings.base_url}")
    st.sidebar.caption(f"项目路径：{ROOT_DIR}")
    return settings


def json_preview(label: str, payload: dict[str, Any]) -> None:
    with st.expander(label, expanded=False):
        st.code(json.dumps(payload, ensure_ascii=False, indent=2), language="json")


def asset_label(asset: dict[str, Any]) -> str:
    title = asset.get("title") or asset.get("id")
    source = asset.get("source") or "asset"
    created = str(asset.get("created_at") or "")[:19]
    return f"{title} [{source}] {created}"


def remote_asset_multiselect(label: str, kind: str, state_key: str) -> list[str]:
    assets = selectable_remote_assets(kind)
    options = {asset_label(asset): asset["remote_url"] for asset in assets}
    selected_labels = st.multiselect(label, list(options.keys()))
    urls = [options[label] for label in selected_labels]
    st.session_state[state_key] = urls
    return urls


def image_generation_page(client: AgnesClient) -> None:
    page_hero(
        "图片生成",
        "集中管理提示词、图生图输入、seed、尺寸和响应格式。生成结果会进入资源库，后续可以继续作为图片或视频输入复用。",
        "AGNES IMAGE WORKFLOW",
    )

    left, right = st.columns([0.95, 1.05], gap="large")
    with left:
        st.subheader("请求参数")
        panel_note("参数会实时组装为 Agnes 请求 JSON。需要复用图片时，优先从资源库选择已经生成或登记过的公网 URL。")
        model_choice = st.selectbox("模型 model", IMAGE_MODELS + ["自定义"], index=0)
        model = (
            st.text_input("自定义模型名", value=IMAGE_MODELS[0])
            if model_choice == "自定义"
            else model_choice
        )
        prompt = st.text_area(
            "提示词 prompt",
            value="A cinematic product photo of a translucent glass robot making coffee, soft studio light",
            height=120,
        )
        size = st.text_input("尺寸 size", value="1024x768", help="示例：1024x768")
        seed_enabled = st.checkbox("发送 seed", value=True)
        seed = st.number_input("seed", min_value=0, max_value=2_147_483_647, value=42, step=1)

        use_img2img = st.checkbox("启用图生图 tags", value=False)
        tag_text = st.text_input("标签 tags", value="img2img" if use_img2img else "", help="多个标签用英文逗号分隔。")
        response_format = st.selectbox("extra_body.response_format", ["url", "omit"], index=0)
        selected_urls = remote_asset_multiselect(
            "从资源库选择 extra_body.image",
            kind="image",
            state_key="selected_image_urls",
        )
        manual_urls_text = st.text_area(
            "手动填写 extra_body.image URL",
            value="",
            help="每行一个图片 URL。Agnes 的图生图输入需要可访问的 URL。",
        )
        download_copy = st.checkbox("将生成图片下载到本地资源库", value=True)

        image_urls = selected_urls + [line.strip() for line in manual_urls_text.splitlines() if line.strip()]
        tags = [tag.strip() for tag in tag_text.split(",") if tag.strip()]
        payload: dict[str, Any] = {
            "model": model,
            "prompt": prompt,
            "size": size,
        }
        if seed_enabled:
            payload["seed"] = int(seed)
        if tags:
            payload["tags"] = tags
        extra_body: dict[str, Any] = {}
        if image_urls:
            extra_body["image"] = image_urls
        if response_format != "omit":
            extra_body["response_format"] = response_format
        if extra_body:
            payload["extra_body"] = extra_body

        json_preview("请求 JSON", payload)

        generate = st.button("生成图片", type="primary", use_container_width=True)

    with right:
        st.subheader("结果")
        if generate:
            try:
                with st.spinner("正在调用 Agnes 图片生成接口..."):
                    response = client.generate_image(payload)
                st.success("图片生成完成。")
                json_preview("响应 JSON", response)
                for index, item in enumerate(response.get("data", []), start=1):
                    url = item.get("url")
                    if not url:
                        continue
                    st.image(url, caption=url, use_container_width=True)
                    saved = add_remote_generated_asset(
                        kind="image",
                        url=url,
                        title=f"Generated image {index}",
                        prompt=prompt,
                        model=model,
                        params=payload,
                        raw_response=response,
                        download_copy=download_copy,
                    )
                    st.caption(f"已保存到资源库：{saved['id']}")
            except AgnesError as exc:
                st.error(str(exc))
        else:
            empty_result("等待生成", "填写左侧参数后点击“生成图片”，这里会展示生成图、响应 JSON 和资源库保存状态。")


def video_generation_page(client: AgnesClient) -> None:
    page_hero(
        "视频生成",
        "创建 Agnes 异步视频任务，支持文生视频、图生视频、多图输入和关键帧模式，并可自动轮询直到任务完成。",
        "AGNES VIDEO WORKFLOW",
    )

    left, right = st.columns([0.95, 1.05], gap="large")
    with left:
        st.subheader("请求参数")
        panel_note("视频任务通常耗时更长。建议保留轮询开关，并确认帧数满足 8n + 1，避免接口直接拒绝请求。")
        model_choice = st.selectbox("模型 model", VIDEO_MODELS + ["自定义"], index=0)
        model = (
            st.text_input("自定义模型名", value=VIDEO_MODELS[0])
            if model_choice == "自定义"
            else model_choice
        )
        prompt = st.text_area(
            "提示词 prompt",
            value="A slow cinematic dolly shot through a neon greenhouse while glass flowers bloom with synchronized ambient sound",
            height=130,
        )
        mode = st.selectbox("模式 mode", ["ti2vid", "keyframes"], index=0)
        width = st.number_input("宽度 width", min_value=256, max_value=4096, value=1152, step=8)
        height = st.number_input("高度 height", min_value=256, max_value=4096, value=768, step=8)
        num_frames = st.number_input("帧数 num_frames", min_value=9, max_value=441, value=121, step=8)
        frame_rate = st.number_input("帧率 frame_rate", min_value=1.0, max_value=60.0, value=24.0, step=1.0)
        steps_enabled = st.checkbox("发送 num_inference_steps", value=False)
        num_inference_steps = st.number_input("num_inference_steps", min_value=1, max_value=200, value=30, step=1)
        seed_enabled = st.checkbox("发送 seed", value=False)
        seed = st.number_input("seed", min_value=0, max_value=2_147_483_647, value=1234, step=1)
        negative_prompt = st.text_area("负面提示词 negative_prompt", value="", height=80)

        selected_urls = remote_asset_multiselect(
            "从资源库选择 image / extra_body.image",
            kind="image",
            state_key="selected_video_image_urls",
        )
        manual_urls_text = st.text_area(
            "手动填写 image URL",
            value="",
            help="每行一个图片 URL。第一个 URL 会作为顶层 image，所有 URL 会写入 extra_body.image。",
        )
        poll_result = st.checkbox("轮询直到任务完成", value=True)
        poll_seconds = st.number_input("轮询间隔（秒）", min_value=3, max_value=120, value=10, step=1)
        max_wait_seconds = st.number_input("最长等待时间（秒）", min_value=30, max_value=7200, value=1800, step=30)
        download_copy = st.checkbox("将完成视频下载到本地资源库", value=True)

        image_urls = selected_urls + [line.strip() for line in manual_urls_text.splitlines() if line.strip()]
        payload: dict[str, Any] = {
            "model": model,
            "prompt": prompt,
            "mode": mode,
            "height": int(height),
            "width": int(width),
            "num_frames": int(num_frames),
            "frame_rate": float(frame_rate),
        }
        if image_urls:
            payload["image"] = image_urls[0] if len(image_urls) == 1 else image_urls
            payload["extra_body"] = {"image": image_urls, "mode": mode}
        if steps_enabled:
            payload["num_inference_steps"] = int(num_inference_steps)
        if seed_enabled:
            payload["seed"] = int(seed)
        if negative_prompt.strip():
            payload["negative_prompt"] = negative_prompt.strip()

        if int(num_frames) % 8 != 1:
            st.warning("Agnes 文档要求 num_frames 必须满足 8n + 1，当前值可能会失败。")

        json_preview("请求 JSON", payload)
        generate = st.button("创建视频任务", type="primary", use_container_width=True)

    with right:
        st.subheader("任务 / 结果")
        if generate:
            try:
                with st.spinner("正在创建 Agnes 视频任务..."):
                    create_response = client.create_video(payload)
                st.success("视频任务已创建。")
                json_preview("创建响应 JSON", create_response)

                task_id = create_response.get("id") or create_response.get("task_id")
                final_response = create_response
                if task_id and poll_result:
                    progress = st.progress(0)
                    status_box = st.empty()
                    with st.spinner(f"正在轮询任务 {task_id}..."):
                        while True:
                            final_response = client.get_video(task_id)
                            status = str(final_response.get("status", "")).lower()
                            progress.progress(int(final_response.get("progress") or 0))
                            status_box.info(f"状态：{status or 'unknown'}")
                            if status in {"completed", "failed"}:
                                break
                            import time

                            time.sleep(int(poll_seconds))
                    if final_response.get("status") == "completed":
                        st.success("视频生成完成。")
                    else:
                        st.error("视频任务失败。")
                elif not task_id:
                    st.warning("创建响应中没有找到任务 ID。")

                json_preview("最新 / 最终响应 JSON", final_response)
                video_url = final_response.get("video_url")
                if video_url:
                    st.video(video_url)
                    saved = add_remote_generated_asset(
                        kind="video",
                        url=video_url,
                        title="Generated video",
                        prompt=prompt,
                        model=model,
                        params=payload,
                        raw_response=final_response,
                        download_copy=download_copy,
                    )
                    st.caption(f"已保存到资源库：{saved['id']}")
            except AgnesError as exc:
                st.error(str(exc))
        else:
            empty_result("等待任务", "点击“创建视频任务”后，这里会显示任务 ID、轮询状态、最终视频和保存记录。")


def resource_library_page() -> None:
    page_hero(
        "资源库",
        "统一管理 Agnes 生成结果、外部公网 URL 和本地预览文件。带公网 URL 的图片可以直接回填到图片生成和视频生成页面。",
        "ASSET LIBRARY",
    )
    panel_note("本地上传文件主要用于预览和整理；如果要作为 Agnes 输入，通常仍需要登记一个公网可访问 URL。")

    with st.expander("添加资源", expanded=True):
        tab_url, tab_file = st.tabs(["登记公网 URL", "上传本地预览文件"])
        with tab_url:
            col_a, col_b = st.columns(2)
            with col_a:
                kind = st.selectbox("类型", ["image", "video"], key="url_kind")
                title = st.text_input("标题", value="外部资源", key="url_title")
            with col_b:
                url = st.text_input("公网 URL", key="public_url")
                if st.button("添加 URL 资源", use_container_width=True):
                    if url.strip():
                        add_registered_url(kind, url.strip(), title.strip() or "外部资源")
                        st.success("URL 资源已添加。")
                        st.rerun()
                    else:
                        st.error("必须填写公网 URL。")
        with tab_file:
            kind_file = st.selectbox("类型", ["image", "video"], key="file_kind")
            title_file = st.text_input("标题", value="本地上传", key="file_title")
            uploaded = st.file_uploader("本地文件", type=["png", "jpg", "jpeg", "webp", "gif", "mp4", "mov", "webm"])
            if st.button("保存本地文件", use_container_width=True):
                if uploaded is None:
                    st.error("请先选择文件。")
                else:
                    suffix = Path(uploaded.name).suffix
                    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
                        temp.write(uploaded.getbuffer())
                        temp_path = Path(temp.name)
                    try:
                        add_uploaded_file(kind_file, uploaded.name, temp_path, title_file.strip() or uploaded.name)
                        st.success("本地文件已保存。")
                        st.rerun()
                    finally:
                        temp_path.unlink(missing_ok=True)

    assets = load_assets()
    st.subheader(f"资源（{len(assets)}）")
    if not assets:
        st.info("暂无资源。")
        return

    for asset in assets:
        with st.container(border=True):
            top_left, top_right = st.columns([0.75, 0.25])
            with top_left:
                st.markdown(f"**{asset.get('title') or asset.get('id')}**")
                kind_label = {"image": "图片", "video": "视频"}.get(asset.get("kind"), asset.get("kind"))
                source_label = {
                    "generated": "生成结果",
                    "registered_url": "公网 URL",
                    "local_upload": "本地上传",
                }.get(asset.get("source"), asset.get("source"))
                st.caption(f"{kind_label} | {source_label} | {asset.get('created_at')}")
                if asset.get("remote_url"):
                    st.code(asset["remote_url"], language="text")
                if asset.get("local_path"):
                    st.caption(asset["local_path"])
            with top_right:
                if st.button("删除", key=f"delete_{asset.get('id')}", use_container_width=True):
                    delete_asset(asset["id"])
                    st.rerun()

            remote_url = asset.get("remote_url")
            local_path = asset.get("local_path")
            preview = remote_url or local_path
            if preview:
                if asset.get("kind") == "video":
                    st.video(preview)
                else:
                    st.image(preview, use_container_width=True)
            with st.expander("元数据"):
                st.json(asset)


def main() -> None:
    init_state()
    inject_css()
    settings = sidebar()

    if st.session_state.page == "图片生成":
        client = AgnesClient(
            api_key=settings.api_key.strip(),
            base_url=settings.base_url.strip(),
            timeout=int(settings.timeout),
        )
        image_generation_page(client)
    elif st.session_state.page == "视频生成":
        client = AgnesClient(
            api_key=settings.api_key.strip(),
            base_url=settings.base_url.strip(),
            timeout=int(settings.timeout),
        )
        video_generation_page(client)
    else:
        resource_library_page()


if __name__ == "__main__":
    main()
