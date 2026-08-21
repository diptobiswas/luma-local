"use client";
/* eslint-disable @next/next/no-img-element -- image URLs are supplied by the local RAW engine */

import { useEffect, useMemo, useRef, useState } from "react";
import { adjustmentKeys, buildExportPayload, buildPreviewFilter, defaultAdjustments, fullCrop, isFullCrop, normalizeAdjustments, normalizeCrop, type AdjustmentKey, type Adjustments, type Crop, type ImportResponse, type Photo } from "./lib/editor";

const API_BASE = process.env.NEXT_PUBLIC_LUMA_API ?? "http://127.0.0.1:8765";
const controls = adjustmentKeys.map((key) => ({ key, label: key === "warmth" ? "Warmth" : key[0].toUpperCase() + key.slice(1), min: key === "exposure" ? -5 : -100, max: key === "exposure" ? 5 : 100, step: key === "exposure" ? .05 : 1 }));
const urlFor = (path?: string) => !path ? "" : path.startsWith("http") ? path : `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
const displayValue = (key: AdjustmentKey, value: number) => value === 0 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(key === "exposure" ? 2 : 0)}`;
const sizeLabel = (bytes?: number) => bytes ? `${(bytes / 1048576).toFixed(1)} MB` : "Sony RAW";
const cropPresets = [{ label: "Free", ratio: 0 }, { label: "Original", ratio: -1 }, { label: "1:1", ratio: 1 }, { label: "4:5", ratio: 4 / 5 }, { label: "3:2", ratio: 3 / 2 }, { label: "16:9", ratio: 16 / 9 }] as const;

export default function Home() {
  const folderInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [sessionId, setSessionId] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Record<string, Adjustments>>({});
  const [crops, setCrops] = useState<Record<string, Crop>>({});
  const [cropMode, setCropMode] = useState(false);
  const [cropPresetsByPhoto, setCropPresetsByPhoto] = useState<Record<string, string>>({});
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
  const cropDrag = useRef<{ pointerId: number; x: number; y: number; crop: Crop; width: number; height: number } | undefined>(undefined);
  const [copied, setCopied] = useState<Adjustments>();
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [picks, setPicks] = useState<Set<string>>(new Set());
  const [before, setBefore] = useState(false);
  const [busy, setBusy] = useState<"import" | "export" | "">("");
  const [progress, setProgress] = useState(0);
  const [quality, setQuality] = useState(90);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [imageLoading, setImageLoading] = useState(false);

  const active = photos.find((photo) => photo.id === activeId);
  const settings = activeId ? edits[activeId] ?? defaultAdjustments : defaultAdjustments;
  const crop = activeId ? crops[activeId] ?? fullCrop : fullCrop;
  const cropPreset = activeId ? cropPresetsByPhoto[activeId] ?? "Original" : "Original";
  const targetIds = selected.size ? [...selected] : activeId ? [activeId] : [];
  const filter = useMemo(() => before ? "none" : buildPreviewFilter(settings), [before, settings]);

  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(""), 2300); return () => clearTimeout(id); }, [toast]);
  useEffect(() => {
    const down = (event: KeyboardEvent) => { if (event.code === "Space" && !(event.target instanceof HTMLInputElement)) { event.preventDefault(); setBefore(true); } };
    const up = (event: KeyboardEvent) => { if (event.code === "Space") setBefore(false); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  async function importFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = [...list].filter((file) => /\.(arw|jpe?g|png)$/i.test(file.name));
    if (!files.length) return setError("No supported files found. Choose ARW, JPEG, or PNG photos.");
    setBusy("import"); setError(""); setProgress(7);
    const timer = window.setInterval(() => setProgress((value) => Math.min(91, value + 4)), 300);
    try {
      const body = new FormData(); files.forEach((file) => body.append("files", file));
      const response = await fetch(`${API_BASE}/api/import`, { method: "POST", body });
      if (!response.ok) throw new Error((await response.text()) || `Import failed (${response.status})`);
      const data = await response.json() as ImportResponse;
      const next = data.photos.map((photo, index) => ({ ...photo, id: String(photo.id), name: photo.name || files[index]?.name || `Photo ${index + 1}` }));
      setSessionId(data.session_id); setPhotos(next); setActiveId(next[0]?.id); setSelected(new Set(next[0] ? [next[0].id] : []));
      setEdits(Object.fromEntries(next.map((photo) => [photo.id, { ...defaultAdjustments }]))); setCrops({}); setCropPresetsByPhoto({}); setCropMode(false); setRatings({}); setPicks(new Set()); setProgress(100);
      setToast(`${next.length} photo${next.length === 1 ? "" : "s"} ready`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not connect to the local Luma engine."); }
    finally { clearInterval(timer); setBusy(""); }
  }

  function choose(id: string, additive: boolean) {
    setActiveId(id); setImageLoading(true);
    setSelected((current) => { if (!additive) return new Set([id]); const next = new Set(current); if (next.has(id) && next.size > 1) next.delete(id); else next.add(id); return next; });
  }
  function setCrop(next: Crop) {
    if (!activeId) return;
    setCrops((current) => ({ ...current, [activeId]: normalizeCrop(next) }));
  }
  function chooseCropPreset(label: string, ratio: number) {
    if (activeId) setCropPresetsByPhoto((current) => ({ ...current, [activeId]: label }));
    if (ratio < 0) { if (activeId) setCrops((current) => { const next = { ...current }; delete next[activeId]; return next; }); return; }
    if (!ratio) return;
    const imageRatio = activeId ? imageRatios[activeId] ?? 1 : 1;
    const normalizedRatio = ratio / imageRatio;
    const width = normalizedRatio >= 1 ? 1 : normalizedRatio;
    const height = normalizedRatio >= 1 ? 1 / normalizedRatio : 1;
    setCrop({ x: (1 - width) / 2, y: (1 - height) / 2, width, height });
  }
  function resizeCrop(scale: number) {
    const centerX = crop.x + crop.width / 2; const centerY = crop.y + crop.height / 2;
    const baseRatio = crop.width / crop.height;
    const width = baseRatio >= 1 ? scale : scale * baseRatio;
    const height = baseRatio >= 1 ? scale / baseRatio : scale;
    setCrop({ x: centerX - width / 2, y: centerY - height / 2, width, height });
    if (activeId) setCropPresetsByPhoto((current) => ({ ...current, [activeId]: current[activeId] === "Original" ? "Free" : current[activeId] ?? "Free" }));
  }
  function resizeFreeCrop(axis: "width" | "height", size: number) {
    const centerX = crop.x + crop.width / 2; const centerY = crop.y + crop.height / 2;
    const next = axis === "width"
      ? { ...crop, x: centerX - size / 2, width: size }
      : { ...crop, y: centerY - size / 2, height: size };
    setCrop(next);
    if (activeId) setCropPresetsByPhoto((current) => ({ ...current, [activeId]: "Free" }));
  }
  function moveCrop(axis: "x" | "y", center: number) {
    setCrop(axis === "x" ? { ...crop, x: center - crop.width / 2 } : { ...crop, y: center - crop.height / 2 });
  }
  function startCropDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!cropMode) return;
    const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!bounds) return;
    cropDrag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, crop: { ...crop }, width: bounds.width, height: bounds.height };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function dragCrop(event: React.PointerEvent<HTMLDivElement>) {
    const drag = cropDrag.current; if (!drag || drag.pointerId !== event.pointerId) return;
    setCrop({ ...drag.crop, x: drag.crop.x + (event.clientX - drag.x) / drag.width, y: drag.crop.y + (event.clientY - drag.y) / drag.height });
  }
  function setAdjustment(key: AdjustmentKey, value: number) {
    if (!activeId) return;
    setEdits((current) => ({ ...current, [activeId]: normalizeAdjustments({ ...(current[activeId] ?? defaultAdjustments), [key]: value }) }));
  }
  function togglePick(id: string) { setPicks((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  function apply(ids: string[]) {
    if (!activeId || !ids.length) return;
    setEdits((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, { ...settings }])) }));
    setToast(`Edit applied to ${ids.length} photo${ids.length === 1 ? "" : "s"}`);
  }
  async function exportImages(ids: string[]) {
    if (!sessionId || !ids.length) return;
    setBusy("export"); setError("");
    try {
      const response = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/export`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildExportPayload(ids, edits, quality, crops)) });
      if (!response.ok) throw new Error((await response.text()) || `Export failed (${response.status})`);
      const blob = await response.blob(); const href = URL.createObjectURL(blob); const anchor = document.createElement("a");
      anchor.href = href; anchor.download = "luma-exports.zip"; anchor.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000); setToast("Export downloaded");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Export failed."); }
    finally { setBusy(""); }
  }

  return <main className={`editor-shell ${photos.length ? "has-photos" : "is-empty"}`}>
    <header className="topbar">
      <span className="brand-mark" aria-hidden="true">L</span><div className="brand-copy"><strong>Luma</strong><span>Local RAW studio</span></div>
      <span className="local-status"><i /> Local only</span>{photos.length > 0 && <span className="photo-count">{photos.length} photo{photos.length === 1 ? "" : "s"}</span>}
      <button className="export-button" disabled={!targetIds.length || busy === "export"} onClick={() => void exportImages(targetIds)}>{busy === "export" ? <><i className="spinner" /> Exporting</> : <>Export <span>↗</span></>}</button>
    </header>

    <aside className="library-panel" aria-label="Photo library">
      <div className="library-title"><div><p className="eyebrow">Library</p><h1>{photos.length ? "Your shoot" : "Your photographs, beautifully simple."}</h1></div>{photos.length > 0 && <button className="add-button" aria-label="Add photos" onClick={() => fileInput.current?.click()}>+</button>}</div>
      {!photos.length ? <div className="empty-library">
        <p>Open a folder of Sony RAW files. Your originals stay untouched on this Mac.</p>
        <button className="primary-button" disabled={busy === "import"} onClick={() => folderInput.current?.click()}>{busy === "import" ? <><i className="spinner dark" /> Preparing previews</> : <>Choose ARW folder</>}</button>
        <button className="file-button" onClick={() => fileInput.current?.click()}>or choose individual files</button>
        <div className="format-card"><b>RAW</b><span>ARW, JPEG, PNG</span><small>Processed entirely on your device</small></div>
      </div> : <>
        <div className="selection-bar"><span>{selected.size} selected</span><button onClick={() => setSelected(new Set(photos.map((photo) => photo.id)))}>Select all</button></div>
        <ol className="photo-list">{photos.map((photo, index) => <li key={photo.id} className={`${activeId === photo.id ? "active" : ""} ${selected.has(photo.id) ? "selected" : ""}`}>
          <button className="photo-button" aria-pressed={selected.has(photo.id)} onClick={(event) => choose(photo.id, event.metaKey || event.ctrlKey || event.shiftKey)}>
            <span className="photo-number">{String(index + 1).padStart(2, "0")}</span><img src={urlFor(photo.thumbnail_url)} alt="" />
            <span className="photo-info"><strong>{photo.name}</strong><small>{sizeLabel(photo.size_bytes)}</small></span><span className="check">{selected.has(photo.id) ? "✓" : ""}</span>
          </button><span className="photo-flags"><button className={picks.has(photo.id) ? "picked" : ""} aria-label={`Toggle pick for ${photo.name}`} onClick={() => togglePick(photo.id)}>◆</button>{ratings[photo.id] ? `${ratings[photo.id]}★` : ""}</span>
        </li>)}</ol>
      </>}
      <input ref={folderInput} className="sr-only" type="file" multiple accept=".arw,.ARW,image/jpeg,image/png" {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)} onChange={(e) => void importFiles(e.target.files)} />
      <input ref={fileInput} className="sr-only" type="file" multiple accept=".arw,.ARW,image/jpeg,image/png" onChange={(e) => void importFiles(e.target.files)} />
    </aside>

    <section className="canvas-panel" aria-label="Photo preview">
      {busy === "import" ? <div className="progress-card" role="status"><i className="spinner large" /><strong>Building local previews</strong><span>Decoding {progress}%</span><div><i style={{ width: `${progress}%` }} /></div></div> : !active ?
        <div className="canvas-empty"><span className="aperture" aria-hidden="true">◉</span><strong>A quiet place for your best frames.</strong><small>Import a shoot to begin editing.</small></div> : <>
          <div className={`preview-stage ${cropMode ? "is-cropping" : "has-crop"}`}>{imageLoading && <i className="spinner large preview-load" />}<div className={`preview-image-frame ${!cropMode && !isFullCrop(crop) ? "cropped" : ""}`} style={!cropMode && !isFullCrop(crop) ? { aspectRatio: (imageRatios[active.id] ?? 1) * crop.width / crop.height } : undefined}><img className={imageLoading ? "loading" : ""} src={urlFor(active.base_preview_url)} alt={`Preview of ${active.name}`} style={!cropMode && !isFullCrop(crop) ? { filter, position: "absolute", width: `${100 / crop.width}%`, maxWidth: "none", maxHeight: "none", left: `${-crop.x / crop.width * 100}%`, top: `${-crop.y / crop.height * 100}%` } : { filter }} onLoad={(event) => { const ratio = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight; setImageLoading(false); setImageRatios((current) => ({ ...current, [active.id]: ratio })); }} onError={() => { setImageLoading(false); setError("Preview unavailable. Check that the local Luma engine is running."); }} />{cropMode && <div className="crop-shade" aria-label="Crop area. Drag to reposition." role="group" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.width * 100}%`, height: `${crop.height * 100}%` }} onPointerDown={startCropDrag} onPointerMove={dragCrop} onPointerUp={() => { cropDrag.current = undefined; }} onPointerCancel={() => { cropDrag.current = undefined; }}><i className="crop-grid vertical first" /><i className="crop-grid vertical second" /><i className="crop-grid horizontal first" /><i className="crop-grid horizontal second" /></div>}</div>{before && <span className="original-label">Original</span>}</div>
          <div className="preview-tools"><div><strong>{active.name}</strong><small>{sizeLabel(active.size_bytes)}{!isFullCrop(crop) ? " · Cropped" : ""}</small></div><button className={`crop-toggle ${cropMode ? "active" : ""}`} aria-pressed={cropMode} onClick={() => setCropMode((value) => !value)}><span aria-hidden="true">⌗</span> {cropMode ? "Done" : "Crop"}</button><span className="stars">{[1,2,3,4,5].map((star) => <button key={star} className={(ratings[active.id] ?? 0) >= star ? "filled" : ""} aria-label={`${star} stars`} onClick={() => setRatings((current) => ({ ...current, [active.id]: current[active.id] === star ? 0 : star }))}>★</button>)}</span><button className={`pick ${picks.has(active.id) ? "picked" : ""}`} aria-pressed={picks.has(active.id)} onClick={() => togglePick(active.id)}>◆ <span>{picks.has(active.id) ? "Picked" : "Pick"}</span></button><button className="before" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)}><kbd>Space</kbd> Hold for before</button></div>
        </>}
    </section>

    <aside className="adjust-panel" aria-label="Editing controls">
      <div className="panel-title"><div><p className="eyebrow">Develop</p><h2>Adjustments</h2></div><button disabled={!activeId} onClick={() => { if (activeId) setEdits((current) => ({ ...current, [activeId]: { ...defaultAdjustments } })); }}>Reset</button></div>
      {!activeId ? <p className="adjust-empty">Your edit controls will appear here once a photo is open.</p> : <>
        {cropMode && <section className="crop-controls" aria-label="Crop controls"><div className="crop-heading"><div><b>Crop</b><small>Only this photo</small></div><button disabled={isFullCrop(crop)} onClick={() => chooseCropPreset("Original", -1)}>Reset crop</button></div><div className="crop-presets" aria-label="Aspect ratio">{cropPresets.map(({ label, ratio }) => <button key={label} className={cropPreset === label ? "active" : ""} aria-pressed={cropPreset === label} onClick={() => chooseCropPreset(label, ratio)}>{label}</button>)}</div>{cropPreset === "Free" ? <div className="crop-dimensions"><label><span>Width <output>{Math.round(crop.width * 100)}%</output></span><input aria-label="Crop width" type="range" min="5" max="100" value={Math.round(crop.width * 100)} onChange={(event) => resizeFreeCrop("width", +event.target.value / 100)} /></label><label><span>Height <output>{Math.round(crop.height * 100)}%</output></span><input aria-label="Crop height" type="range" min="5" max="100" value={Math.round(crop.height * 100)} onChange={(event) => resizeFreeCrop("height", +event.target.value / 100)} /></label></div> : <label><span>Size <output>{Math.round(Math.max(crop.width, crop.height) * 100)}%</output></span><input aria-label="Crop size" type="range" min="10" max="100" value={Math.round(Math.max(crop.width, crop.height) * 100)} style={{ "--progress": `${Math.max(crop.width, crop.height) * 100}%` } as React.CSSProperties} onChange={(event) => resizeCrop(+event.target.value / 100)} /></label>}<div className="crop-position"><label><span>Horizontal</span><input aria-label="Crop horizontal position" type="range" min={crop.width / 2} max={1 - crop.width / 2} step="0.001" value={crop.x + crop.width / 2} onChange={(event) => moveCrop("x", +event.target.value)} /></label><label><span>Vertical</span><input aria-label="Crop vertical position" type="range" min={crop.height / 2} max={1 - crop.height / 2} step="0.001" value={crop.y + crop.height / 2} onChange={(event) => moveCrop("y", +event.target.value)} /></label></div></section>}
        <div className="edit-actions"><button onClick={() => { setCopied({ ...settings }); setToast("Settings copied"); }}>Copy</button><button disabled={!copied} onClick={() => { if (copied && activeId) setEdits((current) => ({ ...current, [activeId]: { ...copied } })); setToast("Settings pasted"); }}>Paste</button><button disabled={selected.size < 2} onClick={() => apply([...selected])}>Apply to selected</button></div>
        <div className="control-list">{controls.map(({ key, label, min, max, step }) => { const value = settings[key]; const pct = (value - min) / (max - min) * 100; return <div className="control" key={key}><span><b>{label}</b><output>{displayValue(key, value)}</output></span><input aria-label={label} type="range" min={min} max={max} step={step} value={value} style={{ "--progress": `${pct}%` } as React.CSSProperties} onChange={(event) => setAdjustment(key, Number(event.target.value))} /></div>; })}</div>
        <button className="apply-all" disabled={photos.length < 2} onClick={() => apply(photos.map((photo) => photo.id))}>Apply current edit to all {photos.length}</button>
        <div className="export-settings"><div className="quality"><span><b>Export quality</b><output>{quality}%</output></span><input aria-label="Export quality" type="range" min="50" max="100" value={quality} style={{ "--progress": `${(quality - 50) * 2}%` } as React.CSSProperties} onChange={(event) => setQuality(+event.target.value)} /></div><div><button disabled={!targetIds.length || !!busy} onClick={() => void exportImages(targetIds)}>Export selected</button><button disabled={!photos.length || !!busy} onClick={() => void exportImages(photos.map((photo) => photo.id))}>Export all</button></div></div>
      </>}
    </aside>
    {error && <div className="notice error" role="alert"><b>!</b><span>{error}</span><button aria-label="Dismiss" onClick={() => setError("")}>×</button></div>}{toast && <div className="notice toast" role="status"><b>✓</b><span>{toast}</span></div>}
  </main>;
}
