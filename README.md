# Dermi

Web app Flask untuk mengenali 7 kondisi kulit dari satu foto, dengan 4 model yang bisa dipilih
(YOLO26-cls, ConvNeXt-Tiny, DenseNet121, MobileNetV4).

## Isi proyek

| File | Fungsi |
|---|---|
| `app.py` | Route Flask (`/` dan `/upload`) |
| `inference.py` | Memuat 4 model (Keras, Ultralytics, timm), cek foto, dan prediksi |
| `run.bat` | Double-click untuk menjalankan web dan membuka browser |
| `templates/` | Halaman beranda dan cek kulit; teks kondisi & rutinitas skincare ada di `_content_id.html` |
| `static/` | CSS dan JS (preview foto, menu pilih model, animasi kulit di beranda) |
| `models/` | File model (lihat `models/README.txt`) |

## Menjalankan (Windows)

Pertama kali saja:
```
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

Setiap kali mau menjalankan: double-click `run.bat`, atau
```
.\venv\Scripts\Activate.ps1
python app.py
```
lalu buka http://127.0.0.1:5000.

Model default = model terpasang yang paling akurat. Bisa diganti, misalnya `set DERMI_DEFAULT_MODEL=mobilenetv4`.

## Pengecekan foto

1. Foto terlalu kecil atau hitam-putih → ditolak
2. Piksel berwarna kulit terlalu sedikit → ditolak
3. Prediksi model + TTA flip horizontal
4. Jarak Mahalanobis (model Keras yang punya `ood_stats.npz`) → ditolak kalau terlalu jauh
5. Kelas `Bukan_Kulit` menang → ditolak
6. Confidence di bawah threshold model, atau selisih top-2 tipis → "belum pasti"
