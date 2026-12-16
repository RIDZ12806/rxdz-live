import express from "express";
import { Redis } from "@upstash/redis";
import { TikTokLiveConnection, WebcastEvent } from "tiktok-live-connector";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAvatarService } from "./avatar.mjs";
import { validateRobloxCommand } from "./roblox-commands.mjs";

export const QUEUE_KEY = "rxdz:queue";
export const DEMO_CONFIG_KEY = "rxdz:demo:config";
export const DJ_LIBRARY_KEY = "rxdz:dj:library";
export const DJ_CONTROL_KEY = "rxdz:dj:control";
export const TIKTOK_USERNAME_KEY = "rxdz:tiktok:username";
export const EVENTS_KEY = "rxdz:events:recent";
export const ROBLOX_COMMANDS_KEY = "rxdz:roblox:commands";
export const ROBLOX_COMMAND_RESULTS_KEY = "rxdz:roblox:command:results";
export const ROBLOX_CHARACTERS_KEY = "rxdz:roblox:characters";
// One atomic LPUSH per result (the old single JSON value lost results when ACKs overlapped).
export const ROBLOX_COMMAND_LOG_KEY = "rxdz:roblox:command:log";


export const DEFAULT_NAMES = [
  "Builderman", "Guest", "Bacon", "Noob",
  "Pro", "Admin", "John", "Jane",
  "Robloxian", "CoolKid", "Ninja", "Warrior",
  "Dragon", "Shadow", "Legend", "Hero",
  "Champion", "Master", "King", "Queen",
  "Explorer", "Gamer", "Pilot", "Knight",
];

const SESSION_COOKIE = "rxdz_admin_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const ROBLOX_USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;
const TIKTOK_HANDLE_REGEX = /^[A-Za-z0-9._]{2,32}$/;
const MEDIA_FILE_REGEX = /^[a-f0-9-]{36}\.(mp3|wav|ogg|m4a|aac|webm|audio)$/i;
const MAX_RECENT_EVENTS = 120;
const DUPLICATE_COOLDOWN_MS = 60 * 1000;
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILURES = 12;

export function parseJoinCommand(comment) {
  const trimmed = String(comment ?? "").trim();
  if (!trimmed) return null;
  const rxPrefixed = trimmed.match(/^\/rx\s+([A-Za-z0-9_]{3,20})$/i);
  if (rxPrefixed) return rxPrefixed[1];
  const bareMatch = trimmed.match(ROBLOX_USERNAME_REGEX);
  return bareMatch ? bareMatch[0] : null;
}

export function normalizeTikTokUsername(raw) {
  return String(raw ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?tiktok\.com\//i, "")
    .replace(/^@/, "")
    .split("/")[0]
    .split("?")[0]
    .trim();
}

export function safeEqual(a, b) {
  const first = Buffer.from(String(a ?? ""), "utf8");
  const second = Buffer.from(String(b ?? ""), "utf8");
  if (first.length !== second.length) return false;
  return crypto.timingSafeEqual(first, second);
}

export function normalizeAvatarUrl(raw) {
  const clean = String(raw ?? "").trim();
  if (
    !clean ||
    clean === "null" ||
    clean === "undefined" ||
    clean === "[object Object]"
  ) {
    return "";
  }
  if (clean.startsWith("//")) {
    return `https:${clean}`.slice(0, 500);
  }
  if (/^https:\/\//i.test(clean)) {
    return clean.slice(0, 500);
  }
  if (/^http:\/\//i.test(clean)) {
    const rest = clean.slice(7);
    const lowerHost = rest.toLowerCase();
    const isLocal =
      lowerHost.startsWith("127.") ||
      lowerHost.startsWith("localhost") ||
      lowerHost.startsWith("10.") ||
      lowerHost.startsWith("192.168.");
    return (isLocal ? clean : `https://${rest}`).slice(0, 500);
  }
  return "";
}

export function extractTikTokAvatarUrl(payload) {
  if (!payload || typeof payload !== "object") {
    return typeof payload === "string" ? normalizeAvatarUrl(payload) : "";
  }

  const directKeys = [
    "avatarUrl",
    "avatar_url",
    "profilePictureUrl",
    "profile_picture_url",
    "profilePicture",
    "profile_picture",
    "avatarThumb",
    "avatar_thumb",
    "avatarMedium",
    "avatar_medium",
    "avatarLarge",
    "avatar_large",
    "avatarLarger",
    "avatar_larger",
    "avatar",
    "headUrl",
    "head_url",
    "headImg",
    "head_img",
    "iconUrl",
    "icon_url",
  ];
  const nestedUserKeys = [
    "user",
    "sender",
    "author",
    "member",
    "actor",
    "fromUser",
    "from_user",
    "profile",
    "userInfo",
    "user_info",
  ];

  function extractFromValue(val, depth = 0) {
    if (!val || depth > 4) return "";
    if (typeof val === "string") return normalizeAvatarUrl(val);
    if (Array.isArray(val)) {
      for (const item of val) {
        const hit = extractFromValue(item, depth + 1);
        if (hit) return hit;
      }
      return "";
    }
    if (typeof val === "object") {
      for (const subKey of ["url", "uri", "src", "downloadUrl", "download_url"]) {
        if (val[subKey]) {
          const hit = extractFromValue(val[subKey], depth + 1);
          if (hit) return hit;
        }
      }
      for (const arrKey of ["url", "urlList", "url_list", "urls"]) {
        if (Array.isArray(val[arrKey])) {
          const hit = extractFromValue(val[arrKey], depth + 1);
          if (hit) return hit;
        }
      }
    }
    return "";
  }

  const visited = new Set();
  const queue = [payload];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);

    for (const key of directKeys) {
      if (current[key] !== undefined && current[key] !== null) {
        const hit = extractFromValue(current[key]);
        if (hit) return hit;
      }
    }
    for (const nestedKey of nestedUserKeys) {
      const child = current[nestedKey];
      if (child && typeof child === "object" && !visited.has(child)) {
        queue.push(child);
      }
    }
  }
  return "";
}

function extractTikTokDisplayName(data) {
  const candidates = [
    data?.user?.displayId,
    data?.user?.uniqueId,
    data?.user?.nickname,
    data?.user?.username,
    data?.member?.displayId,
    data?.member?.uniqueId,
    data?.member?.nickname,
    data?.sender?.uniqueId,
    data?.sender?.nickname,
    data?.uniqueId,
    data?.nickname,
    data?.username,
  ];
  for (const c of candidates) {
    const clean = String(c ?? "").trim().slice(0, 40);
    if (clean) return clean;
  }
  return "TikTokUser";
}

export function cleanDJItem(x) {
  const startSeconds = Math.max(0, Math.min(3600, Number(x?.startSeconds) || 0));
  const rawEnd = Math.max(0, Math.min(3600, Number(x?.endSeconds) || 0));
  const endSeconds = rawEnd > 0 && rawEnd <= startSeconds ? 0 : rawEnd;
  return {
    id: String(x?.id || crypto.randomUUID()).slice(0, 64),
    name: String(x?.name || "").trim().slice(0, 80),
    animationId: String(x?.animationId || "").replace(/[^0-9]/g, "").slice(0, 24),
    audioName: String(x?.audioName || "").trim().slice(0, 120),
    audioFile: String(x?.audioFile || "").replace(/[^a-zA-Z0-9._-]/g, ""),
    audioUrl: String(x?.audioUrl || "").trim().slice(0, 1000),
    startSeconds,
    endSeconds,
    updatedAt: new Date().toISOString(),
  };
}

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim());
  const entry = cookies.find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

export function createRxdzApp(options) {
  const {
    redis,
    tiktokUsername: initialTikTokUsername,
    rxdzApiKey,
    rxdzAdminPassword,
    rxdzSessionSecret,
    frontendOrigin = "https://ridz12806.github.io",
    audioDir = "/data/rxdz-audio",
    tiktokFactory = (username) =>
      new TikTokLiveConnection(username, {
        processInitialData: false,
        enableExtendedGiftInfo: false,
      }),
    autoConnectTikTok = false,
    avatarService = createAvatarService(),
  } = options;

  if (!redis) throw new Error("redis_required");
  if (!rxdzApiKey) throw new Error("rxdz_api_key_required");
  if (!rxdzAdminPassword) throw new Error("rxdz_admin_password_required");
  if (!rxdzSessionSecret || rxdzSessionSecret.length < 32) {
    throw new Error("rxdz_session_secret_min_32");
  }

  const allowedOrigins = new Set(
    String(frontendOrigin || "")
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  );
  allowedOrigins.add("https://ridz12806.github.io");

  const AUDIO_DIR = path.resolve(audioDir);
  const app = express();
  app.set("trust proxy", 1);

  const recentEventsMemory = [];
  const recentQueueSignatures = new Map();
  const recentMemberSignatures = new Map();
  const loginFailuresByIp = new Map();

  const tiktokRuntime = {
    username: normalizeTikTokUsername(initialTikTokUsername),
    state: "disconnected", // connecting | connected | offline | disconnected | error
    roomId: "",
    viewerCount: null,
    lastConnectedAt: null,
    lastDisconnectedAt: null,
    lastEventAt: null,
    lastError: "",
    reconnectAttempts: 0,
    commentsReceived: 0,
    membersReceived: 0,
    requestsQueued: 0,
    duplicatesIgnored: 0,
    malformedIgnored: 0,
    eventsWithAvatar: 0,
    eventsWithoutAvatar: 0,
    lastStoredEvent: null,
    autoReconnectEnabled: true,
  };

  let activeConnection = null;
  let loopStopping = false;
  let loopWakeResolve = null;
  let connectInFlight = false;

  function signSession(expiry) {
    return crypto
      .createHmac("sha256", rxdzSessionSecret)
      .update(String(expiry))
      .digest("hex");
  }

  function isAuthenticated(req) {
    const authHeader = String(req.get("Authorization") || "");
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const headerToken = req.get("X-Admin-Token") || bearerToken;
    const token = headerToken || getCookie(req, SESSION_COOKIE);
    if (!token) return false;

    const [expiryText, signature] = token.split(".");
    const expiry = Number(expiryText);
    if (!Number.isFinite(expiry) || expiry < Date.now()) {
      return false;
    }
    return safeEqual(signature || "", signSession(expiry));
  }

  function resolveOriginAllowed(req) {
    const origin = req.get("Origin");
    if (origin) {
      return allowedOrigins.has(origin.replace(/\/+$/, ""));
    }
    // Reject cross-site browser requests that omit Origin (e.g. strict referrer/privacy strips)
    const secFetchSite = String(req.get("Sec-Fetch-Site") || "").toLowerCase();
    if (secFetchSite === "cross-site") {
      return false;
    }
    // Native mobile clients (Rixo111 Android) do not send a browser Origin header.
    const clientHeader = String(req.get("X-Rixo-Client") || "").toLowerCase();
    const hasNativeMarker =
      clientHeader === "android" ||
      Boolean(req.get("X-Admin-Token")) ||
      Boolean(req.get("Authorization"));
    return hasNativeMarker;
  }

  function requireFrontend(req, res, next) {
    if (!resolveOriginAllowed(req)) {
      return res.status(403).json({ error: "origin_not_allowed" });
    }
    next();
  }

  function requireAdmin(req, res, next) {
    if (!isAuthenticated(req)) {
      return res.status(401).json({ error: "login_required" });
    }
    next();
  }

  function requireRobloxKey(req, res, next) {
    const supplied = String(req.get("X-API-Key") || "");
    if (!safeEqual(supplied, rxdzApiKey)) {
      return res.status(401).json({ error: "unauthorized" });
    }
    next();
  }

  function resolveAudioPath(filenameParam) {
    const clean = path.basename(String(filenameParam || ""));
    if (!MEDIA_FILE_REGEX.test(clean)) return null;
    const resolved = path.resolve(AUDIO_DIR, clean);
    if (!resolved.startsWith(AUDIO_DIR + path.sep)) return null;
    return { clean, resolved };
  }

  async function ensureAudioDir() {
    await fs.mkdir(AUDIO_DIR, { recursive: true });
  }

  function sanitizeDemoRatings(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out = {};
    for (const [key, val] of Object.entries(raw)) {
      const cleanKey = String(key || "").trim();
      if (!ROBLOX_USERNAME_REGEX.test(cleanKey)) continue;
      if (val === null || val === undefined || val === "") continue;
      const num = Number(val);
      if (!Number.isFinite(num)) continue;
      out[cleanKey] = Math.max(0, Math.min(100, Math.round(num)));
      if (Object.keys(out).length >= 500) break;
    }
    return out;
  }

  function sanitizeFocusedUser(raw) {
    if (raw === null || raw === undefined) return null;
    const clean = String(raw).trim();
    if (!clean) return null;
    return ROBLOX_USERNAME_REGEX.test(clean) ? clean : null;
  }

  function defaultDemoConfig() {
    return {
      enabled: false,
      names: DEFAULT_NAMES,
      ratings: {},
      focusedUser: null,
      updatedAt: new Date().toISOString(),
    };
  }

  async function getDemoConfig() {
    const stored = await redis.get(DEMO_CONFIG_KEY);
    if (!stored) return defaultDemoConfig();
    const parsed = typeof stored === "string" ? JSON.parse(stored) : stored;
    return {
      enabled: Boolean(parsed?.enabled),
      names: Array.isArray(parsed?.names) ? parsed.names : DEFAULT_NAMES,
      ratings: sanitizeDemoRatings(parsed?.ratings),
      focusedUser: sanitizeFocusedUser(parsed?.focusedUser),
      updatedAt: parsed?.updatedAt || new Date().toISOString(),
    };
  }

  async function getDJLibrary() {
    const stored = await redis.get(DJ_LIBRARY_KEY);
    return stored ? (typeof stored === "string" ? JSON.parse(stored) : stored) : [];
  }

  async function saveDJLibrary(items) {
    await redis.set(DJ_LIBRARY_KEY, JSON.stringify(items));
  }

  async function getDJControl() {
    const stored = await redis.get(DJ_CONTROL_KEY);
    const base = stored
      ? (typeof stored === "string" ? JSON.parse(stored) : stored)
      : { playing: false, activeId: null };
    const rawVol = Number(base?.volume);
    const volume = Number.isFinite(rawVol) ? Math.max(0, Math.min(1, rawVol)) : 0.85;
    return {
      ...base,
      volume,
      volumePercent: Math.round(volume * 100),
    };
  }

  async function getQueueSnapshot(limit = 50) {
    // LPUSH + RPOP: the tail is the next viewer to be served, so read from the tail.
    const rawItems = [...((await redis.lrange(QUEUE_KEY, -Math.max(1, limit), -1)) || [])].reverse();
    // The dashboard only needs to know a picture exists, not receive its pixels.
    return (Array.isArray(rawItems) ? rawItems : []).map((item) => {
      const { avatar, ...rest } = typeof item === "string" ? JSON.parse(item) : item;
      return avatar ? { ...rest, hasAvatar: true } : rest;
    });
  }

  async function recordRecentEvent(event) {
    recentEventsMemory.unshift(event);
    if (recentEventsMemory.length > MAX_RECENT_EVENTS) {
      recentEventsMemory.length = MAX_RECENT_EVENTS;
    }
    if (event.avatarUrl) {
      tiktokRuntime.eventsWithAvatar += 1;
    } else {
      tiktokRuntime.eventsWithoutAvatar += 1;
    }
    tiktokRuntime.lastStoredEvent = {
      id: event.id,
      status: event.status,
      tiktok: event.tiktok,
      hasAvatar: Boolean(event.avatarUrl),
      receivedAt: event.receivedAt,
    };
    try {
      await redis.lpush(EVENTS_KEY, JSON.stringify(event));
      if (typeof redis.ltrim === "function") {
        await redis.ltrim(EVENTS_KEY, 0, MAX_RECENT_EVENTS - 1);
      }
    } catch (err) {
      console.warn("Could not persist event to Redis:", err?.message || err);
    }
  }

  async function processIncomingTikTokChat({ comment, tiktokName, avatarUrl = "" }) {
    const cleanComment = String(comment ?? "").trim().slice(0, 300);
    const cleanTikTok = String(tiktokName || "TikTokUser").trim().slice(0, 40) || "TikTokUser";
    const cleanAvatar = normalizeAvatarUrl(avatarUrl);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    tiktokRuntime.commentsReceived += 1;
    tiktokRuntime.lastEventAt = nowIso;

    const robloxName = parseJoinCommand(cleanComment);
    let status = "chat";
    let queuedEntry = null;

    if (!robloxName) {
      if (cleanComment.toLowerCase().startsWith("/rx")) {
        status = "malformed";
        tiktokRuntime.malformedIgnored += 1;
      }
    } else {
      const signature = `${cleanTikTok.toLowerCase()}::${robloxName.toLowerCase()}`;
      const lastSeen = recentQueueSignatures.get(signature) || 0;
      if (nowMs - lastSeen < DUPLICATE_COOLDOWN_MS) {
        status = "duplicate";
        tiktokRuntime.duplicatesIgnored += 1;
      } else {
        recentQueueSignatures.set(signature, nowMs);
        if (recentQueueSignatures.size > 500) {
          const cutoff = nowMs - DUPLICATE_COOLDOWN_MS;
          for (const [k, ts] of recentQueueSignatures.entries()) {
            if (ts < cutoff) recentQueueSignatures.delete(k);
          }
        }
        // TikTok profile picture as small raw pixels (Roblox cannot load web images).
        // Best effort: a failure just means the card keeps the Roblox headshot.
        const avatar = cleanAvatar
          ? await avatarService.get(cleanAvatar, cleanTikTok)
          : null;
        queuedEntry = {
          tiktok: cleanTikTok,
          roblox: robloxName,
          receivedAt: nowIso,
          ...(avatar ? { avatar } : {}),
        };
        await redis.lpush(QUEUE_KEY, JSON.stringify(queuedEntry));
        tiktokRuntime.requestsQueued += 1;
        status = "queued";
      }
    }

    const eventRecord = {
      id: crypto.randomUUID(),
      tiktok: cleanTikTok,
      comment: cleanComment,
      roblox: robloxName,
      status,
      avatarUrl: cleanAvatar,
      receivedAt: nowIso,
    };
    await recordRecentEvent(eventRecord);
    return { status, queuedEntry, event: eventRecord };
  }

  async function processIncomingTikTokMember({ tiktokName, avatarUrl = "", dedupeWindowMs = 45000 }) {
    const cleanTikTok = String(tiktokName || "TikTokUser").trim().slice(0, 40) || "TikTokUser";
    const cleanAvatar = normalizeAvatarUrl(avatarUrl);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const key = cleanTikTok.toLowerCase();
    const prev = recentMemberSignatures.get(key);
    const shouldThrottle = prev && (nowMs - prev.ts < dedupeWindowMs) && (!cleanAvatar || prev.hasAvatar);
    if (shouldThrottle) {
      return { status: "throttled", event: null };
    }
    recentMemberSignatures.set(key, { ts: nowMs, hasAvatar: Boolean(cleanAvatar) });
    if (recentMemberSignatures.size > 500) {
      const cutoff = nowMs - Math.max(dedupeWindowMs, 45000);
      for (const [k, v] of recentMemberSignatures.entries()) {
        if (v.ts < cutoff) recentMemberSignatures.delete(k);
      }
    }

    tiktokRuntime.membersReceived += 1;
    tiktokRuntime.lastEventAt = nowIso;

    const eventRecord = {
      id: crypto.randomUUID(),
      tiktok: cleanTikTok,
      comment: "",
      roblox: null,
      status: "member",
      avatarUrl: cleanAvatar,
      receivedAt: nowIso,
    };
    await recordRecentEvent(eventRecord);
    return { status: "member", event: eventRecord };
  }

  function wakeReconnectLoop() {
    if (loopWakeResolve) {
      const r = loopWakeResolve;
      loopWakeResolve = null;
      r();
    }
  }

  async function disconnectCurrentTikTok() {
    const conn = activeConnection;
    activeConnection = null;
    if (conn) {
      try {
        await conn.disconnect();
      } catch {
        // ignore disconnect errors on cleanup
      }
    }
  }

  function bindTikTokListeners(conn, username) {
    conn.on(WebcastEvent.CHAT, async (data) => {
      try {
        const comment = String(data?.content ?? data?.comment ?? "").trim();
        const tiktokName = extractTikTokDisplayName(data);
        const avatarUrl = extractTikTokAvatarUrl(data);
        await processIncomingTikTokChat({ comment, tiktokName, avatarUrl });
      } catch (error) {
        console.error("Could not process TikTok comment:", error);
      }
    });

    if (WebcastEvent?.MEMBER) {
      conn.on(WebcastEvent.MEMBER, async (data) => {
        try {
          const tiktokName = extractTikTokDisplayName(data);
          const avatarUrl = extractTikTokAvatarUrl(data);
          await processIncomingTikTokMember({ tiktokName, avatarUrl });
        } catch (error) {
          console.error("Could not process TikTok member join:", error);
        }
      });
    }

    if (WebcastEvent?.ROOM_USER) {
      conn.on(WebcastEvent.ROOM_USER, async (data) => {
        const count = Number(data?.viewerCount);
        if (Number.isFinite(count) && count >= 0) {
          tiktokRuntime.viewerCount = count;
        }
        const viewerEntries = Array.isArray(data?.ranksList)
          ? data.ranksList
          : Array.isArray(data?.topViewers)
            ? data.topViewers
            : [];
        for (const entry of viewerEntries.slice(0, 10)) {
          try {
            const u = entry?.user || entry;
            const handle = extractTikTokDisplayName({ user: u });
            if (handle && handle !== "TikTokUser") {
              await processIncomingTikTokMember({
                tiktokName: handle,
                avatarUrl: extractTikTokAvatarUrl(u),
                dedupeWindowMs: 120000,
              });
            }
          } catch {
            // ignore malformed room user entry
          }
        }
      });
    }

    conn.on("error", (error) => {
      tiktokRuntime.state = "error";
      tiktokRuntime.lastError = String(error?.message || error || "tiktok_error").slice(0, 240);
      console.error(`TikTok connection error (@${username}):`, tiktokRuntime.lastError);
    });
  }

  async function connectOnce(targetUsername) {
    if (connectInFlight || loopStopping) return;
    const clean = normalizeTikTokUsername(targetUsername);
    if (!clean || !TIKTOK_HANDLE_REGEX.test(clean)) {
      tiktokRuntime.state = "error";
      tiktokRuntime.lastError = "invalid_tiktok_username";
      return;
    }
    connectInFlight = true;
    try {
      await disconnectCurrentTikTok();
      const conn = tiktokFactory(clean);
      activeConnection = conn;
      bindTikTokListeners(conn, clean);

      tiktokRuntime.username = clean;
      tiktokRuntime.state = "connecting";
      tiktokRuntime.lastError = "";

      const isLive = typeof conn.waitUntilLive === "function"
        ? await conn.waitUntilLive(15).then(() => true).catch((err) => {
            if (/not live|offline/i.test(String(err?.message || err))) return false;
            throw err;
          })
        : true;

      if (loopStopping || !tiktokRuntime.autoReconnectEnabled) return;
      if (!isLive) {
        tiktokRuntime.state = "offline";
        tiktokRuntime.lastError = "Account is currently offline";
        return;
      }

      const roomState = await conn.connect();
      tiktokRuntime.state = "connected";
      tiktokRuntime.roomId = String(roomState?.roomId || "");
      tiktokRuntime.lastConnectedAt = new Date().toISOString();
      tiktokRuntime.lastError = "";
      tiktokRuntime.reconnectAttempts = 0;

      await new Promise((resolve) => {
        conn.once("disconnected", resolve);
      });
      if (!loopStopping && activeConnection === conn) {
        tiktokRuntime.state = "disconnected";
        tiktokRuntime.lastDisconnectedAt = new Date().toISOString();
      }
    } catch (error) {
      const msg = String(error?.message || error || "connection_failed");
      tiktokRuntime.state = /offline|not live/i.test(msg) ? "offline" : "error";
      tiktokRuntime.lastError = msg.slice(0, 240);
      tiktokRuntime.reconnectAttempts += 1;
    } finally {
      connectInFlight = false;
    }
  }

  async function startTikTokLoop() {
    const savedHandle = await redis.get(TIKTOK_USERNAME_KEY).catch(() => null);
    if (savedHandle && normalizeTikTokUsername(savedHandle)) {
      tiktokRuntime.username = normalizeTikTokUsername(savedHandle);
    }

    while (!loopStopping) {
      if (!tiktokRuntime.autoReconnectEnabled) {
        await new Promise((resolve) => {
          loopWakeResolve = resolve;
          setTimeout(resolve, 15000);
        });
        continue;
      }

      await connectOnce(tiktokRuntime.username);
      if (loopStopping) break;

      const backoffMs = Math.min(60000, 15000 + tiktokRuntime.reconnectAttempts * 15000);
      await new Promise((resolve) => {
        loopWakeResolve = resolve;
        setTimeout(resolve, backoffMs);
      });
    }
  }

  // CORS middleware
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    if (origin && allowedOrigins.has(origin.replace(/\/+$/, ""))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, X-API-Key, X-Admin-Token, Authorization, X-Rixo-Client"
      );
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS"
      );
      res.setHeader("Vary", "Origin");
    }

    if (req.method === "OPTIONS") {
      if (!origin || !allowedOrigins.has(origin.replace(/\/+$/, ""))) {
        return res.sendStatus(403);
      }
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "rxdz-live",
      tiktokState: tiktokRuntime.state,
      tiktokUsername: tiktokRuntime.username,
    });
  });

  // Admin auth
  app.post("/api/admin/login", requireFrontend, async (req, res) => {
    const ip = req.ip || "unknown";
    const now = Date.now();
    const record = loginFailuresByIp.get(ip) || { count: 0, windowStart: now };
    if (now - record.windowStart > LOGIN_WINDOW_MS) {
      record.count = 0;
      record.windowStart = now;
    }
    if (record.count >= LOGIN_MAX_FAILURES) {
      return res.status(429).json({ error: "too_many_attempts" });
    }

    const password = String(req.body?.password || "");
    if (!safeEqual(password, rxdzAdminPassword)) {
      record.count += 1;
      loginFailuresByIp.set(ip, record);
      return res.status(401).json({ error: "invalid_password" });
    }

    loginFailuresByIp.delete(ip);
    const expiry = Date.now() + SESSION_DURATION_MS;
    const token = `${expiry}.${signSession(expiry)}`;

    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: SESSION_DURATION_MS,
      path: "/",
    });

    const clientType = req.get("Origin") ? "web" : "android";
    return res.json({ ok: true, token, expiresAt: new Date(expiry).toISOString(), clientType });
  });

  app.get("/api/admin/me", requireFrontend, (req, res) => {
    res.json({ authenticated: isAuthenticated(req) });
  });

  app.post("/api/admin/logout", requireFrontend, (_req, res) => {
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });
    res.json({ ok: true });
  });

  // Live diagnostics, TikTok connection, events & queue (Admin protected)
  app.get("/api/admin/status", requireFrontend, requireAdmin, async (_req, res) => {
    try {
      const [queueItems, demo, djItems, djControl] = await Promise.all([
        getQueueSnapshot(100),
        getDemoConfig(),
        getDJLibrary(),
        getDJControl(),
      ]);
      const uptimeMs =
        tiktokRuntime.state === "connected" && tiktokRuntime.lastConnectedAt
          ? Math.max(0, Date.now() - Date.parse(tiktokRuntime.lastConnectedAt))
          : 0;
      res.json({
        ok: true,
        serverTime: new Date().toISOString(),
        tiktok: {
          ...tiktokRuntime,
          uptimeMs,
        },
        queue: {
          count: queueItems.length,
        },
        demo: {
          enabled: Boolean(demo.enabled),
          namesCount: Array.isArray(demo.names) ? demo.names.length : 0,
        },
        dj: {
          count: Array.isArray(djItems) ? djItems.length : 0,
          playing: Boolean(djControl.playing),
          activeId: djControl.activeId || null,
        },
      });
    } catch (error) {
      console.error("Could not read admin status:", error);
      res.status(500).json({ error: "status_read_failed" });
    }
  });

  app.post("/api/admin/tiktok/reconnect", requireFrontend, requireAdmin, async (req, res) => {
    const requestedHandle = req.body?.username
      ? normalizeTikTokUsername(req.body.username)
      : tiktokRuntime.username;
    if (!requestedHandle || !TIKTOK_HANDLE_REGEX.test(requestedHandle)) {
      return res.status(400).json({ error: "invalid_tiktok_username" });
    }
    if (requestedHandle !== tiktokRuntime.username) {
      tiktokRuntime.username = requestedHandle;
      await redis.set(TIKTOK_USERNAME_KEY, requestedHandle).catch(() => {});
    }
    tiktokRuntime.autoReconnectEnabled = true;
    tiktokRuntime.reconnectAttempts = 0;
    await disconnectCurrentTikTok();
    wakeReconnectLoop();
    res.json({ ok: true, tiktok: tiktokRuntime });
  });

  app.post("/api/admin/tiktok/disconnect", requireFrontend, requireAdmin, async (_req, res) => {
    tiktokRuntime.autoReconnectEnabled = false;
    await disconnectCurrentTikTok();
    tiktokRuntime.state = "disconnected";
    tiktokRuntime.lastDisconnectedAt = new Date().toISOString();
    res.json({ ok: true, tiktok: tiktokRuntime });
  });

  app.get("/api/admin/events", requireFrontend, requireAdmin, async (req, res) => {
    const parsedLimit = Number.parseInt(String(req.query.limit ?? "50"), 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 120) : 50;
    let events = recentEventsMemory.slice(0, limit);
    if (!events.length && typeof redis.lrange === "function") {
      const stored = await redis.lrange(EVENTS_KEY, 0, limit - 1).catch(() => []);
      events = (Array.isArray(stored) ? stored : []).map((x) =>
        typeof x === "string" ? JSON.parse(x) : x
      );
    }
    res.json({ events });
  });

  app.get("/api/admin/queue", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const parsedLimit = Number.parseInt(String(req.query.limit ?? "50"), 10);
      const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;
      const viewers = await getQueueSnapshot(limit);
      res.json({ viewers });
    } catch (error) {
      console.error("Could not read admin queue:", error);
      res.status(500).json({ error: "queue_read_failed" });
    }
  });

  app.delete("/api/admin/queue", requireFrontend, requireAdmin, async (_req, res) => {
    try {
      await redis.del(QUEUE_KEY);
      res.json({ ok: true });
    } catch (error) {
      console.error("Could not clear admin queue:", error);
      res.status(500).json({ error: "queue_clear_failed" });
    }
  });

  // RXDZ DJ endpoints
  app.get("/api/admin/dj", requireFrontend, requireAdmin, async (_req, res) => {
    try {
      res.json({ items: await getDJLibrary(), control: await getDJControl() });
    } catch (e) {
      console.error("DJ read failed:", e);
      res.status(500).json({ error: "dj_read_failed" });
    }
  });

  app.put("/api/admin/dj", requireFrontend, requireAdmin, async (req, res) => {
    try {
      if (!Array.isArray(req.body?.items) || req.body.items.length > 300) {
        return res.status(400).json({ error: "invalid_dj_library" });
      }
      const items = req.body.items.map(cleanDJItem);
      if (
        items.some(
          (x) =>
            !x.name ||
            !x.animationId ||
            (!x.audioFile && !/^https:\/\//i.test(x.audioUrl))
        )
      ) {
        return res.status(400).json({ error: "each_dance_needs_name_animation_and_audio" });
      }
      await saveDJLibrary(items);
      res.json({ ok: true, items });
    } catch (e) {
      console.error("DJ save failed:", e);
      res.status(500).json({ error: "dj_save_failed" });
    }
  });

  app.post(
    "/api/admin/dj/upload",
    requireFrontend,
    requireAdmin,
    express.raw({ type: () => true, limit: "25mb" }),
    async (req, res) => {
      try {
        const mime = String(req.get("Content-Type") || "")
          .toLowerCase()
          .split(";")[0]
          .trim();
        if (!mime.startsWith("audio/") && !["application/ogg", "video/mp4"].includes(mime)) {
          return res.status(415).json({ error: "audio_file_required" });
        }
        if (!Buffer.isBuffer(req.body) || !req.body.length) {
          return res.status(400).json({ error: "empty_audio_file" });
        }
        await ensureAudioDir();
        const extByMime = {
          "audio/mpeg": ".mp3",
          "audio/mp3": ".mp3",
          "audio/wav": ".wav",
          "audio/x-wav": ".wav",
          "audio/ogg": ".ogg",
          "application/ogg": ".ogg",
          "audio/mp4": ".m4a",
          "video/mp4": ".m4a",
          "audio/aac": ".aac",
          "audio/webm": ".webm",
        };
        const filename = crypto.randomUUID() + (extByMime[mime] || ".audio");
        const target = path.resolve(AUDIO_DIR, filename);
        if (!target.startsWith(AUDIO_DIR + path.sep)) {
          return res.status(400).json({ error: "invalid_audio_path" });
        }
        await fs.writeFile(target, req.body, { flag: "wx" });
        res.json({ ok: true, filename, url: "/media/" + filename, size: req.body.length });
      } catch (e) {
        console.error("Audio upload failed:", e);
        res.status(e.status === 413 ? 413 : 500).json({
          error: e.status === 413 ? "audio_too_large_25mb_max" : "audio_upload_failed",
        });
      }
    }
  );

  app.delete("/api/admin/dj/audio/:filename", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const resolved = resolveAudioPath(req.params.filename);
      if (!resolved) return res.status(400).json({ error: "invalid_filename" });
      await fs.unlink(resolved.resolved).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: "audio_delete_failed" });
    }
  });

  app.put("/api/admin/dj/control", requireFrontend, requireAdmin, async (req, res) => {
    const { playing, activeId, action } = req.body || {};
    if (typeof playing !== "boolean" || (activeId !== null && typeof activeId !== "string")) {
      return res.status(400).json({ error: "invalid_dj_control" });
    }
    const existing = await getDJControl();
    const hasVol = req.body && Object.prototype.hasOwnProperty.call(req.body, "volume");
    const rawVol = hasVol ? Number(req.body.volume) : Number(existing.volume);
    const volume = Number.isFinite(rawVol) ? Math.max(0, Math.min(1, rawVol)) : 0.85;
    const state = {
      playing,
      activeId: activeId || null,
      action: String(action || (playing ? "play" : "stop")).slice(0, 16),
      volume,
      volumePercent: Math.round(volume * 100),
      commandId: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
      startAt: Date.now() + 1800,
    };
    await redis.set(DJ_CONTROL_KEY, JSON.stringify(state));
    res.json({ ok: true, control: state });
  });

  app.put("/api/admin/dj/volume", requireFrontend, requireAdmin, async (req, res) => {
    const body = req.body || {};
    let rawVol = Number(body.volume);
    if (!Number.isFinite(rawVol) && body.volumePercent !== undefined) {
      rawVol = Number(body.volumePercent) / 100;
    }
    if (!Number.isFinite(rawVol)) {
      return res.status(400).json({ error: "invalid_dj_volume" });
    }
    const volume = Math.max(0, Math.min(1, rawVol));
    const existing = await getDJControl();
    const state = {
      ...existing,
      volume,
      volumePercent: Math.round(volume * 100),
      updatedAt: new Date().toISOString(),
    };
    await redis.set(DJ_CONTROL_KEY, JSON.stringify(state));
    res.json({ ok: true, control: state });
  });

  app.get("/media/:filename", async (req, res) => {
    const resolved = resolveAudioPath(req.params.filename);
    if (!resolved) return res.sendStatus(404);
    try {
      await fs.access(resolved.resolved);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.sendFile(resolved.resolved);
    } catch {
      res.sendStatus(404);
    }
  });

  // Demo settings
  app.get("/api/admin/config", requireFrontend, requireAdmin, async (_req, res) => {
    try {
      res.json(await getDemoConfig());
    } catch (error) {
      console.error("Could not read demo config:", error);
      res.status(500).json({ error: "config_read_failed" });
    }
  });

  app.put("/api/admin/config", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const names = req.body?.names;
      const enabled = req.body?.enabled;
      if (
        !Array.isArray(names) ||
        names.length < 1 ||
        names.length > 500 ||
        names.some((name) => typeof name !== "string" || !ROBLOX_USERNAME_REGEX.test(name)) ||
        typeof enabled !== "boolean"
      ) {
        return res.status(400).json({ error: "invalid_demo_config" });
      }
      const existing = await getDemoConfig();
      const hasRatings = req.body && Object.prototype.hasOwnProperty.call(req.body, "ratings");
      const hasFocused = req.body && Object.prototype.hasOwnProperty.call(req.body, "focusedUser");
      const config = {
        enabled,
        names,
        ratings: hasRatings ? sanitizeDemoRatings(req.body.ratings) : (existing.ratings || {}),
        focusedUser: hasFocused ? sanitizeFocusedUser(req.body.focusedUser) : (existing.focusedUser || null),
        updatedAt: new Date().toISOString(),
      };
      await redis.set(DEMO_CONFIG_KEY, JSON.stringify(config));
      return res.json({ ok: true, config });
    } catch (error) {
      console.error("Could not save demo config:", error);
      return res.status(500).json({ error: "config_save_failed" });
    }
  });

  app.put("/api/admin/demo/spotlight", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const existing = await getDemoConfig();
      const body = req.body || {};
      const nextRatings = Object.prototype.hasOwnProperty.call(body, "ratings")
        ? sanitizeDemoRatings(body.ratings)
        : { ...(existing.ratings || {}) };

      if (typeof body.ratingTarget === "string" && ROBLOX_USERNAME_REGEX.test(body.ratingTarget.trim())) {
        const key = body.ratingTarget.trim();
        const existingKey = Object.keys(nextRatings).find((k) => k.toLowerCase() === key.toLowerCase());
        if (existingKey && existingKey !== key) delete nextRatings[existingKey];
        if (body.ratingPercent === null || body.ratingPercent === undefined || body.ratingPercent === "") {
          delete nextRatings[key];
        } else {
          const pct = Number(body.ratingPercent);
          if (Number.isFinite(pct)) {
            nextRatings[key] = Math.max(0, Math.min(100, Math.round(pct)));
          }
        }
      }

      let nextFocused = existing.focusedUser || null;
      if (Object.prototype.hasOwnProperty.call(body, "focusedUser")) {
        if (body.focusedUser !== null && body.focusedUser !== "" && !ROBLOX_USERNAME_REGEX.test(String(body.focusedUser).trim())) {
          return res.status(400).json({ error: "invalid_focused_user" });
        }
        nextFocused = sanitizeFocusedUser(body.focusedUser);
      }

      const config = {
        ...existing,
        ratings: nextRatings,
        focusedUser: nextFocused,
        updatedAt: new Date().toISOString(),
      };
      await redis.set(DEMO_CONFIG_KEY, JSON.stringify(config));
      return res.json({
        ok: true,
        config,
        focusedUser: config.focusedUser,
        ratings: config.ratings,
        mode: config.focusedUser ? "spotlight" : "queue",
      });
    } catch (error) {
      console.error("Could not update demo spotlight:", error);
      return res.status(500).json({ error: "spotlight_save_failed" });
    }
  });


  const parseJSON = (x) => (typeof x === "string" ? JSON.parse(x) : x);
  const claimKey = (id) => `rxdz:roblox:command:claim:${id}`;
  const stateKey = (id) => `rxdz:roblox:command:state:${id}`;

  async function recordCommandResult(result) {
    await redis.lpush(ROBLOX_COMMAND_LOG_KEY, JSON.stringify(result));
    await redis.ltrim(ROBLOX_COMMAND_LOG_KEY, 0, 99);
  }

  async function removeQueuedCommand(id) {
    const raw = (await redis.lrange(ROBLOX_COMMANDS_KEY, 0, 99)) || [];
    const match = raw.find((item) => parseJSON(item)?.id === id);
    if (!match) return null;
    const serialized = typeof match === "string" ? match : JSON.stringify(match);
    const removed = await redis.lrem(ROBLOX_COMMANDS_KEY, 1, serialized);
    return removed === 0 ? null : parseJSON(match);
  }

  // Authenticated command queue for the Roblox server bridge.
  // Commands stay queued until Roblox acknowledges them; legacy polling APIs remain unchanged.
  app.post("/api/admin/roblox/commands", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const command = validateRobloxCommand(req.body || {});
      if (!command.ok) return res.status(400).json({ error: "invalid_roblox_command", detail: command.error });
      const now = Date.now();
      const id = crypto.randomUUID();
      const requestId = String(req.body?.requestId || "");
      if (requestId) {
        if (!/^[A-Za-z0-9_-]{8,80}$/.test(requestId)) return res.status(400).json({ error: "invalid_request_id" });
        const idemKey = `rxdz:roblox:command:idem:${requestId}`;
        const first = await redis.set(idemKey, id, { nx: true, ex: 300 });
        if (first !== "OK") {
          return res.status(200).json({ ok: true, duplicate: true, command: { id: String(await redis.get(idemKey)) } });
        }
      }
      const entry = {
        id,
        type: command.value.type,
        payload: command.value.payload,
        status: "pending",
        createdAt: new Date(now).toISOString(),
        expiresAt: now + 120000,
      };
      await redis.lpush(ROBLOX_COMMANDS_KEY, JSON.stringify(entry));
      await redis.ltrim(ROBLOX_COMMANDS_KEY, 0, 99);
      return res.status(202).json({ ok: true, command: entry });
    } catch (error) {
      console.error("Could not enqueue Roblox command:", error);
      return res.status(500).json({ error: "roblox_command_enqueue_failed" });
    }
  });

  app.get("/api/admin/roblox/commands", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const parsed = Number.parseInt(String(req.query.limit || "20"), 10);
      const limit = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 50) : 20;
      const raw = (await redis.lrange(ROBLOX_COMMANDS_KEY, 0, 99)) || [];
      const now = Date.now();
      const commands = [];
      for (const item of raw) {
        const entry = parseJSON(item);
        if (Number(entry.expiresAt) <= now) {
          if (await removeQueuedCommand(entry.id)) {
            await recordCommandResult({ commandId: entry.id, type: entry.type, status: "expired", message: "no_confirmation_from_roblox_before_expiry", completedAt: new Date(now).toISOString() });
          }
          continue;
        }
        commands.push({ ...entry, state: (await redis.get(stateKey(entry.id))) || "queued" });
      }
      const [log, legacyRaw] = await Promise.all([
        redis.lrange(ROBLOX_COMMAND_LOG_KEY, 0, 49),
        redis.get(ROBLOX_COMMAND_RESULTS_KEY),
      ]);
      const legacy = legacyRaw ? parseJSON(legacyRaw) : [];
      const results = [...(log || []).map(parseJSON), ...(Array.isArray(legacy) ? legacy : [])];
      return res.json({ ok: true, commands: commands.slice(0, limit), results: results.slice(0, 50) });
    } catch (error) {
      console.error("Could not read Roblox commands:", error);
      return res.status(500).json({ error: "roblox_commands_read_failed" });
    }
  });

  app.delete("/api/admin/roblox/commands/:id", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "invalid_command_id" });
      // Take the same lease Roblox would take: if it is gone, the game already has the command.
      const lease = await redis.set(claimKey(id), "cancel", { nx: true, ex: 30 });
      if (lease !== "OK") return res.status(409).json({ error: "command_already_claimed" });
      const entry = await removeQueuedCommand(id);
      await redis.del(claimKey(id));
      if (!entry) return res.status(404).json({ error: "command_not_found" });
      await recordCommandResult({ commandId: id, type: entry.type, status: "cancelled", message: "", completedAt: new Date().toISOString() });
      return res.json({ ok: true });
    } catch (error) {
      console.error("Could not cancel Roblox command:", error);
      return res.status(500).json({ error: "roblox_command_cancel_failed" });
    }
  });

  app.post("/api/roblox/characters", requireRobloxKey, async (req, res) => {
    try {
      const raw = Array.isArray(req.body?.characters) ? req.body.characters : [];
      const characters = raw.slice(0, 80).map((item) => ({
        username: String(item?.username || "").trim(),
        displayName: String(item?.displayName || item?.username || "").trim().slice(0, 40),
        inLine: item?.inLine !== false,
        state: ["line", "waiting", "held", "parked"].includes(item?.state) ? item.state : "line",
        source: ["tiktok", "demo", "manual"].includes(item?.source) ? item.source : "tiktok",
        frozen: item?.frozen === true,
        hidden: item?.hidden === true,
        spotlight: item?.spotlight === true,
      })).filter((item) => /^[A-Za-z0-9_]{3,20}$/.test(item.username));
      const g = req.body?.game && typeof req.body.game === "object" ? req.body.game : null;
      const game = g ? {
        manual: g.manual === true,
        paused: g.paused === true,
        hold: g.hold === true,
        horror: g.horror === true,
        lights: g.lights !== false,
        torch: g.torch === true,
        batchSize: Math.min(4, Math.max(1, Number(g.batchSize) || 3)),
        waitSeconds: Math.min(60, Math.max(2, Number(g.waitSeconds) || 10)),
      } : null;
      const snapshot = { characters, game, updatedAt: new Date().toISOString() };
      await redis.set(ROBLOX_CHARACTERS_KEY, JSON.stringify(snapshot), { ex: 25 });
      return res.json({ ok: true, count: characters.length });
    } catch (error) {
      console.error("Could not store Roblox character roster:", error);
      return res.status(500).json({ error: "roblox_roster_store_failed" });
    }
  });

  app.get("/api/admin/roblox/characters", requireFrontend, requireAdmin, async (req, res) => {
    try {
      const stored = await redis.get(ROBLOX_CHARACTERS_KEY);
      const snapshot = stored ? (typeof stored === "string" ? JSON.parse(stored) : stored) : { characters: [], updatedAt: null };
      const fresh = snapshot.updatedAt && Date.now() - Date.parse(snapshot.updatedAt) < 25000;
      return res.json({ ok: true, online: Boolean(fresh), characters: fresh && Array.isArray(snapshot.characters) ? snapshot.characters : [], game: fresh ? snapshot.game || null : null, updatedAt: snapshot.updatedAt || null });
    } catch (error) {
      console.error("Could not read Roblox character roster:", error);
      return res.status(500).json({ error: "roblox_roster_read_failed" });
    }
  });

  app.get("/api/roblox/commands", requireRobloxKey, async (req, res) => {
    try {
      const parsed = Number.parseInt(String(req.query.limit || "5"), 10);
      const limit = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 10) : 5;
      const raw = await redis.lrange(ROBLOX_COMMANDS_KEY, 0, 99);
      const now = Date.now();
      const commands = [];
      for (const item of (Array.isArray(raw) ? [...raw].reverse() : [])) {
        const entry = typeof item === "string" ? JSON.parse(item) : item;
        if (entry?.status === "pending" && Number(entry.expiresAt) > now) {
          // A short Redis lease ensures only one live Roblox server receives this command.
          // The lease is released by the acknowledgement route.
          const claim = await redis.set(`rxdz:roblox:command:claim:${entry.id}`, "1", { nx: true, ex: 30 });
          if (claim === "OK") {
            await redis.set(stateKey(entry.id), "claimed", { ex: 180 });
            commands.push(entry);
          }
          if (commands.length >= limit) break;
        }
      }
      return res.json({ ok: true, commands, serverTime: new Date(now).toISOString() });
    } catch (error) {
      console.error("Roblox command pull failed:", error);
      return res.status(500).json({ error: "roblox_commands_pull_failed" });
    }
  });

  app.post("/api/roblox/commands/ack", requireRobloxKey, async (req, res) => {
    try {
      const commandId = String(req.body?.commandId || "");
      const status = String(req.body?.status || "");
      if (!/^[0-9a-f-]{36}$/i.test(commandId) || !["executing", "completed", "failed"].includes(status)) {
        return res.status(400).json({ error: "invalid_command_ack" });
      }
      if (status === "executing") {
        await redis.set(stateKey(commandId), "executing", { ex: 180 });
        return res.json({ ok: true });
      }
      const entry = await removeQueuedCommand(commandId);
      if (!entry) return res.status(404).json({ error: "command_not_found_or_already_acknowledged" });
      await redis.del(claimKey(commandId));
      await redis.del(stateKey(commandId));
      const result = {
        commandId,
        type: entry.type,
        status,
        message: String(req.body?.message || "").slice(0, 240),
        completedAt: new Date().toISOString(),
      };
      await recordCommandResult(result);
      return res.json({ ok: true, result });
    } catch (error) {
      console.error("Roblox command acknowledgement failed:", error);
      return res.status(500).json({ error: "roblox_command_ack_failed" });
    }
  });

  // Preserved Roblox Poller API Contracts (X-API-Key only)
  app.get("/api/roblox/pull", requireRobloxKey, async (req, res) => {
    const parsed = Number.parseInt(String(req.query.max ?? "3"), 10);
    const max = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 20) : 3;
    try {
      const viewers = [];
      for (let i = 0; i < max; i++) {
        const item = await redis.rpop(QUEUE_KEY);
        if (!item) break;
        viewers.push(typeof item === "string" ? JSON.parse(item) : item);
      }
      const config = await getDemoConfig();
      const hasFocus = Boolean(config.focusedUser);
      return res.json({
        viewers,
        spotlight: {
          focusedUser: config.focusedUser || null,
          mode: hasFocus ? "spotlight" : "queue",
          keepInCenter: hasFocus,
          preserveLargeSize: hasFocus,
          continueDance: true,
          spotlightPriority: hasFocus,
        },
      });
    } catch (error) {
      console.error("Redis queue error:", error);
      return res.status(500).json({ error: "queue_read_failed" });
    }
  });

  app.get("/api/roblox/control", requireRobloxKey, async (_req, res) => {
    try {
      const config = await getDemoConfig();
      const hasFocus = Boolean(config.focusedUser);
      res.json({
        ...config,
        mode: hasFocus ? "spotlight" : "queue",
        keepInCenter: hasFocus,
        preserveLargeSize: hasFocus,
        continueDance: true,
        spotlightPriority: hasFocus,
        spotlight: {
          focusedUser: config.focusedUser || null,
          mode: hasFocus ? "spotlight" : "queue",
          keepInCenter: hasFocus,
          preserveLargeSize: hasFocus,
          continueDance: true,
          spotlightPriority: hasFocus,
        },
      });
    } catch (error) {
      console.error("Could not read Roblox control:", error);
      res.status(500).json({ error: "control_read_failed" });
    }
  });

  app.get("/api/roblox/spotlight", requireRobloxKey, async (_req, res) => {
    try {
      const config = await getDemoConfig();
      const hasFocus = Boolean(config.focusedUser);
      res.json({
        ok: true,
        focusedUser: config.focusedUser || null,
        mode: hasFocus ? "spotlight" : "queue",
        keepInCenter: hasFocus,
        preserveLargeSize: hasFocus,
        continueDance: true,
        spotlightPriority: hasFocus,
        ratings: config.ratings || {},
        updatedAt: config.updatedAt,
      });
    } catch (error) {
      console.error("Could not read Roblox spotlight:", error);
      res.status(500).json({ error: "spotlight_read_failed" });
    }
  });

  app.get("/api/roblox/dj-control", requireRobloxKey, async (_req, res) => {
    try {
      const [control, items] = await Promise.all([getDJControl(), getDJLibrary()]);
      res.json({ ...control, dance: items.find((x) => x.id === control.activeId) || null });
    } catch (e) {
      res.status(500).json({ error: "dj_control_read_failed" });
    }
  });

  return {
    app,
    tiktokRuntime,
    processIncomingTikTokChat,
    processIncomingTikTokMember,
    startTikTokLoop,
    stop: async () => {
      loopStopping = true;
      wakeReconnectLoop();
      await disconnectCurrentTikTok();
    },
  };
}

const isMainEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntry) {
  const {
    TIKTOK_USERNAME,
    UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN,
    RXDZ_API_KEY,
    RXDZ_ADMIN_PASSWORD,
    RXDZ_SESSION_SECRET,
    RXDZ_FRONTEND_ORIGIN = "https://ridz12806.github.io",
    RXDZ_AUDIO_DIR = "/data/rxdz-audio",
    PORT = "8080",
  } = process.env;

  const required = [
    ["TIKTOK_USERNAME", TIKTOK_USERNAME],
    ["UPSTASH_REDIS_REST_URL", UPSTASH_REDIS_REST_URL],
    ["UPSTASH_REDIS_REST_TOKEN", UPSTASH_REDIS_REST_TOKEN],
    ["RXDZ_API_KEY", RXDZ_API_KEY],
    ["RXDZ_ADMIN_PASSWORD", RXDZ_ADMIN_PASSWORD],
    ["RXDZ_SESSION_SECRET", RXDZ_SESSION_SECRET],
  ];
  const missing = required.filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    console.error("Missing variables:", missing.join(", "));
    process.exit(1);
  }
  if (RXDZ_SESSION_SECRET.length < 32) {
    console.error("RXDZ_SESSION_SECRET must be at least 32 characters.");
    process.exit(1);
  }

  const redis = new Redis({
    url: UPSTASH_REDIS_REST_URL,
    token: UPSTASH_REDIS_REST_TOKEN,
  });

  const runtime = createRxdzApp({
    redis,
    tiktokUsername: TIKTOK_USERNAME,
    rxdzApiKey: RXDZ_API_KEY,
    rxdzAdminPassword: RXDZ_ADMIN_PASSWORD,
    rxdzSessionSecret: RXDZ_SESSION_SECRET,
    frontendOrigin: RXDZ_FRONTEND_ORIGIN,
    audioDir: RXDZ_AUDIO_DIR,
    autoConnectTikTok: true,
  });

  const server = runtime.app.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`RXDZ worker API listening on port ${PORT}`);
  });

  runtime.startTikTokLoop().catch((error) => {
    console.error("Connection manager error:", error);
  });

  async function shutdown() {
    console.log("Shutting down RXDZ worker...");
    await runtime.stop();
    server.close(() => process.exit(0));
  }

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
