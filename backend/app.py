"""
Dermi API — backend Flask yang menjalankan 4 model klasifikasi kulit.

Frontend (di Vercel) memanggil API ini lewat fetch():
  GET  /api/models    daftar model untuk menu pilih model
  POST /api/analyze   form-data: file=<foto>, model=<id model>  ->  hasil analisis (JSON)

Foto hanya diproses di memori dan tidak disimpan.
"""

import logging
import os
import sys

from flask import Flask, jsonify, request
from PIL import UnidentifiedImageError

from inference import ModelRegistry, ModelUnavailable, fmt_ms, load_image, missing_libs

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

# Domain frontend yang boleh memanggil API, dipisah koma.
# Contoh: ALLOWED_ORIGINS="https://dermi.vercel.app,http://127.0.0.1:5500"   ("*" = semua)
ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

registry = ModelRegistry(MODELS_DIR)
app.logger.info("Python: %s", sys.executable)
app.logger.info("Model ditemukan: %s", registry.available_ids() or "tidak ada (cek folder models/ dan library)")
_missing = sorted({lib for e in registry.entries if e["path"] for lib in missing_libs(e["backend"])})
if _missing:
    app.logger.warning("Library belum terpasang: %s", ", ".join(_missing))
if registry.available_ids():
    registry.preload(registry.default_id())   # analisis pertama jadi lebih cepat


# ---------------------------------------------------------------------------
# CORS: frontend dan backend ada di domain berbeda
# ---------------------------------------------------------------------------
@app.after_request
def add_cors(resp):
    origin = request.headers.get("Origin", "").rstrip("/")
    if "*" in ALLOWED_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = "*"
    elif origin in ALLOWED_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
    resp.headers["Access-Control-Max-Age"] = "86400"
    return resp


def error(message, code=400):
    return jsonify({"error": message}), code


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/")
def health():
    return jsonify({"name": "Dermi API", "ok": True, "models": registry.available_ids()})


@app.get("/api/models")
def models():
    return jsonify({"default": registry.default_id(), "models": registry.describe()})


@app.route("/api/analyze", methods=["POST", "OPTIONS"])
def analyze():
    if request.method == "OPTIONS":
        return "", 204

    model_id = request.form.get("model") or registry.default_id()
    file = request.files.get("file")
    if not file or not file.filename:
        return error("Choose a photo first.")
    if os.path.splitext(file.filename)[1].lower() not in ALLOWED_EXT:
        return error("Use a JPG, PNG, WEBP or BMP image.")
    try:
        img = load_image(file.stream)
    except (UnidentifiedImageError, OSError):
        return error("This file can't be opened as an image.")

    try:
        result = registry.analyze(img, model_id)
    except ModelUnavailable as exc:
        return error(str(exc), 503)

    app.logger.info("analisis [%s]: %s %s %s", model_id, result.status, result.label, result.checks)
    return jsonify({
        "status": result.status,                       # "ok" | "uncertain" | "rejected"
        "reason": result.reason,
        "label": result.label,
        "confidence": round(result.confidence * 100, 1),
        "top_k": [{"label": n, "confidence": round(p * 100, 1)} for n, p in result.top_k],
        "model_id": result.model_id,
        "model_name": result.model_name,
        "elapsed": fmt_ms(result.elapsed_ms) if result.elapsed_ms else "",
    })


@app.errorhandler(413)
def too_large(_):
    return error("File is over 10 MB.", 413)


if __name__ == "__main__":
    # Lokal: http://127.0.0.1:7860 . Di Hugging Face, server dijalankan gunicorn (lihat Dockerfile).
    app.run(debug=False, host=os.environ.get("HOST", "127.0.0.1"), port=int(os.environ.get("PORT", 7860)))
