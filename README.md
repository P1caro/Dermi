# Dermi

- `frontend/` : React + Vite, deploy ke Vercel
- `backend/`  : Flask API + 4 model, deploy ke Hugging Face Spaces

## 1. Coba di laptop (frontend)
Butuh Node.js 20.19 atau lebih baru.

    cd frontend
    npm install
    npm run dev

Buka http://localhost:5173

Untuk mencoba dengan backend lokal: salin `.env.example` jadi `.env`, isi
`VITE_API_URL=http://127.0.0.1:7860`, lalu jalankan ulang `npm run dev`.

## 2. Backend ke Hugging Face (supaya analisis foto jalan)
1. Salin file model ke `backend/models/<nama_model>/` (dari `dermi_models.zip`,
   termasuk `ood_stats.npz` kalau ada).
2. huggingface.co > New Space > nama `Dermi-API`, SDK **Docker** (Blank), CPU basic, Public.
3. Files > Upload files > upload **isi** folder `backend/`.
4. Tunggu status Running, lalu cek `https://p1caro-dermi-api.hf.space/api/models`.

Jalan lokal: `cd backend`, buat venv, `pip install -r requirements.txt`, `python app.py`.

## 3. Frontend ke Vercel
1. Push repo ini ke GitHub.
2. vercel.com > Add New > Project > pilih repo.
3. **Root Directory**: `frontend`. Framework terdeteksi otomatis: **Vite**.
4. Environment Variables: `VITE_API_URL` = alamat Space kamu.
5. Deploy.

Setelah dapat alamat Vercel, isi `ALLOWED_ORIGINS` di Settings Space dengan alamat itu.
