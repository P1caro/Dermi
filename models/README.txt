Model weights are not included in the GitHub source repository. Extract
dermi_models.zip from the training notebook into this folder to run predictions.

Taruh file model di sini, satu folder per model:

models/
  yolo26_cls/      best.pt         + model_config.json
  convnext_tiny/   model.keras     + model_config.json + ood_stats.npz
  densenet121/     model.keras     + model_config.json + ood_stats.npz
  mobilenetv4/     mobilenetv4.pt  + model_config.json

dermi_models.zip dari notebook train_dermi_4_models.ipynb sudah berisi susunan ini:
extract isinya langsung ke folder ini.

Akurasi dan kecepatan di menu pilih model dibaca dari "metrics" di model_config.json.
Model yang file-nya belum ada tampil abu-abu di menu.
