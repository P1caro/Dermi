import { useEffect, useRef, useState } from "react";
import ModelPicker from "../components/ModelPicker.jsx";
import Result from "../components/Result.jsx";
import { fetchJSON } from "../lib/api.js";
import shrinkPhoto from "../lib/shrink.js";

const MAX_MB = 10;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/bmp"];

const readSaved = () => { try { return localStorage.getItem("dermi-model"); } catch { return null; } };
const saveModel = (id) => { try { localStorage.setItem("dermi-model", id); } catch { /* abaikan */ } };

export default function Check() {
  const [models, setModels] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState({ title: "Loading models…", text: "Connecting to server" });
  const [alert, setAlert] = useState(null); // { text, warn }
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const output = useRef(null);

  // Ambil daftar model. Space gratis bisa tertidur, jadi dicoba berulang sampai 3 menit.
  useEffect(() => {
    let stopped = false;
    (async () => {
      const started = Date.now();
      for (let attempt = 0; !stopped; attempt++) {
        try {
          const r = await fetchJSON("/api/models", {}, 20000);
          if (stopped) return;
          if (r.ok && r.data?.models) {
            const usable = r.data.models.filter((m) => m.available);
            const pick = usable.find((m) => m.id === readSaved()) || usable.find((m) => m.id === r.data.default) || usable[0];
            setModels(r.data.models);
            setSelected(pick?.id ?? null);
            setStatus({ title: "No model ready", text: "Check model files and libraries" });
            setAlert(pick ? null : { text: "Server is connected but no model is usable. Check the models/ folder and server log." });
            return;
          }
        } catch { /* server tidur / sedang start: coba lagi */ }
        if (stopped) return;
        const waited = Math.round((Date.now() - started) / 1000);
        if (waited > 180) {
          setStatus({ title: "Server unreachable", text: "Reload the page to retry" });
          setAlert({ text: "Can't reach the Dermi server. Make sure the backend is running, then reload." });
          return;
        }
        setStatus({ title: "Waiting for server…", text: `Make sure the backend is running (${waited}s)` });
        if (attempt === 1) setAlert({ text: "Waiting for the server. This page connects automatically.", warn: true });
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    })();
    return () => { stopped = true; };
  }, []);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  // Di HP hasilnya ada di bawah foto
  useEffect(() => {
    if (result && window.innerWidth < 900) output.current.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [result]);

  function pickFile(file) {
    if (!file || busy) return;
    if (!OK_TYPES.includes(file.type)) return setFileNote("Use a JPG, PNG, WEBP or BMP image.");
    if (file.size > MAX_MB * 1024 * 1024) return setFileNote(`File is over ${MAX_MB} MB.`);
    setPhoto(file);
    setFileNote(file.name);
    setResult(null);
    setAlert(null);
  }

  function chooseModel(id) {
    setSelected(id);
    saveModel(id);
  }

  function reset() {
    setPhoto(null);
    setPreviewUrl("");
    setResult(null);
    setFileNote("");
    setAlert(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function analyze(e) {
    e.preventDefault();
    if (!photo) return setFileNote("Choose a photo first.");
    if (!selected) return setAlert({ text: "Wait for the model list to load.", warn: true });

    setAlert(null);
    setBusy(true);
    try {
      const upload = await shrinkPhoto(photo);
      const body = new FormData();
      body.append("file", upload, upload.name);
      body.append("model", selected);
      const r = await fetchJSON("/api/analyze", { method: "POST", body }, 300000);
      if (r.ok && r.data) {
        setResult(r.data);
        setFileNote("Pick another photo, or switch models and analyze again.");
      } else {
        setAlert({ text: r.data?.error || `Server error ${r.status}. Try again shortly.` });
      }
    } catch (err) {
      setAlert({ text: err.name === "AbortError"
        ? "Analysis took too long. Try again."
        : "Can't connect to the Dermi server. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const zoneClass = ["lens dropzone", previewUrl && "has-image", dragging && "is-dragover", busy && "is-scanning"].filter(Boolean).join(" ");
  const drag = (over) => (e) => { e.preventDefault(); setDragging(over); };

  return (
    <section className="analyzer">
      <div className="analyzer-input">
        <h1>Skin health check</h1>

        <form className="upload-form" onSubmit={analyze} noValidate>
          <label className={zoneClass} onDragEnter={drag(true)} onDragOver={drag(true)} onDragLeave={drag(false)}
            onDrop={(e) => { drag(false)(e); pickFile(e.dataTransfer.files[0]); }}>
            <input className="visually-hidden" type="file" accept=".jpg,.jpeg,.png,.webp,.bmp,image/*"
              onChange={(e) => { pickFile(e.target.files[0]); e.target.value = ""; }} />
            <div className="lens-rings" aria-hidden="true" />
            {previewUrl && <img className="lens-photo" src={previewUrl} alt="Your uploaded photo" />}
            <span className="dropzone-text">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4V8Zm8 8.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" /></svg><strong>Choose photo</strong><span>or drop it here</span></span>
            <span className="scan-line" aria-hidden="true" />
          </label>

          <p className="file-name" aria-live="polite">{fileNote}</p>

          <ModelPicker models={models} selected={selected} status={status} onChoose={chooseModel} />

          {alert && <p className={`alert ${alert.warn ? "alert-warn" : "alert-error"}`} role="alert">{alert.text}</p>}

          <button className="btn btn-block" type="submit" disabled={busy}>
            <span>{busy ? "Analyzing…" : result ? "Analyze again" : "Analyze photo"}</span>
          </button>
          {photo && (
            <button className="btn-reset" type="button" onClick={reset} disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4" /></svg>
              Reset
            </button>
          )}
        </form>
      </div>

      <div className="analyzer-output" aria-live="polite" ref={output}>
        <Result data={result} />
      </div>
    </section>
  );
}
