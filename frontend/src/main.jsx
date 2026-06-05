import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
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
  uploadAsset,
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

function GlassSelect(props) {
  return <select className="input select" {...props} />;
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

function HeaderActions() {
  return (
    <div className="top-actions">
      <button className="pill-button">
        <CircleHelp size={19} />
        帮助中心
      </button>
      <button className="icon-pill">
        <MoreHorizontal size={21} />
      </button>
    </div>
  );
}

function Sidebar({ page, setPage, settings, openSettings }) {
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
          <span>{settings?.project_path || "E:\\AgnesMediaStudio"}</span>
          <Folder size={22} />
        </div>
      </div>

      <div className="profile-card">
        <div className="avatar">A</div>
        <div>
          <strong>Agnes</strong>
          <span>创意工作者</span>
        </div>
        <ChevronDown size={18} />
      </div>
    </aside>
  );
}

function Hero({ page }) {
  const meta = {
    image: {
      kicker: "AGNES IMAGE WORKFLOW",
      title: "图片生成",
      text: "集中管理提示词、图像输入、seed、尺寸和响应格式。生成结果会进入资源库，后续可以继续作为图片或视频输入复用。",
      type: "image",
    },
    video: {
      kicker: "AGNES VIDEO WORKFLOW",
      title: "视频生成",
      text: "创建 Agnes 月度视频任务，支持文生视频、图生视频、多种输入和参数模板模式，并可自定义轮询和保存方式。",
      type: "video",
    },
    library: {
      kicker: "ASSET LIBRARY",
      title: "资源库",
      text: "统一管理 Agnes 生成的结果、外部公网 URL 和本地预览文件，便于团队协作、分享与审阅。",
      type: "library",
    },
  }[page];
  const Icon = page === "video" ? Video : page === "library" ? Archive : FileImage;
  return (
    <section className="hero-card">
      <div>
        <div className="kicker">{meta.kicker}</div>
        <h2>{meta.title}</h2>
        <p>{meta.text}</p>
      </div>
      <div className={cls("hero-visual", meta.type)}>
        <Icon size={74} />
        <Sparkles size={22} className="spark s1" />
        <Sparkles size={16} className="spark s2" />
      </div>
    </section>
  );
}

function SettingsModal({ settings, onClose, onSaved }) {
  const [apiKey, setApiKey] = useState(settings?.api_key || "");
  const [baseUrl, setBaseUrl] = useState(settings?.base_url || "https://apihub.agnes-ai.com/v1");
  const [timeout, setTimeoutValue] = useState(settings?.timeout || 120);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      const next = await saveSettings({ api_key: apiKey, base_url: baseUrl, timeout });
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
        <p className="settings-path">设置文件：{settings?.settings_path || "E:\\AgnesMediaStudio\\data\\settings.yaml"}</p>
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

function JsonPanel({ payload }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="json-panel">
      <button onClick={() => setOpen(!open)}>
        <ChevronDown size={18} className={open ? "rotate" : ""} />
        请求 JSON
        <span>›</span>
      </button>
      {open && <pre>{JSON.stringify(payload, null, 2)}</pre>}
    </div>
  );
}

function ImagePage({ assets, refreshAssets }) {
  const [model, setModel] = useState(IMAGE_MODELS[0]);
  const [prompt, setPrompt] = useState("A cinematic product photo of a translucent glass robot making coffee, soft studio light");
  const [size, setSize] = useState("1024x768");
  const [seed, setSeed] = useState(42);
  const [sendSeed, setSendSeed] = useState(true);
  const [tags, setTags] = useState("");
  const [useImg2Img, setUseImg2Img] = useState(false);
  const [responseFormat, setResponseFormat] = useState("url");
  const [assetUrl, setAssetUrl] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [downloadCopy, setDownloadCopy] = useState(true);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const imageAssets = assets.filter((asset) => asset.kind === "image" && asset.remote_url);
  const payload = useMemo(() => {
    const urls = [assetUrl, ...manualUrl.split("\n")].map((v) => v.trim()).filter(Boolean);
    const body = { model, prompt, size };
    if (sendSeed) body.seed = Number(seed);
    const tagList = tags.split(",").map((v) => v.trim()).filter(Boolean);
    if (useImg2Img) tagList.unshift("img2img");
    if (tagList.length) body.tags = [...new Set(tagList)];
    const extra = {};
    if (responseFormat !== "omit") extra.response_format = responseFormat;
    if (urls.length) extra.image = urls;
    if (Object.keys(extra).length) body.extra_body = extra;
    return body;
  }, [assetUrl, manualUrl, model, prompt, responseFormat, seed, sendSeed, size, tags, useImg2Img]);

  async function submit() {
    setLoading(true);
    setError("");
    try {
      const response = await generateImage(payload);
      setResult(response);
      const urls = response?.data?.map((item) => item.url).filter(Boolean) || [];
      await Promise.all(urls.map((url, index) => addGeneratedAsset({
        kind: "image",
        url,
        title: `Generated image ${index + 1}`,
        prompt,
        model,
        params: payload,
        raw_response: response,
        download_copy: downloadCopy,
      })));
      refreshAssets();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Hero page="image" />
      <div className="workspace two-col">
        <section className="panel form-panel">
          <PanelTitle icon={SlidersHorizontal} title="请求参数" text="参数会实时转换为 Agnes 请求 JSON。需要启用图片时，优先从资源库选择已生成或登记过的公网 URL。" />
          <Field label="模型 model">
            <GlassSelect value={model} onChange={(event) => setModel(event.target.value)}>
              {IMAGE_MODELS.map((item) => <option key={item}>{item}</option>)}
            </GlassSelect>
          </Field>
          <Field label="提示词 prompt">
            <textarea className="input textarea" value={prompt} maxLength={1000} onChange={(event) => setPrompt(event.target.value)} />
            <span className="counter">{prompt.length}/1000</span>
          </Field>
          <div className="grid two">
            <Field label="尺寸 size">
              <GlassSelect value={size} onChange={(event) => setSize(event.target.value)}>
                {["1024x768", "1024x1024", "768x1024", "1280x720"].map((item) => <option key={item}>{item}</option>)}
              </GlassSelect>
            </Field>
            <Field label="Seed">
              <NumberStepper value={seed} setValue={setSeed} min={0} max={2147483647} step={1} />
            </Field>
          </div>
          <div className="grid two">
            <Field label="应用原生图 tags">
              <GlassInput placeholder="添加应用原生图标签（英文逗号分隔）" value={useImg2Img ? "img2img" : ""} onChange={(event) => setUseImg2Img(Boolean(event.target.value))} />
            </Field>
            <Field label="标签 tags">
              <GlassInput placeholder="添加标签（英文逗号分隔）" value={tags} onChange={(event) => setTags(event.target.value)} />
            </Field>
          </div>
          <div className="grid two">
            <Field label="extra_body.response_format">
              <GlassSelect value={responseFormat} onChange={(event) => setResponseFormat(event.target.value)}>
                <option>url</option>
                <option>omit</option>
              </GlassSelect>
            </Field>
            <Field label="从资源库选择 extra_body.image">
              <GlassSelect value={assetUrl} onChange={(event) => setAssetUrl(event.target.value)}>
                <option value="">请选择或输入图片 URL</option>
                {imageAssets.map((asset) => <option key={asset.id} value={asset.remote_url}>{asset.title}</option>)}
              </GlassSelect>
            </Field>
          </div>
          <Field label="手动填写 extra_body.image URL">
            <GlassInput placeholder="支持 http(s) 链接" value={manualUrl} onChange={(event) => setManualUrl(event.target.value)} />
          </Field>
          <label className="check-row">
            <input type="checkbox" checked={downloadCopy} onChange={(event) => setDownloadCopy(event.target.checked)} />
            将生成图片下载到本地资源库
          </label>
          <JsonPanel payload={payload} />
          <button className="primary wide" onClick={submit} disabled={loading}>
            <Sparkles size={18} />
            {loading ? "生成中..." : "生成图片"}
          </button>
        </section>
        <section className="panel result-panel">
          <PanelTitle icon={ImageIcon} title="结果预览" />
          {error && <div className="error-box">{error}</div>}
          {!result && !error && <EmptyPreview type="image" />}
          {result?.data?.map((item, index) => (
            <div className="result-media" key={item.url || index}>
              <img src={item.url} alt={`生成图片 ${index + 1}`} />
              <code>{item.url}</code>
            </div>
          ))}
          <div className="hint-row"><CircleHelp size={18} />生成的图片将自动保存到资源库，便于后续复用与管理。</div>
        </section>
      </div>
    </>
  );
}

function VideoPage({ assets, refreshAssets }) {
  const [model, setModel] = useState(VIDEO_MODELS[0]);
  const [prompt, setPrompt] = useState("A slow cinematic dolly shot through a neon greenhouse while glass flowers bloom with synchronized ambient sound");
  const [mode, setMode] = useState("s2vd");
  const [ratio, setRatio] = useState("1152x768");
  const [duration, setDuration] = useState(5);
  const [frames, setFrames] = useState(121);
  const [fps, setFps] = useState(24);
  const [steps, setSteps] = useState(30);
  const [seed, setSeed] = useState(1234);
  const [negativePrompt, setNegativePrompt] = useState("");
  const [assetUrl, setAssetUrl] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [pollInterval, setPollInterval] = useState(10);
  const [maxWait, setMaxWait] = useState(1800);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const imageAssets = assets.filter((asset) => asset.kind === "image" && asset.remote_url);

  const [width, height] = ratio.split("x").map(Number);
  const payload = useMemo(() => {
    const images = [assetUrl, manualUrl].map((item) => item.trim()).filter(Boolean);
    const body = {
      model,
      prompt,
      mode,
      width,
      height,
      num_frames: Number(frames),
      frame_rate: Number(fps),
      num_inference_steps: Number(steps),
      seed: Number(seed),
    };
    if (negativePrompt.trim()) body.negative_prompt = negativePrompt.trim();
    if (images.length) {
      body.image = images.length === 1 ? images[0] : images;
      body.extra_body = { image: images, mode };
    }
    return body;
  }, [assetUrl, frames, fps, height, manualUrl, mode, model, negativePrompt, prompt, seed, steps, width]);

  async function submit() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      let response = await createVideo(payload);
      setResult(response);
      const taskId = response.task_id || response.id;
      const started = Date.now();
      while (taskId && Date.now() - started < maxWait * 1000) {
        await new Promise((resolve) => setTimeout(resolve, pollInterval * 1000));
        response = await getVideo(taskId);
        setResult(response);
        if (["completed", "failed"].includes(String(response.status).toLowerCase())) break;
      }
      if (response.video_url) {
        await addGeneratedAsset({
          kind: "video",
          url: response.video_url,
          title: "Generated video",
          prompt,
          model,
          params: payload,
          raw_response: response,
          download_copy: true,
        });
        refreshAssets();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Hero page="video" />
      <div className="workspace two-col">
        <section className="panel form-panel">
          <PanelTitle icon={SlidersHorizontal} title="请求参数" text="配置视频生成任务的各项参数，提交后将在右侧查看任务进度与结果。" />
          <Field label="模型 model"><GlassSelect value={model} onChange={(event) => setModel(event.target.value)}>{VIDEO_MODELS.map((item) => <option key={item}>{item}</option>)}</GlassSelect></Field>
          <Field label="提示词 prompt"><textarea className="input textarea" value={prompt} maxLength={2000} onChange={(event) => setPrompt(event.target.value)} /><span className="counter">{prompt.length}/2000</span></Field>
          <div className="grid two">
            <Field label="模式 mode"><GlassSelect value={mode} onChange={(event) => setMode(event.target.value)}><option>s2vd</option><option>ti2vid</option><option>keyframes</option></GlassSelect></Field>
            <Field label="宽高比 ratio"><GlassSelect value={ratio} onChange={(event) => setRatio(event.target.value)}><option value="1152x768">3:2 (1152x768)</option><option value="1280x720">16:9 (1280x720)</option><option value="768x1152">2:3 (768x1152)</option></GlassSelect></Field>
          </div>
          <div className="grid three">
            <Field label="时长 duration（秒）"><NumberStepper value={duration} setValue={setDuration} min={1} max={30} /></Field>
            <Field label="帧数 num_frames"><NumberStepper value={frames} setValue={setFrames} min={9} max={441} step={8} /></Field>
            <Field label="帧率 frame_rate（fps）"><NumberStepper value={fps} setValue={setFps} min={1} max={60} /></Field>
          </div>
          <div className="grid two">
            <Field label="推理步数 num_inference_steps"><GlassSelect value={steps} onChange={(event) => setSteps(Number(event.target.value))}><option>30</option><option>40</option><option>50</option></GlassSelect></Field>
            <Field label="随机种子 seed"><GlassInput value={seed} onChange={(event) => setSeed(Number(event.target.value) || 0)} /></Field>
          </div>
          <Field label="负面提示词 negative_prompt"><GlassInput placeholder="输入负面提示词（可选）" value={negativePrompt} onChange={(event) => setNegativePrompt(event.target.value)} /></Field>
          <div className="grid two">
            <Field label="从图像或视频 image / extra_body.image"><GlassSelect value={assetUrl} onChange={(event) => setAssetUrl(event.target.value)}><option value="">Choose image</option>{imageAssets.map((asset) => <option key={asset.id} value={asset.remote_url}>{asset.title}</option>)}</GlassSelect></Field>
            <Field label="手动填写 image URL"><GlassInput placeholder="支持 http(s) 链接" value={manualUrl} onChange={(event) => setManualUrl(event.target.value)} /></Field>
          </div>
          <div className="grid three">
            <Field label="任务超时间（分） task_timeout"><NumberStepper value={duration * 2} setValue={() => {}} min={1} max={60} /></Field>
            <Field label="轮询间隔（秒） poll_interval"><NumberStepper value={pollInterval} setValue={setPollInterval} min={3} max={120} /></Field>
            <Field label="最大等待时间（秒） max_wait_time"><NumberStepper value={maxWait} setValue={setMaxWait} min={30} max={7200} step={30} /></Field>
          </div>
          <JsonPanel payload={payload} />
          <button className="primary wide" onClick={submit} disabled={loading}><Sparkles size={18} />{loading ? "任务进行中..." : "创建视频任务"}</button>
        </section>
        <section className="panel result-panel">
          <PanelTitle icon={Clock3} title="任务 / 结果" />
          {error && <div className="error-box">{error}</div>}
          {!result && !error && <EmptyPreview type="video" />}
          {result && (
            <div className="task-card">
              <div className="task-status">{result.status || "unknown"}<span>{result.progress ?? 0}%</span></div>
              <pre>{JSON.stringify(result, null, 2)}</pre>
              {result.video_url && <video src={result.video_url} controls />}
            </div>
          )}
          <div className="hint-row"><CircleHelp size={18} />任务创建后将自动开始轮询，直到完成或达到最大等待时间。</div>
        </section>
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

function LibraryPage({ assets, refreshAssets }) {
  const [tab, setTab] = useState("url");
  const [kind, setKind] = useState("image");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [query, setQuery] = useState("");
  const [file, setFile] = useState(null);

  async function addUrl() {
    if (!url.trim()) return;
    await addUrlAsset({ kind, title: title || "外部资源", url });
    setUrl("");
    setTitle("");
    refreshAssets();
  }

  async function upload() {
    if (!file) return;
    await uploadAsset({ kind, title: title || file.name, file });
    setFile(null);
    setTitle("");
    refreshAssets();
  }

  const filtered = assets.filter((asset) => {
    const hay = `${asset.title || ""} ${asset.remote_url || ""}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  });

  return (
    <>
      <Hero page="library" />
      <section className="panel add-panel">
        <PanelTitle icon={SlidersHorizontal} title="添加资源" text="登记公网 URL 或上传本地预览文件，资源将作为 Agnes 输入、素材的来源之一被引用与使用。" />
        <div className="tabs">
          <button className={tab === "url" ? "active" : ""} onClick={() => setTab("url")}>登记公网 URL</button>
          <button className={tab === "upload" ? "active" : ""} onClick={() => setTab("upload")}>上传本地预览文件</button>
        </div>
        <div className="resource-form">
          <Field label="类型"><GlassSelect value={kind} onChange={(event) => setKind(event.target.value)}><option value="image">Image</option><option value="video">Video</option></GlassSelect></Field>
          <Field label="标题"><GlassInput placeholder="为该资源添加一个标题" value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
          {tab === "url" ? (
            <>
              <Field label="公网 URL"><GlassInput placeholder="https://example.com/asset.png" value={url} onChange={(event) => setUrl(event.target.value)} /></Field>
              <button className="primary" onClick={addUrl}><Plus size={18} />添加 URL 资源</button>
            </>
          ) : (
            <>
              <Field label="本地文件"><input className="input file-input" type="file" onChange={(event) => setFile(event.target.files?.[0] || null)} /></Field>
              <button className="primary" onClick={upload}><Upload size={18} />上传资源</button>
            </>
          )}
        </div>
      </section>
      <section className="panel library-panel">
        <div className="library-head">
          <h3>资源（{filtered.length}）</h3>
          <div className="library-tools">
            <div className="search"><LinkIcon size={18} /><input placeholder="搜索资源标题或 URL" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
            <button className="filter"><SlidersHorizontal size={18} />筛选<ChevronDown size={16} /></button>
          </div>
        </div>
        {filtered.length === 0 && <div className="empty-small">暂无资源</div>}
        {filtered.map((asset) => <AssetCard key={asset.id} asset={asset} onDelete={async () => { await deleteAsset(asset.id); refreshAssets(); }} />)}
        <div className="pagination"><button>‹</button><button className="current">1</button><button>›</button><select><option>10 条/页</option></select></div>
      </section>
    </>
  );
}

function AssetCard({ asset, onDelete }) {
  const preview = asset.local_url ? `http://127.0.0.1:8007${asset.local_url}` : asset.remote_url;
  return (
    <article className="asset-card">
      <div className="thumb">
        {asset.kind === "video" ? <video src={preview} controls /> : preview ? <img src={preview} alt={asset.title} /> : <ImageIcon size={54} />}
      </div>
      <div className="asset-info">
        <h4>{asset.title || asset.id}</h4>
        <p><Clock3 size={16} />生成时间 {String(asset.created_at || "").slice(0, 19)} · {asset.kind === "image" ? "Image" : "Video"}</p>
        {asset.remote_url && <PathRow icon={LinkIcon} label="公网 URL" value={asset.remote_url} />}
        {asset.local_path && <PathRow icon={Folder} label="本地预览文件" value={asset.local_path} />}
      </div>
      <button className="delete" onClick={onDelete}><Trash2 size={18} />删除</button>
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

  return (
    <div className="app-shell">
      <Sidebar page={page} setPage={setPage} settings={settings} openSettings={() => setShowSettings(true)} />
      <main className="main-area">
        <HeaderActions />
        {error && <div className="global-error">{error}</div>}
        {page === "image" && <ImagePage assets={assets} refreshAssets={refreshAll} />}
        {page === "video" && <VideoPage assets={assets} refreshAssets={refreshAll} />}
        {page === "library" && <LibraryPage assets={assets} refreshAssets={refreshAll} />}
      </main>
      {showSettings && <SettingsModal settings={settings} onClose={() => setShowSettings(false)} onSaved={setSettings} />}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
