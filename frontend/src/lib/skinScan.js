// Dermi — animasi beranda: lensa pembesar bergerak di atas tekstur kulit buatan,
// berhenti di tiap kondisi kulit, lalu menyebut yang ditemukannya.
export default function initSkinScan(wrap) {
  const canvas = wrap.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const readout = wrap.querySelector("[data-readout]");
  const rLabel = readout.querySelector("[data-readout-label]");
  const rName = readout.querySelector("[data-readout-name]");
  const rScore = readout.querySelector("[data-readout-score]");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Zones on the texture (0..1). The lens visits them in this order.
  const ZONES = [
    { x: 0.30, y: 0.33, name: "Acne", score: 86 },
    { x: 0.70, y: 0.31, name: "Large pores", score: 84 },
    { x: 0.52, y: 0.53, name: "Signs of aging", score: 88 },
    { x: 0.71, y: 0.71, name: "Oily skin", score: 81 },
    { x: 0.30, y: 0.70, name: "Dry skin", score: 79 },
  ];

  /* ---------- Texture, generated once ---------- */
  const S = 1100;
  const tex = document.createElement("canvas");
  tex.width = tex.height = S;
  const t = tex.getContext("2d");
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const range = (a, b) => a + rnd() * (b - a);
  // Random point around a zone: dense in the middle, thinning out toward the edge
  const near = (z, spread) => {
    const a = rnd() * Math.PI * 2, r = spread * Math.pow(rnd(), 0.75) * 1.15;
    return [(z.x + Math.cos(a) * r) * S, (z.y + Math.sin(a) * r) * S];
  };

  function blob(x, y, r, color, alpha) {
    const g = t.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace("A", alpha));
    g.addColorStop(1, color.replace("A", 0));
    t.fillStyle = g;
    t.beginPath(); t.arc(x, y, r, 0, Math.PI * 2); t.fill();
  }

  function buildTexture() {
    t.fillStyle = "#c78e6c";
    t.fillRect(0, 0, S, S);

    // Uneven tone
    for (let i = 0; i < 70; i++) {
      const tone = [["rgba(222,168,136,A)", .35], ["rgba(176,118,88,A)", .25], ["rgba(200,120,105,A)", .16]][i % 3];
      blob(range(0, S), range(0, S), range(90, 280), tone[0], tone[1]);
    }

    // Skin micro-relief: fine criss-cross furrows
    t.lineCap = "round";
    const dirs = [0.5, 2.6, 1.55];
    for (let i = 0; i < 1500; i++) {
      const a = dirs[i % 3] + range(-0.25, 0.25);
      const x = range(0, S), y = range(0, S), len = range(14, 46);
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      t.strokeStyle = "rgba(95,50,34,0.13)"; t.lineWidth = 1.3;
      t.beginPath(); t.moveTo(x, y); t.quadraticCurveTo((x + x2) / 2 + range(-4, 4), (y + y2) / 2 + range(-4, 4), x2, y2); t.stroke();
      t.strokeStyle = "rgba(255,226,205,0.10)"; t.lineWidth = 1;
      t.beginPath(); t.moveTo(x + 1.2, y + 1.2); t.lineTo(x2 + 1.2, y2 + 1.2); t.stroke();
    }

    // Pores everywhere
    const pore = (x, y, r, dark) => {
      blob(x, y, r * 2.2, "rgba(120,66,46,A)", 0.18);
      blob(x, y, r, "rgba(70,34,24,A)", dark);
    };
    for (let i = 0; i < 2600; i++) pore(range(0, S), range(0, S), range(0.9, 1.9), 0.45);

    // Enlarged pores zone
    const zp = ZONES[1];
    for (let i = 0; i < 320; i++) { const [x, y] = near(zp, 0.13); pore(x, y, range(2.4, 4.6), 0.6); }

    // Acne zone: inflamed bumps, whiteheads, a few blackheads
    const za = ZONES[0];
    for (let i = 0; i < 9; i++) {
      const [x, y] = near(za, 0.1), r = range(14, 30);
      blob(x, y, r * 1.6, "rgba(196,86,80,A)", 0.35);
      blob(x, y, r, "rgba(186,62,62,A)", 0.55);
      if (i % 2 === 0) { blob(x - 1, y - 1, r * 0.25, "rgba(250,230,196,A)", 0.95); }
      blob(x - r * 0.3, y - r * 0.35, r * 0.35, "rgba(255,236,226,A)", 0.35);
    }
    for (let i = 0; i < 12; i++) { const [x, y] = near(za, 0.12); blob(x, y, range(2, 3.2), "rgba(40,22,18,A)", 0.85); }

    // Fine lines and wrinkles
    const zg = ZONES[2];
    for (let i = 0; i < 7; i++) {
      const y = (zg.y - 0.07 + i * 0.024) * S, x0 = (zg.x - 0.16) * S, x1 = (zg.x + 0.16) * S;
      const bend = range(-22, 22);
      t.lineWidth = range(1.6, 2.8);
      t.strokeStyle = "rgba(92,48,32,0.42)";
      t.beginPath(); t.moveTo(x0, y + range(-6, 6)); t.bezierCurveTo(x0 + 110, y + bend, x1 - 110, y - bend, x1, y + range(-6, 6)); t.stroke();
      t.lineWidth = 1.2; t.strokeStyle = "rgba(255,225,200,0.22)";
      t.beginPath(); t.moveTo(x0, y + 2.5); t.bezierCurveTo(x0 + 110, y + bend + 2.5, x1 - 110, y - bend + 2.5, x1, y + 2.5); t.stroke();
    }

    // Oily zone: soft shine and glints
    const zo = ZONES[3];
    for (let i = 0; i < 40; i++) { const [x, y] = near(zo, 0.13); blob(x, y, range(14, 42), "rgba(255,240,226,A)", 0.13); }
    for (let i = 0; i < 160; i++) { const [x, y] = near(zo, 0.13); blob(x, y, range(1.2, 3), "rgba(255,255,255,A)", 0.7); }

    // Dry zone: flakes and fine cracks
    const zd = ZONES[4];
    for (let i = 0; i < 110; i++) {
      const [x, y] = near(zd, 0.12), r = range(4, 11), n = 5 + (i % 3);
      t.beginPath();
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2, rr = r * range(0.55, 1.2);
        k ? t.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : t.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      t.closePath();
      t.fillStyle = "rgba(246,226,210,0.55)"; t.fill();
      t.strokeStyle = "rgba(120,72,50,0.35)"; t.lineWidth = 0.8; t.stroke();
    }
    for (let i = 0; i < 70; i++) {
      const [x, y] = near(zd, 0.13), a = range(0, Math.PI);
      t.strokeStyle = "rgba(110,60,40,0.32)"; t.lineWidth = 1.1;
      t.beginPath(); t.moveTo(x, y); t.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); t.stroke();
    }

    // Grain
    const img = t.getImageData(0, 0, S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rnd() - 0.5) * 16;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    t.putImageData(img, 0, 0);
  }

  /* ---------- Drawing ---------- */
  let W = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(W * dpr);
  }

  function draw(lx, ly, lock, time) {
    const c = ctx, w = W;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(tex, 0, 0, w, w);

    // soft vignette like a lit specimen
    const v = c.createRadialGradient(w / 2, w / 2, w * 0.25, w / 2, w / 2, w * 0.72);
    v.addColorStop(0, "rgba(17,17,17,0)"); v.addColorStop(1, "rgba(17,17,17,0.38)");
    c.fillStyle = v; c.fillRect(0, 0, w, w);

    const R = w * 0.21, x = lx * w, y = ly * w, mag = 2.4;
    const src = (2 * R / w) * S / mag;

    // shadow under the lens
    c.save();
    c.shadowColor = "rgba(17,17,17,0.45)"; c.shadowBlur = 26; c.shadowOffsetY = 10;
    c.fillStyle = "#111111"; c.beginPath(); c.arc(x, y, R + 5, 0, Math.PI * 2); c.fill();
    c.restore();

    // magnified view
    c.save();
    c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.clip();
    c.drawImage(tex, lx * S - src / 2, ly * S - src / 2, src, src, x - R, y - R, 2 * R, 2 * R);
    const glass = c.createRadialGradient(x - R * 0.45, y - R * 0.5, 0, x - R * 0.45, y - R * 0.5, R * 1.1);
    glass.addColorStop(0, "rgba(255,255,255,0.22)"); glass.addColorStop(0.5, "rgba(255,255,255,0.04)"); glass.addColorStop(1, "rgba(17,17,17,0.18)");
    c.fillStyle = glass; c.fillRect(x - R, y - R, 2 * R, 2 * R);

    // crosshair ticks
    c.strokeStyle = "rgba(251,252,251,0.75)"; c.lineWidth = 1.2;
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
      c.beginPath(); c.moveTo(x + dx * R * 0.78, y + dy * R * 0.78); c.lineTo(x + dx * R * 0.92, y + dy * R * 0.92); c.stroke();
    });

    // lock-on reticle
    if (lock > 0) {
      const p = (time / 900) % 1;
      c.globalAlpha = lock;
      c.strokeStyle = "rgba(255,255,255,0.95)"; c.lineWidth = 2;
      c.setLineDash([6, 6]); c.lineDashOffset = -time / 60;
      c.beginPath(); c.arc(x, y, R * 0.42, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = lock * (1 - p);
      c.beginPath(); c.arc(x, y, R * (0.42 + p * 0.4), 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    }
    c.restore();

    // lens rim
    c.lineWidth = 6; c.strokeStyle = "#fafafa";
    c.beginPath(); c.arc(x, y, R + 3, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = "#111111";
    c.beginPath(); c.arc(x, y, R + 6.5, 0, Math.PI * 2); c.stroke();

    // readout follows the lens
    const side = lx < 0.5 ? 1 : -1;
    const rw = readout.offsetWidth, rh = readout.offsetHeight;
    let rx = side > 0 ? x + R + 18 : x - R - 18 - rw;
    rx = Math.max(0, Math.min(w - rw, rx));          // never spill outside the figure
    const ry = Math.max(0, Math.min(w - rh, y - rh / 2));
    readout.style.transform = `translate(${rx}px, ${ry}px)`;
  }

  function setReadout(zone, locked) {
    readout.classList.toggle("is-locked", locked);
    rLabel.textContent = locked ? "Found" : "Scanning";
    rName.textContent = zone.name;
    rScore.textContent = locked ? zone.score + "%" : "…";
  }

  /* ---------- Motion ---------- */
  const MOVE = 1500, DWELL = 2300;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  let start = performance.now(), running = false, raf = 0, lastState = "";

  function frame(now) {
    const cycle = MOVE + DWELL, el = now - start;
    const i = Math.floor(el / cycle) % ZONES.length, local = el % cycle;
    const from = ZONES[(i + ZONES.length - 1) % ZONES.length], to = ZONES[i];
    let lx, ly, lock;
    if (local < MOVE) {
      const k = ease(local / MOVE);
      lx = from.x + (to.x - from.x) * k; ly = from.y + (to.y - from.y) * k; lock = 0;
    } else {
      const k = (local - MOVE) / DWELL;
      lx = to.x + Math.sin(k * Math.PI * 2) * 0.004; ly = to.y; lock = Math.min(1, (local - MOVE) / 250);
    }
    const state = i + (lock > 0 ? "L" : "M");
    if (state !== lastState) { setReadout(to, lock > 0); lastState = state; }
    draw(lx, ly, lock, now);
    if (running) raf = requestAnimationFrame(frame);
  }

  function play() { if (!running && !reduceMotion) { running = true; raf = requestAnimationFrame(frame); } }
  function pause() { running = false; cancelAnimationFrame(raf); }

  let io = null;
  const onVisibility = () => (document.hidden ? pause() : play());

  buildTexture();
  resize();
  if (reduceMotion) {
    setReadout(ZONES[0], true);
    draw(ZONES[0].x, ZONES[0].y, 1, 0);
  } else {
    frame(start);
    io = new IntersectionObserver(([e]) => (e.isIntersecting ? play() : pause()));
    io.observe(wrap);
    document.addEventListener("visibilitychange", onVisibility);
  }
  const ro = new ResizeObserver(() => {
    resize();
    if (!running) draw(ZONES[0].x, ZONES[0].y, reduceMotion ? 1 : 0, 0);
  });
  ro.observe(canvas);

  // Dipanggil React saat pindah halaman
  return () => {
    pause();
    io?.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
