"""Dermi — web app Flask."""

import logging
import os
import re
import sys
import uuid

from flask import Flask, render_template, request, url_for
from PIL import UnidentifiedImageError

from inference import ModelRegistry, ModelUnavailable, fmt_ms, load_image, missing_libs

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "static", "uploads")
MODELS_DIR = os.path.join(BASE_DIR, "models")
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
UPLOAD_NAME = re.compile(r"[0-9a-f]{32}\.jpg")

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = Flask(__name__)
app.config["UPLOAD_FOLDER"] = UPLOAD_DIR
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

registry = ModelRegistry(MODELS_DIR)
app.logger.info("Python: %s", sys.executable)
app.logger.info("Model ditemukan: %s", registry.available_ids() or "tidak ada (cek folder models/ dan library)")
_missing = sorted({lib for e in registry.entries if e["path"] for lib in missing_libs(e["backend"])})
if _missing:
    app.logger.warning("Library belum terpasang: %s. Jalankan setup.bat, lalu jalankan ulang server.", ", ".join(_missing))
# Muat model default di background supaya analisis pertama lebih cepat.
if registry.available_ids():
    registry.preload(registry.default_id())


def pretty(label):
    return label.replace("_", " ") if label else label


def page(**kw):
    """Render halaman cek kulit, selalu dengan daftar model."""
    kw.setdefault("selected_model", registry.default_id())
    models = registry.describe()
    return render_template("upload.html", models=models,
                           setup_problem=any(m["note"].startswith("Butuh library") for m in models), **kw)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/upload", methods=["GET", "POST"])
def upload():
    if request.method == "GET":
        return page()

    model_id = request.form.get("model") or registry.default_id()
    file = request.files.get("file")
    previous = request.form.get("image_name", "")

    if file and file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in ALLOWED_EXT:
            return page(error="File harus berupa gambar JPG, PNG, WEBP, atau BMP.", selected_model=model_id)
        try:
            img = load_image(file.stream)
        except (UnidentifiedImageError, OSError):
            return page(error="File ini tidak bisa dibuka sebagai gambar. Coba foto lain.",
                        selected_model=model_id)
        # Nama unik: aman dari path traversal dan tidak menimpa upload lain
        filename = f"{uuid.uuid4().hex}.jpg"
        img.save(os.path.join(app.config["UPLOAD_FOLDER"], filename), quality=90)

    elif UPLOAD_NAME.fullmatch(previous) and os.path.exists(os.path.join(UPLOAD_DIR, previous)):
        # Foto yang sama lagi, misalnya untuk membandingkan model lain
        filename = previous
        img = load_image(os.path.join(UPLOAD_DIR, filename))

    else:
        return page(error="Pilih foto terlebih dahulu.", selected_model=model_id)

    image_url = url_for("static", filename="uploads/" + filename)

    try:
        result = registry.analyze(img, model_id)
    except ModelUnavailable as exc:
        return page(error=str(exc), image_url=image_url, selected_model=model_id)

    app.logger.info("analysis [%s]: %s %s %s", model_id, result.status, result.label, result.checks)
    return page(
        status=result.status,
        reason=result.reason,
        prediction=pretty(result.label),
        confidence=f"{result.confidence * 100:.1f}",
        top_k=[(pretty(n), f"{p * 100:.1f}") for n, p in result.top_k],
        image_url=image_url,
        selected_model=model_id,
        used_model=result.model_name,
        elapsed=fmt_ms(result.elapsed_ms) if result.elapsed_ms else "",
    )


@app.errorhandler(413)
def too_large(_):
    return page(error="Ukuran file lebih dari 10 MB. Pilih foto yang lebih kecil."), 413


if __name__ == "__main__":
    app.run(debug=False, host="127.0.0.1", port=5000)
