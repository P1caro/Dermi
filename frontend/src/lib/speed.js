// Server lama mengirim "1,6 detik", yang baru "1.6 s". Keduanya ditampilkan sebagai "1.6 s".
export const cleanTime = (t) => String(t ?? "").replace(",", ".").replace("detik", "s");

export function speedWord(t) {
  const [value, unit] = cleanTime(t).split(" ");
  const ms = parseFloat(value) * (unit === "s" ? 1000 : 1);
  if (Number.isNaN(ms)) return "";
  return ms < 300 ? "Fast" : ms < 1000 ? "Medium" : "Slow";
}
