"""
Dermi — memuat model dan membuat prediksi, untuk beberapa model sekaligus.

Model yang didukung (dipilih per analisis dari halaman web):
  yolo26_cls      PyTorch, Ultralytics (.pt)     models/yolo26_cls/
  convnext_tiny   Keras (.keras)                 models/convnext_tiny/
  densenet121     Keras (.keras)                 models/densenet121/
  mobilenetv4     PyTorch, timm (.pt)            models/mobilenetv4/

Setiap folder berisi file model + model_config.json (nama kelas, threshold, dan
metrik test) dan, untuk model Keras, ood_stats.npz (statistik Mahalanobis untuk
menolak foto bukan kulit). Susunan lama (skinning_model.keras + model_config.json
+ ood_stats.npz langsung di models/) masih bisa dipakai untuk satu model Keras.

Setiap foto melewati pengecekan yang sama sebelum hasilnya keluar:
  1. Cek gambar      terlalu kecil atau hitam-putih -> ditolak
  2. Cek warna       piksel berwarna kulit terlalu sedikit -> ditolak
  3. Model           prediksi (+ TTA flip horizontal)
  4. Cek fitur       jarak Mahalanobis, hanya kalau model punya ood_stats.npz
  5. Bukan_Kulit     kelas "bukan kulit" menang -> ditolak
  6. Keyakinan       confidence rendah atau selisih top-2 tipis -> "belum pasti"

Model dimuat saat pertama dipakai, lalu tetap di memori.
"""

from __future__ import annotations

import glob
import importlib
import importlib.util
import json
import logging
import os
import sys
import threading
import time
from dataclasses import dataclass, field

import numpy as np
from PIL import Image, ImageOps

# Ultralytics tidak perlu mengecek update/unduhan dari internet saat web berjalan
os.environ.setdefault("YOLO_OFFLINE", "1")
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

log = logging.getLogger("dermi")

DEFAULT_CLASSES = [
    "Jerawat", "Kulit_Kering_atau_Dehidrasi", "Kulit_Kusam_atau_Noda_Hitam",
    "Kulit_Sensitif_atau_iritasi", "Pori_Pori_Besar", "Produksi_Minyak_Berlebih",
    "Tanda_Tanda_Penuaan", "Bukan_Kulit",
]
NONSKIN = "Bukan_Kulit"

DEFAULT_THRESHOLDS = {
    "img_size": 224,
    "tta_flip": True,
    "min_image_side": 64,
    "grayscale_max_channel_diff": 4.0,
    "skin_ratio_threshold": 0.15,
    "conf_threshold": 0.50,
    "margin_threshold": 0.05,
}

# Urutan dan deskripsi di menu pilih model. Akurasi & kecepatan dibaca dari
# model_config.json masing-masing model (bagian "metrics"); angka di bawah hanya
# cadangan kalau config tidak punya metrik (diambil dari ringkasan_perbandingan.csv).
MODEL_SPECS = [
    {"id": "yolo26_cls", "name": "YOLO26-cls", "backend": "yolo",
     "summary": "Hampir seakurat model terbaik, jauh lebih cepat", "skin_acc": 88.9, "latency_ms": 72},
    {"id": "convnext_tiny", "name": "ConvNeXt-Tiny", "backend": "keras",
     "summary": "Akurat, tapi lambat di CPU", "skin_acc": 86.8, "latency_ms": 1626},
    {"id": "densenet121", "name": "DenseNet121", "backend": "keras",
     "summary": "Kuat membaca tekstur kulit yang halus", "skin_acc": 85.9, "latency_ms": 613},
    {"id": "mobilenetv4", "name": "MobileNetV4", "backend": "timm",
     "summary": "Paling cepat dan ringan", "skin_acc": 84.1, "latency_ms": 42},
]


def fmt_ms(ms: float) -> str:
    """72 -> "72 ms", 1626 -> "1,6 detik" (format Indonesia)."""
    if ms >= 1000:
        return f"{ms / 1000:.1f} detik".replace(".", ",")
    return f"{ms:.0f} ms"


@dataclass
class AnalysisResult:
    status: str                                   # "ok" | "uncertain" | "rejected"
    reason: str = ""
    label: str | None = None
    confidence: float = 0.0
    top_k: list = field(default_factory=list)     # [(label, prob), ...]
    checks: dict = field(default_factory=dict)
    model_id: str = ""
    model_name: str = ""
    elapsed_ms: float = 0.0


class ModelUnavailable(Exception):
    pass


# ---------------------------------------------------------------------------
# Image helpers and color check (PIL + numpy only)
# ---------------------------------------------------------------------------
def load_image(stream) -> Image.Image:
    """Open any upload as RGB: fixes EXIF rotation, flattens transparency."""
    img = Image.open(stream)
    img = ImageOps.exif_transpose(img)
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        img = img.convert("RGBA")
        bg = Image.new("RGB", img.size, (255, 255, 255))
        bg.paste(img, mask=img.split()[-1])
        return bg
    return img.convert("RGB")


def skin_pixel_ratio(img: Image.Image) -> float:
    """Share of pixels whose color falls in a human-skin range (YCrCb + HSV rules).
    Same rule as the training notebook, so its calibrated threshold applies."""
    small = img.convert("RGB").resize((224, 224))
    ycc = np.asarray(small.convert("YCbCr"), dtype=np.int16)
    hsv = np.asarray(small.convert("HSV"), dtype=np.int16)
    y, cb, cr = ycc[..., 0], ycc[..., 1], ycc[..., 2]
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    m_ycc = (cr >= 133) & (cr <= 180) & (cb >= 77) & (cb <= 135) & (y >= 40)
    m_hsv = ((h <= 35) | (h >= 234)) & (s >= 15) & (s <= 200) & (v >= 40)
    return float((m_ycc & m_hsv).mean())


def grayscale_score(img: Image.Image) -> float:
    small = np.asarray(img.resize((64, 64)), dtype=np.float32)
    return float(np.mean(np.max(small, -1) - np.min(small, -1)))


def _softmax_if_needed(p: np.ndarray) -> np.ndarray:
    p = np.asarray(p, dtype=np.float64)
    if p.min() < 0 or abs(p.sum() - 1.0) > 1e-3:
        e = np.exp(p - p.max())
        p = e / e.sum()
    return p


def _first(patterns):
    for pat in patterns:
        hits = sorted(glob.glob(pat))
        if hits:
            return hits[0]
    return None


def _read_json(path):
    if path and os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return {}


# ---------------------------------------------------------------------------
# Backends
# ---------------------------------------------------------------------------
class KerasModel:
    def __init__(self, path, cfg, ood_path):
        import keras  # imported here so the app starts even without TensorFlow
        model = keras.models.load_model(path, compile=False)
        self.img_size = int(cfg.get("img_size", 224))
        n_out = int(model.outputs[0].shape[-1])
        self.class_names = list(cfg.get("class_names") or DEFAULT_CLASSES)
        if len(self.class_names) != n_out:
            self.class_names = DEFAULT_CLASSES[:n_out]

        self.ood = None
        layer_name = cfg.get("feature_layer")
        feat_layer = None
        if ood_path and os.path.exists(ood_path):
            try:
                feat_layer = model.get_layer(layer_name) if layer_name else next(
                    l for l in reversed(model.layers) if "GlobalAveragePooling" in type(l).__name__)
            except (ValueError, StopIteration):
                feat_layer = None
        if feat_layer is not None:
            self.net = keras.Model(model.inputs[0], [feat_layer.output, model.outputs[0]])
            d = np.load(ood_path)
            self.ood = {"means": d["means"].astype(np.float64),
                        "precision": d["precision"].astype(np.float64),
                        "threshold": float(d["threshold"])}
        else:
            self.net = keras.Model(model.inputs[0], [model.outputs[0]])

    def predict(self, imgs):
        x = np.stack([np.asarray(i.resize((self.img_size, self.img_size), Image.BILINEAR),
                                 dtype=np.float32) for i in imgs])
        out = self.net(x, training=False)
        out = out if isinstance(out, (list, tuple)) else [out]
        probs = np.asarray(out[-1])
        feats = np.asarray(out[0]).reshape(len(imgs), -1) if len(out) == 2 else None
        return probs, feats

    def mahalanobis(self, feat):
        diff = feat[None, :] - self.ood["means"]
        d2 = np.einsum("ij,jk,ik->i", diff, self.ood["precision"], diff)
        return float(d2.min())


class YoloModel:
    def __init__(self, path, cfg):
        from ultralytics import YOLO
        self.model = YOLO(path)
        self.img_size = int(cfg.get("img_size", 224))
        names = self.model.names
        self.class_names = [names[i] for i in sorted(names)]
        self.ood = None

    def predict(self, imgs):
        res = self.model.predict(source=list(imgs), imgsz=self.img_size, verbose=False, device="cpu")
        return np.stack([r.probs.data.cpu().numpy() for r in res]), None


class TimmModel:
    def __init__(self, path, cfg):
        import timm
        import torch
        ckpt = torch.load(path, map_location="cpu", weights_only=False)
        self.class_names = list(ckpt.get("class_names") or cfg.get("class_names") or DEFAULT_CLASSES)
        self.img_size = int(ckpt.get("img_size", cfg.get("img_size", 224)))
        self.mean = np.asarray(ckpt.get("mean", (0.485, 0.456, 0.406)), dtype=np.float32)
        self.std = np.asarray(ckpt.get("std", (0.229, 0.224, 0.225)), dtype=np.float32)
        self.model = timm.create_model(ckpt["model_name"], pretrained=False,
                                       num_classes=int(ckpt.get("num_classes", len(self.class_names))))
        self.model.load_state_dict(ckpt["state_dict"])
        self.model.eval()
        self.torch = torch
        self.ood = None

    def predict(self, imgs):
        torch = self.torch
        x = np.stack([np.asarray(i.resize((self.img_size, self.img_size), Image.BILINEAR),
                                 dtype=np.float32) / 255.0 for i in imgs])
        x = (x - self.mean) / self.std
        x = torch.from_numpy(x.transpose(0, 3, 1, 2).copy())
        with torch.no_grad():
            probs = torch.softmax(self.model(x), dim=1).numpy()
        return probs, None


# ---------------------------------------------------------------------------
# Cek library yang dibutuhkan tiap jenis model
# ---------------------------------------------------------------------------
BACKEND_LIBS = {"keras": ["tensorflow", "keras"], "yolo": ["torch", "ultralytics"], "timm": ["torch", "timm"]}
def missing_libs(backend):
    """Library yang belum terpasang di Python yang sedang menjalankan server."""
    importlib.invalidate_caches()        # supaya library yang baru di-install langsung terdeteksi
    return [m for m in BACKEND_LIBS[backend] if importlib.util.find_spec(m) is None]


# ---------------------------------------------------------------------------
# Registry
# ---------------------------------------------------------------------------
class ModelRegistry:
    def __init__(self, models_dir: str):
        self.models_dir = models_dir
        self.root_cfg = _read_json(os.path.join(models_dir, "model_config.json"))
        self._loaded = {}
        self._errors = {}
        self._lock = threading.Lock()
        self.entries = [self._discover(spec) for spec in MODEL_SPECS]

    # -- where are the files? ----------------------------------------------
    def _discover(self, spec):
        d = os.path.join(self.models_dir, spec["id"])
        ext = {"keras": ["*.keras", "*.h5"], "yolo": ["*.pt"], "timm": ["*.pt", "*.pth"]}[spec["backend"]]
        path = _first([os.path.join(d, e) for e in ext] + [os.path.join(d, "**", e) for e in ext])
        cfg = _read_json(os.path.join(d, "model_config.json"))
        ood_path = os.path.join(d, "ood_stats.npz")

        # Susunan lama: satu model Keras langsung di models/, dikenali dari model_config.json
        root_backbone = (self.root_cfg.get("metrics") or {}).get("backbone")
        if not path and spec["backend"] == "keras" and root_backbone == spec["id"]:
            root_model = os.path.join(self.models_dir, self.root_cfg.get("model_file", "skinning_model.keras"))
            if not os.path.exists(root_model):
                root_model = _first([os.path.join(self.models_dir, "*.keras")])
            if root_model:
                path, cfg = root_model, self.root_cfg
                ood_path = os.path.join(self.models_dir, self.root_cfg.get("ood_stats_file", "ood_stats.npz"))

        metrics = cfg.get("metrics") or {}
        skin_acc = metrics.get("test_acc_skin_only")
        return {**spec, "path": path, "cfg": cfg,
                "ood_path": ood_path if os.path.exists(ood_path) else None,
                "skin_acc": round(skin_acc * 100, 1) if skin_acc else spec["skin_acc"],
                "latency_ms": metrics.get("latency_ms_cpu") or spec["latency_ms"]}

    def _entry(self, model_id):
        for e in self.entries:
            if e["id"] == model_id:
                return e
        raise ModelUnavailable("Model tidak dikenal.")

    def _usable(self, e):
        return bool(e["path"]) and not missing_libs(e["backend"])

    def available_ids(self):
        return [e["id"] for e in self.entries if self._usable(e)]

    def default_id(self):
        """DERMI_DEFAULT_MODEL kalau diisi, kalau tidak model terpasang yang paling akurat."""
        ids = self.available_ids()
        wanted = os.environ.get("DERMI_DEFAULT_MODEL")
        if wanted in ids:
            return wanted
        if not ids:
            return MODEL_SPECS[0]["id"]
        return max(ids, key=lambda i: self._entry(i)["skin_acc"])

    def describe(self):
        """Daftar untuk menu pilih model."""
        ok_entries = [e for e in self.entries if self._usable(e)]
        ranked = [e for e in self.entries if e["path"]] or self.entries   # peringkat dari angka test, bukan dari yang sedang bisa jalan
        best = max(ranked, key=lambda e: e["skin_acc"])["id"]
        fastest = min(ranked, key=lambda e: e["latency_ms"])["id"] if len(ranked) > 1 else None
        out = []
        for e in self.entries:
            ok = e in ok_entries
            summary = e["summary"]
            if e["id"] == best:
                summary = "Paling akurat" + (" dan cepat" if e["latency_ms"] < 300 else
                                             ", tapi lambat di CPU" if e["latency_ms"] >= 1000 else "")
            elif e["id"] == fastest:
                summary = "Paling cepat dan ringan"
            note = ""
            if not e["path"]:
                note = f"File model belum ada di models/{e['id']}/"
            elif not ok:
                note = f"Butuh library {', '.join(missing_libs(e['backend']))}: jalankan setup.bat"
            out.append({
                "id": e["id"], "name": e["name"], "summary": summary,
                "skin_acc": f"{e['skin_acc']:.1f}".replace(".", ","),
                "speed": fmt_ms(e["latency_ms"]),
                "available": ok, "note": note,
            })
        return out

    def get(self, model_id):
        e = self._entry(model_id)
        if not e["path"]:
            raise ModelUnavailable(f"{e['name']} belum terpasang. Taruh file modelnya di models/{e['id']}/.")
        missing = missing_libs(e["backend"])
        if missing:
            raise ModelUnavailable(
                f"{e['name']} butuh library {', '.join(missing)} yang belum terpasang di Python yang "
                f"menjalankan server ({sys.executable}). Jalankan setup.bat, lalu jalankan ulang server.")
        with self._lock:
            if model_id not in self._loaded:
                t0 = time.time()
                try:
                    if e["backend"] == "keras":
                        m = KerasModel(e["path"], e["cfg"], e["ood_path"])
                    elif e["backend"] == "yolo":
                        m = YoloModel(e["path"], e["cfg"])
                    else:
                        m = TimmModel(e["path"], e["cfg"])
                except Exception as exc:  # missing library, broken file, ...
                    log.exception("Failed to load %s", model_id)
                    # Keep this model retryable so the next analysis can try loading it again.
                    self._errors[model_id] = f"{type(exc).__name__}: {exc}"
                    raise ModelUnavailable(f"{e['name']} gagal dimuat: {self._errors[model_id]}")
                self._errors.pop(model_id, None)
                self._loaded[model_id] = m
                log.info("Loaded %s from %s in %.1fs", model_id, e["path"], time.time() - t0)
        return self._loaded[model_id]

    def preload(self, model_id):
        threading.Thread(target=lambda: self._safe_get(model_id), daemon=True).start()

    def _safe_get(self, model_id):
        try:
            self.get(model_id)
        except ModelUnavailable as exc:
            log.warning("%s", exc)

    # -- analysis ------------------------------------------------------------
    def analyze(self, img: Image.Image, model_id: str) -> AnalysisResult:
        e = self._entry(model_id)
        c = {**DEFAULT_THRESHOLDS, **{k: v for k, v in e["cfg"].items() if k in DEFAULT_THRESHOLDS}}
        meta = {"model_id": e["id"], "model_name": e["name"]}
        checks = {}

        # 1. Image check
        if min(img.size) < c["min_image_side"]:
            return AnalysisResult("rejected", "Foto terlalu kecil. Pakai foto yang lebih tajam dan beresolusi lebih tinggi.",
                                  checks=checks, **meta)
        gray = grayscale_score(img)
        checks["color_spread"] = round(gray, 2)
        if gray < c["grayscale_max_channel_diff"]:
            return AnalysisResult("rejected", "Foto ini hitam-putih. Dermi butuh foto berwarna untuk membaca "
                                  "warna dan tekstur kulit.", checks=checks, **meta)

        # 2. Color check
        ratio = skin_pixel_ratio(img)
        checks["skin_ratio"] = round(ratio, 3)
        if ratio < c["skin_ratio_threshold"]:
            return AnalysisResult("rejected", "Dermi tidak menemukan cukup area kulit di foto ini.",
                                  checks=checks, **meta)

        # 3. Model
        model = self.get(model_id)
        t0 = time.perf_counter()
        batch = [img, ImageOps.mirror(img)] if c.get("tta_flip", True) else [img]
        probs, feats = model.predict(batch)
        elapsed = (time.perf_counter() - t0) * 1000
        probs = _softmax_if_needed(np.mean([_softmax_if_needed(p) for p in probs], axis=0))
        names = model.class_names
        order = np.argsort(probs)[::-1]
        top_k = [(names[i], float(probs[i])) for i in order[:4]]
        meta["elapsed_ms"] = elapsed

        # 4. Feature check
        if model.ood is not None and feats is not None:
            dist = model.mahalanobis(feats.mean(axis=0))
            checks["mahalanobis"] = round(dist, 1)
            checks["mahalanobis_threshold"] = round(model.ood["threshold"], 1)
            if dist > model.ood["threshold"]:
                return AnalysisResult("rejected", "Foto ini terlalu berbeda dari foto kulit yang "
                                      "dipelajari model.", checks=checks, **meta)

        # 5. Not-skin class
        if top_k[0][0] == NONSKIN:
            return AnalysisResult("rejected", "Foto ini tidak dikenali sebagai foto kulit.",
                                  checks=checks, **meta)
        top_k = [t for t in top_k if t[0] != NONSKIN][:3]

        # 6. Confidence
        best, conf = top_k[0]
        margin = conf - (top_k[1][1] if len(top_k) > 1 else 0.0)
        checks["margin"] = round(margin, 3)
        if conf < c["conf_threshold"] or margin < c["margin_threshold"]:
            return AnalysisResult("uncertain", "Model belum cukup yakin untuk menyebut satu kondisi. "
                                  "Foto yang lebih dekat, tajam, dan cahayanya merata biasanya membantu.",
                                  label=best, confidence=conf, top_k=top_k, checks=checks, **meta)

        return AnalysisResult("ok", label=best, confidence=conf, top_k=top_k, checks=checks, **meta)
