// Strict command allowlist shared by the admin API and Roblox bridge.
const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
const SOUND_KEY = /^[a-z0-9_]{2,40}$/;
const ANIMATION_ID = /^\d{1,24}$/;

export function validateRobloxCommand(body) {
  const type = String(body?.type || "");
  const p = body?.payload && typeof body.payload === "object" && !Array.isArray(body.payload) ? body.payload : {};
  if (type === "audio.play") {
    const key = String(p.key || "");
    if (!SOUND_KEY.test(key)) return { ok: false, error: "audio_key_invalid" };
    return { ok: true, value: { type, payload: { key, volume: clamp(p.volume, 0, 1, 1) } } };
  }
  if (type === "audio.groupVolume") {
    const group = String(p.group || "");
    if (!["sfx", "ui", "amb"].includes(group)) return { ok: false, error: "audio_group_invalid" };
    const volume = Number(p.volume);
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) return { ok: false, error: "audio_volume_invalid" };
    return { ok: true, value: { type, payload: { group, volume } } };
  }
  if (type === "dj.play") {
    const animationId = String(p.animationId || "");
    if (!ANIMATION_ID.test(animationId) || Number(animationId) <= 0) return { ok: false, error: "animation_id_invalid" };
    return { ok: true, value: { type, payload: { animationId } } };
  }
  if (type === "dj.stop") return { ok: true, value: { type, payload: {} } };
  if (type === "character.visibility") {
    const target = String(p.target || "");
    if (target !== "all" && !USERNAME.test(target)) return { ok: false, error: "character_target_invalid" };
    if (typeof p.visible !== "boolean") return { ok: false, error: "visibility_flag_required" };
    return { ok: true, value: { type, payload: { target, visible: p.visible } } };
  }
  if (type === "effect.trigger") {
    const effect = String(p.effect || "");
    if (!["scan", "spotlight", "confetti"].includes(effect)) return { ok: false, error: "effect_not_allowed" };
    return { ok: true, value: { type, payload: { effect } } };
  }
  if (type === "profile.apply") {
    const profile = String(p.profile || "");
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(profile)) return { ok: false, error: "profile_name_invalid" };
    return { ok: true, value: { type, payload: { profile } } };
  }
  return { ok: false, error: "command_type_not_allowed" };
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}
