# Dermi deployment

The GitHub Pages site is a static landing page. The existing Flask app remains
the photo-analysis service. The model-loading and inference code is unchanged.

## 1. Upload model weights to GitHub

The model weights are excluded from normal Git commits, and GitHub rejects
individual regular files over 100 MB. Git LFS stores those files without
changing their contents.

From the repository folder in PowerShell:

```powershell
git lfs install
git add .gitattributes
git add -f models/
git status --short
```

Check that the model weights are staged, then commit and push your branch:

```powershell
git commit -m "Add model weights with Git LFS"
git push
```

## 2. Deploy the Flask analyzer

Create a **Web Service** on Render and connect the `P1caro/Dermi` repository.
Use these settings:

- Runtime: Python
- Python version: 3.11
- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn app:app --bind 0.0.0.0:$PORT --workers 1 --threads 2 --timeout 120`

The model files must be present in the service checkout. If the analyzer says
that a model file is missing, verify that Git LFS objects were uploaded and
downloaded for the deploy.

The TensorFlow and PyTorch models need substantially more memory than a small
free web-service instance provides. Choose an instance with at least 4 GB RAM
for reliable inference, and check the host's current pricing before creating
a paid service. Uploaded photos are stored on the service's local filesystem;
they may be removed when the service restarts or redeploys.

## 3. Publish the GitHub Pages site

After pushing the changes, open the repository's **Settings → Pages** and
choose **Deploy from a branch**. Select your default branch and the `/(root)`
folder. GitHub will show the public Pages URL when the first deployment
finishes.

Copy the Render service URL ending in `/upload` into `pages-config.js`:

```js
window.DERMI_ANALYZER_URL = "https://your-service.onrender.com/upload";
```

Commit and push that change. The **Cek kulit** buttons on the GitHub Pages
landing page will then open the existing analyzer on Render.
