// TikTok profile picture -> small raw RGB pixels (base64) that Roblox can rebuild
// with EditableImage. Roblox cannot load http(s) images, so the worker does the
// download + resize and sends pixels inside the viewer entry.
//
// Output shape (added to each queued viewer as `avatar`):
//   { size: 64, format: "rgb", data: "<base64 of size*size*3 bytes>" }

export const AVATAR_SIZE = 64;
const MAX_BYTES = 2_000_000;
const DEFAULT_TIMEOUT_MS = 4000;

// https only, and never a local / private address (the URL comes from TikTok data).
export function isSafeAvatarUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || ""));
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (host.includes(":")) return false; // IPv6 literal
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
  }
  return true;
}

// sharp is loaded lazily so the worker still starts (without photos) if it is missing.
async function sharpResize(buffer, size) {
  const { default: sharp } = await import("sharp");
  return sharp(buffer, { failOn: "none" })
    .resize(size, size, { fit: "cover", position: "centre" })
    .flatten({ background: { r: 20, g: 20, b: 28 } })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer();
}

export async function fetchAvatarPixels(url, options = {}) {
  const {
    size = Math.min(128, Math.max(16, Number(process.env.AVATAR_SIZE) || AVATAR_SIZE)),
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = fetch,
    resize = sharpResize,
  } = options;

  if (!isSafeAvatarUrl(url)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      redirect: "error",
      headers: { "user-agent": "Mozilla/5.0 (compatible; rxdz-live)" },
    });
    if (!response.ok) return null;

    const declared = Number(response.headers?.get?.("content-length") || 0);
    if (declared > MAX_BYTES) return null;

    const input = Buffer.from(await response.arrayBuffer());
    if (input.length === 0 || input.length > MAX_BYTES) return null;

    const rgb = await resize(input, size);
    if (!rgb || rgb.length !== size * size * 3) return null;

    return { size, format: "rgb", data: Buffer.from(rgb).toString("base64") };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Small in-memory cache so the same viewer typing again does not re-download.
export function createAvatarService(options = {}) {
  const {
    enabled = process.env.AVATAR_ENABLED !== "0",
    ttlMs = 10 * 60 * 1000,
    maxEntries = 200,
    ...fetchOptions
  } = options;
  const cache = new Map();
  let warnedMissingSharp = false;

  return {
    async get(url, key) {
      if (!enabled || !url) return null;
      const cacheKey = String(key || url).toLowerCase();
      const hit = cache.get(cacheKey);
      if (hit && hit.expires > Date.now()) return hit.value;

      const value = await fetchAvatarPixels(url, fetchOptions);
      if (!value && !warnedMissingSharp) {
        warnedMissingSharp = true;
        console.warn("RXDZ avatar: could not build a TikTok picture (is `sharp` installed?)");
      }
      if (value) {
        cache.set(cacheKey, { value, expires: Date.now() + ttlMs });
        if (cache.size > maxEntries) cache.delete(cache.keys().next().value);
      }
      return value;
    },
  };
}
