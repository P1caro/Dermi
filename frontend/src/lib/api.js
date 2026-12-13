export const API = String(import.meta.env.VITE_API_URL || "https://p1caro-dermi-api.hf.space").replace(/\/+$/, "");

export async function fetchJSON(path, options = {}, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API + path, { ...options, signal: ctrl.signal });
    const data = await res.json().catch(() => null); // bukan JSON, mis. halaman "Space sedang start"
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}
