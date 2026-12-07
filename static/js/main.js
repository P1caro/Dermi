// Dermi — preview foto, drag & drop, menu pilih model, dan status "sedang menganalisis".
(function () {
  const form = document.querySelector("[data-upload-form]");
  if (!form) return;

  const input = form.querySelector("[data-file-input]");
  const zone = form.querySelector("[data-dropzone]");
  const preview = form.querySelector("[data-preview]");
  const nameEl = form.querySelector("[data-file-name]");
  const imageName = form.querySelector("[data-image-name]");
  const submit = form.querySelector("[data-submit]");
  const submitLabel = form.querySelector("[data-submit-label]");

  const MAX_MB = 10;
  const OK_TYPES = ["image/jpeg", "image/png", "image/webp", "image/bmp"];

  /* ---------- Photo ---------- */
  function showFile(file) {
    if (!file) return;
    if (!OK_TYPES.includes(file.type)) {
      nameEl.textContent = "File harus berupa gambar JPG, PNG, WEBP, atau BMP.";
      input.value = "";
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      nameEl.textContent = "Ukuran file lebih dari " + MAX_MB + " MB. Pilih foto yang lebih kecil.";
      input.value = "";
      return;
    }
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
    zone.classList.add("has-image");
    imageName.value = "";               // foto baru menggantikan foto sebelumnya
    nameEl.textContent = file.name;
    submitLabel.textContent = "Analisis foto";
  }

  input.addEventListener("change", () => showFile(input.files[0]));

  ["dragenter", "dragover"].forEach((ev) =>
    zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("is-dragover"); })
  );
  ["dragleave", "drop"].forEach((ev) =>
    zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("is-dragover"); })
  );
  zone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    showFile(file);
  });

  form.addEventListener("submit", (e) => {
    if (!input.files.length && !imageName.value) {
      e.preventDefault();
      nameEl.textContent = "Pilih foto terlebih dahulu.";
      return;
    }
    zone.classList.add("is-scanning");
    submit.disabled = true;
    submitLabel.textContent = "Menganalisis…";
  });

  // Kembalikan tombol ke keadaan normal kalau pengguna kembali lewat tombol Back.
  window.addEventListener("pageshow", () => {
    zone.classList.remove("is-scanning");
    submit.disabled = false;
  });

  // Di HP hasilnya ada di bawah foto, jadi langsung gulir ke hasil setelah analisis.
  const result = document.querySelector(".result:not(.result-empty)");
  if (result && window.innerWidth < 900) result.scrollIntoView({ block: "start" });

  /* ---------- Model picker ---------- */
  const picker = form.querySelector("[data-model-picker]");
  if (!picker) return;
  const button = picker.querySelector("[data-picker-button]");
  const menu = picker.querySelector("[data-picker-menu]");
  const list = picker.querySelector("[data-picker-list]");
  const hidden = picker.querySelector("[data-model-input]");
  const curName = picker.querySelector("[data-current-name]");
  const curSummary = picker.querySelector("[data-current-summary]");
  const options = Array.from(list.querySelectorAll("[role=option]"));
  const enabled = () => options.filter((o) => o.getAttribute("aria-disabled") !== "true");
  let active = options.find((o) => o.getAttribute("aria-selected") === "true") || options[0];

  function store(key, value) { try { localStorage.setItem(key, value); } catch (_) { /* ignore */ } }
  function read(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }

  function choose(opt, remember) {
    if (!opt || opt.getAttribute("aria-disabled") === "true") return;
    options.forEach((o) => o.setAttribute("aria-selected", o === opt ? "true" : "false"));
    hidden.value = opt.dataset.value;
    curName.textContent = opt.dataset.name;
    curSummary.textContent = opt.dataset.summary;
    active = opt;
    list.setAttribute("aria-activedescendant", opt.id);
    if (remember) store("dermi-model", opt.dataset.value);
    if (imageName.value && !input.files.length) {
      submitLabel.textContent = "Analisis ulang dengan " + opt.dataset.name;
    }
  }

  function setActive(opt) {
    options.forEach((o) => o.classList.toggle("is-active", o === opt));
    active = opt;
    list.setAttribute("aria-activedescendant", opt.id);
    opt.scrollIntoView({ block: "nearest" });
  }

  function open() {
    menu.hidden = false;
    button.setAttribute("aria-expanded", "true");
    setActive(options.find((o) => o.getAttribute("aria-selected") === "true") || enabled()[0]);
    list.focus();
  }
  function close(focusButton) {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
    options.forEach((o) => o.classList.remove("is-active"));
    if (focusButton) button.focus();
  }

  button.addEventListener("click", () => (menu.hidden ? open() : close(true)));
  options.forEach((o) => o.addEventListener("click", () => {
    if (o.getAttribute("aria-disabled") === "true") return;
    choose(o, true);
    close(true);
  }));
  list.addEventListener("keydown", (e) => {
    const en = enabled();
    const i = en.indexOf(active);
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(en[Math.min(en.length - 1, i + 1)] || en[0]); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(en[Math.max(0, i - 1)] || en[0]); }
    else if (e.key === "Home") { e.preventDefault(); setActive(en[0]); }
    else if (e.key === "End") { e.preventDefault(); setActive(en[en.length - 1]); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active, true); close(true); }
    else if (e.key === "Escape" || e.key === "Tab") { close(e.key === "Escape"); }
  });
  document.addEventListener("click", (e) => { if (!picker.contains(e.target) && !menu.hidden) close(false); });

  // Ingat model terakhir saat halaman dibuka baru (setelah analisis, pilihan server yang dipakai).
  if (!document.querySelector(".result:not(.result-empty)")) {
    const saved = options.find((o) => o.dataset.value === read("dermi-model"));
    if (saved) choose(saved, false);
  }
})();
