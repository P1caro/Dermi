# Dermi

Dermi is a web app that checks facial skin from a photo. A deep learning model picks the most likely of 7 conditions, then the app explains it and suggests a care routine.

Built for a Deep Learning course. **It is not a medical diagnosis.** See a dermatologist if symptoms persist.

## Features

- Upload or drag and drop a photo (JPG, PNG, WEBP or BMP, up to 10 MB)
- Choose between 4 models
- Confidence score and other possibilities
- Morning and night care routine, ingredients to look for and to avoid
- Rejects photos that are not skin, and says so when it is not confident
- Photos are processed in memory and are not saved

## Conditions

Acne, dry or dehydrated skin, dull skin or dark spots, sensitive or irritated skin, large pores, oily skin, and signs of aging.

## Models

| Model | Test accuracy | Macro F1 | Skin-only accuracy | CPU latency* |
| --- | --- | --- | --- | --- |
| YOLO26-cls | 90.8% | 0.904 | 88.9% | 72 ms |
| ConvNeXt-Tiny | 89.0% | 0.885 | 86.8% | 1.6 s |
| DenseNet121 | 88.3% | 0.876 | 85.9% | 613 ms |
| MobileNetV4 | 86.8% | 0.862 | 84.1% | 42 ms |

Accuracy is measured with test-time augmentation. The models were trained on 8 classes: the 7 conditions plus a "not skin" class. *Latency was measured with the original models during training and depends on your hardware.

## Tech stack

- **Frontend:** React, React Router, Vite
- **Backend:** Flask
- **Models:** ONNX Runtime (trained with PyTorch, timm, Ultralytics and TensorFlow/Keras)

## Project structure

```
frontend/   React + Vite web app
backend/    Flask API (app.py, inference.py)
  models/   one folder per model
```

## Run locally

You need Node.js 20.19 or newer and Python 3.11 or 3.12.

The models are included as ONNX files in `backend/models/`, so no extra download is needed.

### 1. Start the backend

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The API runs at `http://127.0.0.1:7860`.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env` with:

```
VITE_API_URL=http://127.0.0.1:7860
```

Then run:

```bash
npm run dev
```

Open `http://localhost:5173`.

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/models` | List of models and their availability |
| POST | `/api/analyze` | Form data with `file` (photo) and `model` (model id). Returns JSON |

## Deployment (Vercel)

Import this repository twice, as two projects.

1. **Backend:** set **Root Directory** to `backend`. Vercel detects Flask automatically.
2. **Frontend:** set **Root Directory** to `frontend`, and add the environment variable `VITE_API_URL` with the backend address. Redeploy after changing it.
