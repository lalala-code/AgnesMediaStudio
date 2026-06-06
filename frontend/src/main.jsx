import React, { useEffect, useMemo, useState } from "react";
import * as HoverCard from "@radix-ui/react-hover-card";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import ReactSelect, { components as selectComponents } from "react-select";
import Lightbox from "yet-another-react-lightbox";
import VideoPlugin from "yet-another-react-lightbox/plugins/video";
import "yet-another-react-lightbox/styles.css";
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clipboard,
  Clock3,
  Copy,
  Eye,
  FileImage,
  Folder,
  Image as ImageIcon,
  Layers3,
  Link as LinkIcon,
  Minus,
  MoreHorizontal,
  Plus,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import {
  addGeneratedAsset,
  addUrlAsset,
  createVideo,
  deleteAsset,
  generateImage,
  getAssets,
  getSettings,
  getVideo,
  saveSettings,
  uploadStorageAsset,
} from "./api";
import "./styles.css";

const IMAGE_MODELS = ["agnes-image-2.1-flash", "agnes-image-2.0-flash"];
const VIDEO_MODELS = ["agnes-video-v2.0"];
const PAGES = [
  { id: "image", label: "图片生成", icon: ImageIcon },
  { id: "video", label: "视频生成", icon: Video },
  { id: "library", label: "资源库", icon: Layers3 },
];

function cls(...names) {
  return names.filter(Boolean).join(" ");
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function GlassInput(props) {
  return <input className="input" {...props} />;
}

function readAsDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取本地文件失败"));
    reader.readAsDataURL(file);
  });
}

function buildImagePayload({ model, prompt, size, seed, sendSeed, tags, useImg2Img, responseFormat, imageInputs }) {
  const body = { model, prompt, size };
  if (sendSeed) body.seed = Number(seed);
  const tagList = tags.split(",").map((v) => v.trim()).filter(Boolean);
  if (useImg2Img) tagList.unshift("img2img");
  if (tagList.length) body.tags = [...new Set(tagList)];
  const extra = {};
  if (responseFormat !== "omit") extra.response_format = responseFormat;
  if (imageInputs.length) extra.image = imageInputs;
  if (Object.keys(extra).length) body.extra_body = extra;
  return body;
}

function getVideoUrl(response) {
  return response?.remixed_from_video_id || response?.video_url || response?.url || "";
}

function isTerminalVideoStatus(status) {
  return ["completed", "succeeded", "success", "failed", "error"].includes(String(status || "").toLowerCase());
}

function isVideoComplete(response) {
  return Boolean(getVideoUrl(response)) || Boolean(response?.completed_at) || isTerminalVideoStatus(response?.status);
}

function isTransientVideoPollError(message) {
  return /fail_to_fetch_task|not found|404|任务不存在/i.test(String(message || ""));
}

function getAssetPreviewUrl(asset) {
  return asset?.local_url ? `http://127.0.0.1:8007${asset.local_url}` : asset?.remote_url || "";
}

function mediaFromAsset(asset) {
  const src = getAssetPreviewUrl(asset);
  if (!src) return null;
  return { type: asset.kind === "video" ? "video" : "image", src, title: asset.title || "" };
}

function mediaSlide(media) {
  if (!media) return null;
  if (media.type === "video") {
    return {
      type: "video",
      width: 1280,
      height: 720,
      autoPlay: true,
      controls: true,
      sources: [{ src: media.src, type: "video/mp4" }],
    };
  }
  return { src: media.src };
}

function MediaLightbox({ media, onClose }) {
  const slide = mediaSlide(media);
  return (
    <Lightbox
      open={Boolean(slide)}
      close={onClose}
      slides={slide ? [slide] : []}
      plugins={[VideoPlugin]}
      carousel={{ finite: true }}
      render={{ buttonPrev: () => null, buttonNext: () => null }}
    />
  );
}

function MediaHoverPreview({ media, children }) {
  if (!media?.src) return children;
  return (
    <HoverCard.Root openDelay={120} closeDelay={80}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content className="media-hover-card" side="right" align="center" sideOffset={12}>
          {media.type === "video" ? (
            <video src={media.src} muted loop autoPlay playsInline />
          ) : (
            <img src={media.src} alt={media.title || "资源预览"} />
          )}
          <HoverCard.Arrow className="media-hover-arrow" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

function normalizeSelectOptions(options) {
  return options.map((option) => {
    if (typeof option === "string") return { value: option, label: option };
    return option;
  });
}

function SelectOption(props) {
  const media = props.data?.media;
  return (
    <selectComponents.Option {...props}>
      <MediaHoverPreview media={media}>
        <span className="select-option-label">{props.label}</span>
      </MediaHoverPreview>
    </selectComponents.Option>
  );
}

function GlassSelect(props) {
  const { value, onChange, options = [], placeholder = "请选择" } = props;
  const selectOptions = normalizeSelectOptions(options);
  const selected = selectOptions.find((item) => item.value === value) || null;
  return (
    <ReactSelect
      className="custom-select"
      classNamePrefix="glass-select"
      value={selected}
      options={selectOptions}
      placeholder={placeholder}
      isSearchable={false}
      components={{ Option: SelectOption, IndicatorSeparator: null }}
      menuPortalTarget={document.body}
      menuPosition="fixed"
      onChange={(option) => onChange({ target: { value: option?.value || "" } })}
    />
  );
}

function NumberStepper({ value, setValue, min = 0, max = 9999, step = 1 }) {
  return (
    <div className="stepper">
      <input value={value} onChange={(event) => setValue(Number(event.target.value) || 0)} />
      <button type="button" onClick={() => setValue(Math.max(min, Number(value) - step))}>
        <Minus size={16} />
      </button>
      <button type="button" onClick={() => setValue(Math.min(max, Number(value) + step))}>
        <Plus size={16} />
      </button>
    </div>
  );
}

function Sidebar({ page, setPage, settings, openSettings }) {
  const projectPath = settings?.project_path || "E:\\AgnesMediaStudio";
  return (
    <aside className="sidebar">
      <div className="brand-icon">◈</div>
      <h1>Agnes 媒体创作台</h1>
      <nav className="nav">
        {PAGES.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={cls("nav-item", page === item.id && "active")} onClick={() => setPage(item.id)}>
              <Icon size={22} />
              {item.label}
            </button>
          );
        })}
        <button className="nav-item settings-link" onClick={openSettings}>
          <Settings size={22} />
          设置
        </button>
      </nav>

      <div className="status-stack">
        <div className="status-card">
          <div>
            <strong>API Key</strong>
            <span><i />{settings?.api_key_saved ? "已保存" : "未设置"}</span>
          </div>
          <CheckCircle2 size={20} />
        </div>
        <div className="status-card">
          <div>
            <strong>Base URL</strong>
            <span><i />{settings?.base_url ? "已连接" : "未配置"}</span>
          </div>
          <CheckCircle2 size={20} />
        </div>
        <div className="path-card">
          <strong>项目路径</strong>
          <span title={projectPath}>{projectPath}</span>
          <button type="button" title="复制项目路径" onClick={() => navigator.clipboard?.writeText(projectPath)}>
            <Copy size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function SettingsModal({ settings, onClose, onSaved }) {
  const [apiKey, setApiKey] = useState(settings?.api_key || "");
  const [baseUrl, setBaseUrl] = useState(settings?.base_url || "https://apihub.agnes-ai.com/v1");
  const [timeout, setTimeoutValue] = useState(settings?.timeout || 120);
  const [storageProvider, setStorageProvider] = useState(settings?.storage_provider || "s3");
  const [storageEndpointUrl, setStorageEndpointUrl] = useState(settings?.storage_endpoint_url || "");
  const [storageRegion, setStorageRegion] = useState(settings?.storage_region || "");
  const [storageBucket, setStorageBucket] = useState(settings?.storage_bucket || "");
  const [storageAccessKeyId, setStorageAccessKeyId] = useState(settings?.storage_access_key_id || "");
  const [storageSecretAccessKey, setStorageSecretAccessKey] = useState(settings?.storage_secret_access_key || "");
  const [storagePublicBaseUrl, setStoragePublicBaseUrl] = useState(settings?.storage_public_base_url || "");
  const [storageKeyPrefix, setStorageKeyPrefix] = useState(settings?.storage_key_prefix || "agnes-assets");
  const [showKey, setShowKey] = useState(false);
  const [showStorageSecret, setShowStorageSecret] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      const next = await saveSettings({
        api_key: apiKey,
        base_url: baseUrl,
        timeout,
        storage_provider: storageProvider,
        storage_endpoint_url: storageEndpointUrl,
        storage_region: storageRegion,
        storage_bucket: storageBucket,
        storage_access_key_id: storageAccessKeyId,
        storage_secret_access_key: storageSecretAccessKey,
        storage_public_base_url: storagePublicBaseUrl,
        storage_key_prefix: storageKeyPrefix,
      });
      onSaved(next);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="settings-modal">
        <button className="modal-close" onClick={onClose}><X size={24} /></button>
        <h2>Agnes API 设置</h2>
        <div className="settings-scroll">
          <Field label="API Key">
            <div className="key-field">
              <input type={showKey ? "text" : "password"} value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
              <button onClick={() => setShowKey(!showKey)}><Eye size={21} /></button>
            </div>
          </Field>
          <Field label="统一 Base URL">
            <GlassInput value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} />
          </Field>
          <Field label="HTTP 超时时间（秒）">
            <NumberStepper value={timeout} setValue={setTimeoutValue} min={10} max={600} step={10} />
          </Field>

          <div className="settings-section">
            <h3>对象存储上传</h3>
            <p>用于把本地素材上传成 Agnes 可用的公网 URL。当前支持 S3 兼容接口。</p>
          </div>
          <div className="grid two">
            <Field label="存储类型 provider">
              <GlassSelect value={storageProvider} onChange={(event) => setStorageProvider(event.target.value)} options={[{ value: "s3", label: "S3 兼容" }]} />
            </Field>
            <Field label="Region">
              <GlassInput placeholder="例如 us-east-1 / oss-cn-hangzhou" value={storageRegion} onChange={(event) => setStorageRegion(event.target.value)} />
            </Field>
          </div>
          <Field label="Endpoint URL">
            <GlassInput placeholder="https://s3.amazonaws.com 或 OSS/R2/MinIO Endpoint" value={storageEndpointUrl} onChange={(event) => setStorageEndpointUrl(event.target.value)} />
          </Field>
          <Field label="Bucket">
            <GlassInput placeholder="对象存储 Bucket 名称" value={storageBucket} onChange={(event) => setStorageBucket(event.target.value)} />
          </Field>
          <Field label="Access Key ID">
            <GlassInput value={storageAccessKeyId} onChange={(event) => setStorageAccessKeyId(event.target.value)} />
          </Field>
          <Field label="Secret Access Key">
            <div className="key-field">
              <input type={showStorageSecret ? "text" : "password"} value={storageSecretAccessKey} onChange={(event) => setStorageSecretAccessKey(event.target.value)} />
              <button onClick={() => setShowStorageSecret(!showStorageSecret)}><Eye size={21} /></button>
            </div>
          </Field>
          <Field label="公开访问 Base URL">
            <GlassInput placeholder="例如 https://cdn.example.com 或 Bucket 公网域名" value={storagePublicBaseUrl} onChange={(event) => setStoragePublicBaseUrl(event.target.value)} />
          </Field>
          <Field label="上传路径前缀">
            <GlassInput placeholder="agnes-assets" value={storageKeyPrefix} onChange={(event) => setStorageKeyPrefix(event.target.value)} />
          </Field>
          <p className="settings-path">设置文件：{settings?.settings_path || "E:\\AgnesMediaStudio\\data\\settings.yaml"}</p>
        </div>
        <div className="modal-actions">
          <button className="primary" disabled={saving} onClick={submit}>{saving ? "保存中..." : "保存设置"}</button>
          <button className="secondary" onClick={onClose}>取消</button>
        </div>
      </div>
    </div>
  );
}

function EmptyPreview({ type }) {
  const Icon = type === "video" ? Video : ImageIcon;
  return (
    <div className="empty-preview">
      <div className="empty-orbit">
        <Icon size={60} />
        <Sparkles size={18} className="spark s1" />
        <Sparkles size={16} className="spark s2" />
      </div>
      <h3>{type === "video" ? "等待创建任务" : "等待生成"}</h3>
      <p>{type === "video" ? "创建任务后，任务进度、轮询状态、最终视频和保存记录将显示在这里。" : "填写左侧参数后点击「生成图片」，这里会展示生成结果、响应 JSON 和资源保存状态。"}</p>
    </div>
  );
}

function LoadingPreview({ type }) {
  const Icon = type === "video" ? Video : ImageIcon;
  return (
    <div className="empty-preview loading-preview" aria-live="polite">
      <div className="loading-stage">
        <div className="loading-ring" />
        <div className="loading-ring delay" />
        <div className="loading-icon">
          <Icon size={58} />
          <Sparkles size={18} className="spark s1" />
          <Sparkles size={16} className="spark s2" />
        </div>
      </div>
      <h3>{type === "video" ? "视频任务进行中" : "图片生成中"}</h3>
      <p>{type === "video" ? "正在提交任务并轮询结果，请保持页面打开，完成后会在这里显示视频和响应信息。" : "正在向 Agnes 提交生成请求，请稍候，完成后会在这里显示图片、响应 JSON 和保存状态。"}</p>
      <div className="loading-dots"><span /><span /><span /></div>
    </div>
  );
}

function JsonPanel({ payload, title = "请求 JSON" }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="json-panel">
      <button onClick={() => setOpen(!open)}>
        <ChevronDown size={18} className={open ? "rotate" : ""} />
        {title}
        <span>›</span>
      </button>
      {open && <pre>{JSON.stringify(payload, null, 2)}</pre>}
    </div>
  );
}

function ImagePage({ assets, refreshAssets, state, setState }) {
  const update = (patch) => setState((current) => ({ ...current, ...patch }));
  const [previewMedia, setPreviewMedia] = useState(null);
  const { model, prompt, size, seed, sendSeed, tags, useImg2Img, responseFormat, assetUrl, manualUrl, localImageFile, downloadCopy, result, loading, error } = state;

  const imageAssets = assets.filter((asset) => asset.kind === "image" && asset.remote_url);
  const supportsDataUriInput = model === "agnes-image-2.0-flash";
  const payload = useMemo(() => {
    const imageInputs = [assetUrl, ...manualUrl.split("\n")].map((v) => v.trim()).filter(Boolean);
    return buildImagePayload({ model, prompt, size, seed, sendSeed, tags, useImg2Img, responseFormat, imageInputs });
  }, [assetUrl, manualUrl, model, prompt, responseFormat, seed, sendSeed, size, tags, useImg2Img]);

  async function submit() {
    update({ loading: true, error: "", result: null });
    try {
      let requestPayload = payload;
      if (supportsDataUriInput && localImageFile) {
        const dataUri = await readAsDataUri(localImageFile);
        const imageInputs = [assetUrl, ...manualUrl.split("\n"), dataUri].map((v) => v.trim()).filter(Boolean);
        requestPayload = buildImagePayload({ model, prompt, size, seed, sendSeed, tags, useImg2Img, responseFormat, imageInputs });
      }
      const response = await generateImage(requestPayload);
      update({ result: response });
      const urls = response?.data?.map((item) => item.url).filter(Boolean) || [];
      await Promise.all(urls.map((url, index) => addGeneratedAsset({
        kind: "image",
        url,
        title: `Generated image ${index + 1}`,
        prompt,
        model,
        params: requestPayload,
        raw_response: response,
        download_copy: downloadCopy,
      })));
      refreshAssets();
    } catch (err) {
      update({ error: err.message });
    } finally {
      update({ loading: false });
    }
  }

  return (
    <>
      <div className="workspace two-col">
        <section className="panel form-panel">
          <PanelTitle icon={SlidersHorizontal} title="请求参数" text="参数会实时转换为 Agnes 请求 JSON。需要启用图片时，优先从资源库选择已生成或登记过的公网 URL。" />
          <div className="panel-scroll">
          <Field label="模型 model">
            <GlassSelect value={model} onChange={(event) => update({ model: event.target.value })} options={IMAGE_MODELS} />
          </Field>
          <Field label="提示词 prompt">
            <textarea className="input textarea" value={prompt} maxLength={1000} onChange={(event) => update({ prompt: event.target.value })} />
            <span className="counter">{prompt.length}/1000</span>
          </Field>
          <div className="grid two">
            <Field label="尺寸 size">
              <GlassSelect value={size} onChange={(event) => update({ size: event.target.value })} options={["1024x768", "1024x1024", "768x1024", "1280x720"]} />
            </Field>
            <Field label="Seed">
              <NumberStepper value={seed} setValue={(value) => update({ seed: value })} min={0} max={2147483647} step={1} />
            </Field>
          </div>
          <div className="grid two">
            <Field label="应用原生图 tags">
              <GlassInput placeholder="添加应用原生图标签（英文逗号分隔）" value={useImg2Img ? "img2img" : ""} onChange={(event) => update({ useImg2Img: Boolean(event.target.value) })} />
            </Field>
            <Field label="标签 tags">
              <GlassInput placeholder="添加标签（英文逗号分隔）" value={tags} onChange={(event) => update({ tags: event.target.value })} />
            </Field>
          </div>
          <div className="grid two">
            <Field label="extra_body.response_format">
              <GlassSelect value={responseFormat} onChange={(event) => update({ responseFormat: event.target.value })} options={["url", "omit"]} />
            </Field>
            <Field label="从资源库选择 extra_body.image">
              <GlassSelect value={assetUrl} onChange={(event) => update({ assetUrl: event.target.value })} placeholder="请选择或输入图片 URL" options={[{ value: "", label: "请选择或输入图片 URL" }, ...imageAssets.map((asset) => ({ value: asset.remote_url, label: asset.title, media: mediaFromAsset(asset) }))]} />
            </Field>
          </div>
          <Field label="手动填写 extra_body.image URL">
            <GlassInput placeholder="支持 http(s) 链接" value={manualUrl} onChange={(event) => update({ manualUrl: event.target.value })} />
          </Field>
          {supportsDataUriInput && (
            <Field label="本地图片转 Data URI（仅 image 2.0）">
              <label className="file-picker">
                <input type="file" accept="image/*" onChange={(event) => update({ localImageFile: event.target.files?.[0] || null })} />
                <span>选择图片</span>
                <strong>{localImageFile?.name || "未选择图片"}</strong>
              </label>
            </Field>
          )}
          <label className="check-row">
            <input type="checkbox" checked={downloadCopy} onChange={(event) => update({ downloadCopy: event.target.checked })} />
            将生成图片下载到本地资源库
          </label>
          <JsonPanel payload={payload} />
          </div>
          <button className="primary wide" onClick={submit} disabled={loading}>
            <Sparkles size={18} />
            {loading ? "生成中..." : "生成图片"}
          </button>
        </section>
        <section className="panel result-panel">
          <PanelTitle icon={ImageIcon} title="结果预览" />
          <div className="panel-scroll result-scroll">
          {error && <div className="error-box">{error}</div>}
          {loading && !error && <LoadingPreview type="image" />}
          {!loading && !result && !error && <EmptyPreview type="image" />}
          {!loading && result?.data?.map((item, index) => (
            <button className="result-media media-trigger" key={item.url || index} onClick={() => setPreviewMedia({ type: "image", src: item.url, title: `生成图片 ${index + 1}` })}>
              <img src={item.url} alt={`生成图片 ${index + 1}`} />
              <code>{item.url}</code>
            </button>
          ))}
          </div>
          <div className="hint-row"><CircleHelp size={18} />生成的图片将自动保存到资源库，便于后续复用与管理。</div>
        </section>
        {previewMedia && <MediaLightbox media={previewMedia} onClose={() => setPreviewMedia(null)} />}
      </div>
    </>
  );
}

function VideoPage({ assets, refreshAssets, state, setState }) {
  const update = (patch) => setState((current) => ({ ...current, ...patch }));
  const [previewMedia, setPreviewMedia] = useState(null);
  const { model, prompt, mode, ratio, duration, frames, fps, steps, seed, negativePrompt, assetUrl, manualUrl, localInputFile, pollInterval, maxWait, taskTimeout, result, loading, error } = state;
  const inputAssets = assets.filter((asset) => ["image", "video"].includes(asset.kind) && asset.remote_url);
  const safeMode = ["ti2vid", "keyframes"].includes(mode) ? mode : "ti2vid";

  const [width, height] = ratio.split("x").map(Number);
  const payload = useMemo(() => {
    const images = [assetUrl, manualUrl].map((item) => item.trim()).filter(Boolean);
    const body = {
      model,
      prompt,
      mode: safeMode,
      width,
      height,
      num_frames: Number(frames),
      frame_rate: Number(fps),
      seconds: String(duration),
      num_inference_steps: Number(steps),
      seed: Number(seed),
    };
    if (negativePrompt.trim()) body.negative_prompt = negativePrompt.trim();
    if (images.length) {
      body.image = images.length === 1 ? images[0] : images;
      body.extra_body = { image: images, mode: safeMode };
    }
    return body;
  }, [assetUrl, duration, frames, fps, height, manualUrl, safeMode, model, negativePrompt, prompt, seed, steps, width]);

  async function submit() {
    update({ loading: true, error: "", result: null });
    try {
      let requestPayload = payload;
      if (localInputFile) {
        const uploaded = await uploadStorageAsset({
          kind: localInputFile.type.startsWith("video/") ? "video" : "image",
          title: localInputFile.name,
          file: localInputFile,
        });
        const uploadedUrl = uploaded.remote_url;
        const images = [assetUrl, manualUrl, uploadedUrl].map((item) => item.trim()).filter(Boolean);
        requestPayload = {
          ...payload,
          image: images.length === 1 ? images[0] : images,
          extra_body: { ...(payload.extra_body || {}), image: images, mode: safeMode },
        };
        refreshAssets();
      }
      let response = await createVideo(requestPayload);
      update({ result: response });
      const videoId = response.video_id;
      if (!videoId) throw new Error("Agnes 创建视频任务后没有返回 video_id，无法按 V2.0 推荐方式轮询。");
      const started = Date.now();
      while (Date.now() - started < maxWait * 1000) {
        await new Promise((resolve) => setTimeout(resolve, pollInterval * 1000));
        try {
          response = await getVideo(videoId);
          update({ result: response, error: "" });
        } catch (pollError) {
          if (!isTransientVideoPollError(pollError.message)) throw pollError;
          update({
            result: {
              ...response,
              status: response.status || "queued",
              last_poll_error: pollError.message,
            },
          });
          continue;
        }
        if (isVideoComplete(response)) break;
      }
      const videoUrl = getVideoUrl(response);
      if (videoUrl) {
        await addGeneratedAsset({
          kind: "video",
          url: videoUrl,
          title: "Generated video",
          prompt,
          model,
          params: requestPayload,
          raw_response: response,
          download_copy: true,
        });
        refreshAssets();
      }
    } catch (err) {
      update({ error: err.message });
    } finally {
      update({ loading: false });
    }
  }

  return (
    <>
      <div className="workspace two-col">
        <section className="panel form-panel">
          <PanelTitle icon={SlidersHorizontal} title="请求参数" text="配置视频生成任务的各项参数，提交后将在右侧查看任务进度与结果。" />
          <div className="panel-scroll">
          <Field label="模型 model"><GlassSelect value={model} onChange={(event) => update({ model: event.target.value })} options={VIDEO_MODELS} /></Field>
          <Field label="提示词 prompt"><textarea className="input textarea" value={prompt} maxLength={2000} onChange={(event) => update({ prompt: event.target.value })} /><span className="counter">{prompt.length}/2000</span></Field>
          <div className="grid two">
            <Field label="模式 mode"><GlassSelect value={safeMode} onChange={(event) => update({ mode: event.target.value })} options={["ti2vid", "keyframes"]} /></Field>
            <Field label="宽高比 ratio"><GlassSelect value={ratio} onChange={(event) => update({ ratio: event.target.value })} options={[{ value: "1152x768", label: "3:2 (1152x768)" }, { value: "1280x720", label: "16:9 (1280x720)" }, { value: "768x1152", label: "2:3 (768x1152)" }]} /></Field>
          </div>
          <div className="grid three">
            <Field label="时长 duration（秒）"><NumberStepper value={duration} setValue={(value) => update({ duration: value })} min={1} max={30} /></Field>
            <Field label="帧数 num_frames"><NumberStepper value={frames} setValue={(value) => update({ frames: value })} min={9} max={441} step={8} /></Field>
            <Field label="帧率 frame_rate（fps）"><NumberStepper value={fps} setValue={(value) => update({ fps: value })} min={1} max={60} /></Field>
          </div>
          <div className="grid two">
            <Field label="推理步数 num_inference_steps"><GlassSelect value={String(steps)} onChange={(event) => update({ steps: Number(event.target.value) })} options={["30", "40", "50"]} /></Field>
            <Field label="随机种子 seed"><GlassInput value={seed} onChange={(event) => update({ seed: Number(event.target.value) || 0 })} /></Field>
          </div>
          <Field label="负面提示词 negative_prompt"><GlassInput placeholder="输入负面提示词（可选）" value={negativePrompt} onChange={(event) => update({ negativePrompt: event.target.value })} /></Field>
          <div className="grid two">
            <Field label="从资源库选择 image / extra_body.image"><GlassSelect value={assetUrl} onChange={(event) => update({ assetUrl: event.target.value })} options={[{ value: "", label: "选择公网图片或视频 URL" }, ...inputAssets.map((asset) => ({ value: asset.remote_url, label: `${asset.kind === "video" ? "Video" : "Image"} · ${asset.title}`, media: mediaFromAsset(asset) }))]} /></Field>
            <Field label="手动填写 image URL"><GlassInput placeholder="支持 http(s) 链接" value={manualUrl} onChange={(event) => update({ manualUrl: event.target.value })} /></Field>
          </div>
          <Field label="本地图片/视频（先上传对象存储）">
            <label className="file-picker">
              <input type="file" accept="image/*,video/*" onChange={(event) => update({ localInputFile: event.target.files?.[0] || null })} />
              <span>选择文件</span>
              <strong>{localInputFile?.name || "未选择文件"}</strong>
            </label>
          </Field>
          <div className="grid three">
            <Field label="任务超时间（分） task_timeout"><NumberStepper value={taskTimeout} setValue={(value) => update({ taskTimeout: value })} min={1} max={60} /></Field>
            <Field label="轮询间隔（秒） poll_interval"><NumberStepper value={pollInterval} setValue={(value) => update({ pollInterval: value })} min={3} max={120} /></Field>
            <Field label="最大等待时间（秒） max_wait_time"><NumberStepper value={maxWait} setValue={(value) => update({ maxWait: value })} min={30} max={7200} step={30} /></Field>
          </div>
          <JsonPanel payload={payload} />
          </div>
          <button className="primary wide" onClick={submit} disabled={loading}><Sparkles size={18} />{loading ? "任务进行中..." : "创建视频任务"}</button>
        </section>
        <section className="panel result-panel">
          <PanelTitle icon={Clock3} title="任务 / 结果" />
          <div className="panel-scroll result-scroll">
          {error && <div className="error-box">{error}</div>}
          {loading && !error && !result && <LoadingPreview type="video" />}
          {!loading && !result && !error && <EmptyPreview type="video" />}
          {result && (
            <div className="task-card">
              <div className="task-status">{result.status || "unknown"}<span>{result.progress ?? 0}%</span></div>
              {getVideoUrl(result) && (
                <div className="video-trigger media-trigger" role="button" tabIndex={0} onClick={() => setPreviewMedia({ type: "video", src: getVideoUrl(result), title: "生成视频" })} onKeyDown={(event) => event.key === "Enter" && setPreviewMedia({ type: "video", src: getVideoUrl(result), title: "生成视频" })}>
                  <video src={getVideoUrl(result)} muted playsInline />
                </div>
              )}
              <JsonPanel payload={result} title="响应详情" />
            </div>
          )}
          </div>
          <div className="hint-row"><CircleHelp size={18} />任务创建后将自动开始轮询，直到完成或达到最大等待时间。</div>
        </section>
        {previewMedia && <MediaLightbox media={previewMedia} onClose={() => setPreviewMedia(null)} />}
      </div>
    </>
  );
}

function PanelTitle({ icon: Icon, title, text }) {
  return (
    <div className="panel-title">
      <span><Icon size={21} /></span>
      <div>
        <h3>{title}</h3>
        {text && <p>{text}</p>}
      </div>
    </div>
  );
}

function LibraryPage({ assets, refreshAssets, state, setState }) {
  const update = (patch) => setState((current) => ({ ...current, ...patch }));
  const { tab, kind, title, url, query, file, filterKind } = state;
  const [previewMedia, setPreviewMedia] = useState(null);

  async function addUrl() {
    if (!url.trim()) return;
    await addUrlAsset({ kind, title: title || "外部资源", url });
    update({ url: "", title: "" });
    refreshAssets();
  }

  async function upload() {
    if (!file) return;
    await uploadStorageAsset({ kind, title: title || file.name, file });
    update({ file: null, title: "" });
    refreshAssets();
  }

  const filtered = assets.filter((asset) => {
    const hay = `${asset.title || ""} ${asset.remote_url || ""}`.toLowerCase();
    const matchQuery = hay.includes(query.toLowerCase());
    const matchKind = filterKind === "all" || asset.kind === filterKind;
    return matchQuery && matchKind;
  });

  return (
    <>
      <section className="panel add-panel">
        <PanelTitle icon={SlidersHorizontal} title="添加资源" text="资源库只登记 Agnes 可用的公网 URL。可直接填写 URL，或先上传到对象存储再自动登记 URL。" />
        <div className="tabs">
          <button className={tab === "url" ? "active" : ""} onClick={() => update({ tab: "url" })}>登记公网 URL</button>
          <button className={tab === "upload" ? "active" : ""} onClick={() => update({ tab: "upload" })}>上传到对象存储</button>
        </div>
        <div className="resource-form">
          <Field label="类型"><GlassSelect value={kind} onChange={(event) => update({ kind: event.target.value })} options={[{ value: "image", label: "Image" }, { value: "video", label: "Video" }]} /></Field>
          <Field label="标题"><GlassInput placeholder="为该资源添加一个标题" value={title} onChange={(event) => update({ title: event.target.value })} /></Field>
          {tab === "url" ? (
            <>
              <Field label="公网 URL"><GlassInput placeholder="https://example.com/asset.png" value={url} onChange={(event) => update({ url: event.target.value })} /></Field>
              <button className="primary" onClick={addUrl}><Plus size={18} />添加 URL 资源</button>
            </>
          ) : (
            <>
              <Field label="本地文件">
                <label className="file-picker">
                  <input type="file" onChange={(event) => update({ file: event.target.files?.[0] || null })} />
                  <span>选择文件</span>
                  <strong>{file?.name || "未选择文件"}</strong>
                </label>
              </Field>
              <button className="primary" onClick={upload}><Upload size={18} />上传并登记 URL</button>
            </>
          )}
        </div>
      </section>
      <section className="panel library-panel">
        <div className="library-head">
          <h3>资源（{filtered.length}）</h3>
          <div className="library-tools">
            <div className="search"><LinkIcon size={18} /><input placeholder="搜索资源标题或 URL" value={query} onChange={(event) => update({ query: event.target.value })} /></div>
            <GlassSelect
              value={filterKind}
              onChange={(event) => update({ filterKind: event.target.value })}
              options={[
                { value: "all", label: "全部资源" },
                { value: "image", label: "只看图片" },
                { value: "video", label: "只看视频" },
              ]}
            />
          </div>
        </div>
        {filtered.length === 0 && <div className="empty-small">暂无资源</div>}
        <div className="asset-list">
          {filtered.map((asset) => <AssetCard key={asset.id} asset={asset} onPreview={() => setPreviewMedia(mediaFromAsset(asset))} onDelete={async () => { await deleteAsset(asset.id); refreshAssets(); }} />)}
        </div>
        <div className="pagination"><button>‹</button><button className="current">1</button><button>›</button><button className="page-size">10 条/页</button></div>
      </section>
      {previewMedia && <MediaLightbox media={previewMedia} onClose={() => setPreviewMedia(null)} />}
    </>
  );
}

function AssetCard({ asset, onPreview, onDelete }) {
  const preview = getAssetPreviewUrl(asset);
  return (
    <article className="asset-card">
      <div className="thumb media-trigger" role="button" tabIndex={preview ? 0 : -1} onClick={preview ? onPreview : undefined} onKeyDown={(event) => preview && event.key === "Enter" && onPreview()}>
        {asset.kind === "video" ? <video src={preview} muted playsInline /> : preview ? <img src={preview} alt={asset.title} /> : <ImageIcon size={54} />}
      </div>
      <div className="asset-info">
        <h4>{asset.title || asset.id}</h4>
        <p><Clock3 size={16} />生成时间 {String(asset.created_at || "").slice(0, 19)} · {asset.kind === "image" ? "Image" : "Video"}</p>
        {asset.remote_url && <PathRow icon={LinkIcon} label="公网 URL" value={asset.remote_url} />}
        {asset.local_path && <PathRow icon={Folder} label="本地预览文件" value={asset.local_path} />}
      </div>
      <div className="asset-actions">
        <button className="delete" onClick={onDelete}><Trash2 size={18} />删除</button>
      </div>
    </article>
  );
}

function PathRow({ icon: Icon, label, value }) {
  return (
    <div className="path-row">
      <strong><Icon size={19} />{label}</strong>
      <span>{value}</span>
      <button onClick={() => navigator.clipboard?.writeText(value)}><Copy size={18} /></button>
    </div>
  );
}

function App() {
  const [page, setPage] = useState("image");
  const [settings, setSettings] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [assets, setAssets] = useState([]);
  const [error, setError] = useState("");
  const [imageState, setImageState] = useState({
    model: IMAGE_MODELS[0],
    prompt: "A cinematic product photo of a translucent glass robot making coffee, soft studio light",
    size: "1024x768",
    seed: 42,
    sendSeed: true,
    tags: "",
    useImg2Img: false,
    responseFormat: "url",
    assetUrl: "",
    manualUrl: "",
    localImageFile: null,
    downloadCopy: true,
    result: null,
    loading: false,
    error: "",
  });
  const [videoState, setVideoState] = useState({
    model: VIDEO_MODELS[0],
    prompt: "A slow cinematic dolly shot through a neon greenhouse while glass flowers bloom with synchronized ambient sound",
    mode: "ti2vid",
    ratio: "1152x768",
    duration: 5,
    frames: 121,
    fps: 24,
    steps: 30,
    seed: 1234,
    negativePrompt: "",
    assetUrl: "",
    manualUrl: "",
    localInputFile: null,
    pollInterval: 5,
    maxWait: 1800,
    taskTimeout: 10,
    result: null,
    loading: false,
    error: "",
  });
  const [libraryState, setLibraryState] = useState({
    tab: "url",
    kind: "image",
    title: "",
    url: "",
    query: "",
    file: null,
    filterKind: "all",
  });

  async function refreshAll() {
    try {
      const [settingsData, assetsData] = await Promise.all([getSettings(), getAssets()]);
      setSettings(settingsData);
      setAssets(assetsData.items || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    requestAnimationFrame(() => {
      document.querySelectorAll(".panel-scroll").forEach((element) => {
        element.scrollTop = 0;
      });
    });
  }, [page]);

  return (
    <div className="app-shell">
      <Sidebar page={page} setPage={setPage} settings={settings} openSettings={() => setShowSettings(true)} />
      <main className="main-area">
        {error && <div className="global-error">{error}</div>}
        {page === "image" && <ImagePage assets={assets} refreshAssets={refreshAll} state={imageState} setState={setImageState} />}
        {page === "video" && <VideoPage assets={assets} refreshAssets={refreshAll} state={videoState} setState={setVideoState} />}
        {page === "library" && <LibraryPage assets={assets} refreshAssets={refreshAll} state={libraryState} setState={setLibraryState} />}
      </main>
      {showSettings && <SettingsModal settings={settings} onClose={() => setShowSettings(false)} onSaved={setSettings} />}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
