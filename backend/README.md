---
title: Dermi API
emoji: 🔬
colorFrom: green
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
short_description: API 4 model klasifikasi kondisi kulit untuk web Dermi
---

# Dermi API

Backend untuk web Dermi. Menjalankan 4 model (YOLO26-cls, ConvNeXt-Tiny, DenseNet121, MobileNetV4).

- `GET /api/models` – daftar model, akurasi, dan kecepatan
- `POST /api/analyze` – form-data `file` (foto) dan `model` (id model), hasilnya JSON

Foto hanya diproses di memori dan tidak disimpan.
