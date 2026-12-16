const API = "https://rxdz-live-production-cf2fe2b0.up.railway.app";
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const NAME_RE = /^[A-Za-z0-9_]{3,20}$/;
// UI preferences only. Passwords and tokens are never written to storage.
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const T = {
ar: {welcome:"مركز التحكم",password:"كلمة مرور الإدارة",login:"دخول",logout:"تسجيل الخروج",characters:"الشخصيات",events:"الأحداث",dj:"DJ",monitor:"المراقبة",settings:"الإعدادات",
automatic:"تلقائي",manual:"يدوي",hideExisting:"إخفاء الشخصيات الحالية أثناء الوضع اليدوي",hold:"الاحتفاظ بعد العقوبة",holdHint:"تبقى الشخصية بجانب الخط ولا تُحذف، والطابور يستمر",
all:"الكل",line:"في الخريطة",waiting:"منتظرة",held:"محتفظ بها",parked:"مخفية مؤقتاً",redis:"طابور TikTok",demoState:"Demo",picked:"للتحكم اليدوي",frozen:"مجمدة",hiddenState:"مخفية",
selectAll:"تحديد الكل",selectNone:"إلغاء التحديد",selected:"محددة",addName:"اسم Roblox للوضع اليدوي",add:"إضافة",admit:"إدخال إلى الخريطة",admitN:"إدخال {n} إلى الخريطة",
noChars:"لا توجد شخصيات هنا.",loading:"جارٍ التحميل…",show:"إظهار",hide:"إخفاء",freeze:"تجميد",unfreeze:"تحرير",more:"المزيد",scan:"مسح",confetti:"Confetti",remove:"حذف",release:"Release",continue:"Continue",
confirmRemove:"حذف {name} من الخريطة؟",confirmRemoveAll:"حذف كل الشخصيات المحتفظ بها؟",
target:"الهدف",everyone:"كل الشخصيات",selectedChars:"الشخصيات المحددة",torch:"كشاف فوهة السلاح",brightness:"الشدة",range:"المدى",angle:"زاوية الانتشار",beamWidth:"عرض الشعاع",flashDuration:"مدة الوميض (ث)",flash:"وميض",on:"تشغيل",off:"إيقاف",
lighting:"إضاءة الخريطة",lightingDesc:"تشغيل أو إطفاء كل أنوار المنشأة.",horror:"وضع الرعب",horrorDesc:"إضاءة حمراء وضباب. الإيقاف يعيد الإضاءة السابقة.",restoreLight:"الإضاءة الطبيعية",
spotlight:"Spotlight الشخصية",spotlightDesc:"ضوء ثابت على الهدف حتى توقفه.",effects:"مؤثرات",effectsDesc:"مؤثر قصير على الهدف.",scanTest:"المسح والتقييم",scanDesc:"تجربة المسح، أو تثبيت تقييم لشخصية محددة.",rating:"التقييم",run:"تشغيل",applyRating:"تطبيق التقييم",
punishment:"بعد العقوبة",punishmentDesc:"للشخصيات المحتفظ بها: إعادة للخط، أو إطلاق، أو حذف.",freezeEvent:"تجميد الشخصيات",freezeDesc:"تجميد الشخصية الأمامية يوقف دورها حتى تحررها.",door:"الباب",open:"فتح",close:"إغلاق",audioEvents:"صوت داخل Roblox",play:"تشغيل",stop:"إيقاف",
noTrack:"لا يوجد مقطع",volume:"الصوت",fadeSeconds:"مدة Fade (ث)",shuffle:"انتقال عشوائي",duck:"خفض الموسيقى",duckHint:"فعّله أثناء رسالة صوتية ثم أوقفه لترجع",audioHere:"الموسيقى تُسمع من هذا المتصفح، والرقصة تعمل داخل Roblox.",
library:"المكتبة",addDance:"إضافة رقصة",danceName:"اسم الرقصة",animationId:"رقم Animation",audioFile:"ملف صوتي (حتى 25MB)",startSec:"البداية (ث)",endSec:"النهاية (0 = كامل)",robloxAnim:"حركة مباشرة بالرقم",robloxVolumes:"مستويات الصوت داخل Roblox",emptyLibrary:"المكتبة فارغة.",playing:"يعمل",paused:"متوقف",audioFailed:"تعذر تشغيل الملف الصوتي",
confirmDeleteDance:"حذف «{name}» من المكتبة؟",needDance:"أدخل الاسم ورقم الحركة وملفاً أو رابط HTTPS.",pickTrack:"أضف رقصة إلى المكتبة أولاً.",
refresh:"تحديث",reconnectTikTok:"إعادة اتصال TikTok",disconnectTikTok:"فصل TikTok",confirmDisconnect:"فصل اتصال TikTok؟",commands:"آخر الأوامر",tiktokEvents:"أحداث TikTok",clearQueue:"مسح طابور TikTok",confirmClear:"سيُحذف كل المشاهدين من الطابور. متابعة؟",noCommands:"لا توجد أوامر.",noEvents:"لا توجد أحداث.",cancel:"إلغاء",
server:"Railway",roblox:"Roblox",tiktok:"TikTok",latency:"زمن الاستجابة",inMap:"في الخريطة",waitingCount:"منتظرون",queueCount:"طابور TikTok",djState:"DJ",failedCount:"أوامر فاشلة",lastContact:"آخر اتصال",
admission:"دخول الشخصيات",batchSize:"حجم الدفعة",waitSeconds:"مدة الانتظار (ث)",apply:"تطبيق",pause:"إيقاف الإدخال",resume:"استئناف",demo:"Demo",demoEnabled:"إدخال Demo تلقائياً",demoNames:"الأسماء (اسم في كل سطر)",focusedUser:"اللاعب المميز",save:"حفظ",playerRating:"تقييم لاعب",ratingPh:"0–100 (فارغ للحذف)",ratingCount:"{n} تقييم محفوظ",
profiles:"المشاهد المحفوظة",profilesHint:"يحفظ قيم الكشاف والإضاءة والصوت على هذا الجهاز.",profileName:"اسم المشهد",saveScene:"حفظ المشهد",restore:"استعادة",del:"حذف",resetDefaults:"القيم الافتراضية",restored:"تمت استعادة القيم. اضغط تشغيل لإرسالها.",
waitingAck:"ننتظر تأكيد Roblox…",done:"تم التنفيذ داخل Roblox",failed:"فشل",expired:"انتهت صلاحية الأمر",cancelled:"أُلغي الأمر",noReply:"لم يصل رد من Roblox بعد. راجع المراقبة.",busy:"هذا الأمر قيد التنفيذ",needLive:"اختر شخصية موجودة في الخريطة.",needOne:"اختر شخصية واحدة.",needPick:"حدد من 1 إلى 4 شخصيات.",needManual:"فعّل الوضع اليدوي أولاً.",saved:"تم الحفظ",badName:"اسم Roblox غير صالح (3–20: أحرف إنجليزية، أرقام، _)",
offline:"تعذر الاتصال بـ Railway.",bridgeDown:"جسر Roblox غير متصل. افتح اللعبة وانتظر بضع ثوانٍ.",wrongPassword:"كلمة المرور غير صحيحة.",updated:"آخر تحديث"},
en: {welcome:"Control Center",password:"Admin password",login:"Sign in",logout:"Sign out",characters:"Characters",events:"Events",dj:"DJ",monitor:"Monitor",settings:"Settings",
automatic:"Automatic",manual:"Manual",hideExisting:"Hide current characters during manual mode",hold:"Hold after punishment",holdHint:"Character stays beside the line, the queue keeps moving",
all:"All",line:"In map",waiting:"Waiting",held:"Held",parked:"Parked",redis:"TikTok queue",demoState:"Demo",picked:"Manual",frozen:"Frozen",hiddenState:"Hidden",
selectAll:"Select all",selectNone:"Clear",selected:"selected",addName:"Roblox name for manual mode",add:"Add",admit:"Send into map",admitN:"Send {n} into map",
noChars:"No characters here.",loading:"Loading…",show:"Show",hide:"Hide",freeze:"Freeze",unfreeze:"Unfreeze",more:"More",scan:"Scan",confetti:"Confetti",remove:"Remove",release:"Release",continue:"Continue",
confirmRemove:"Remove {name} from the map?",confirmRemoveAll:"Remove all held characters?",
target:"Target",everyone:"All characters",selectedChars:"Selected characters",torch:"Muzzle flashlight",brightness:"Brightness",range:"Range",angle:"Angle",beamWidth:"Beam width",flashDuration:"Flash duration (s)",flash:"Flash",on:"On",off:"Off",
lighting:"Map lights",lightingDesc:"Turn all facility lights on or off.",horror:"Horror mode",horrorDesc:"Red light and fog. Turning it off restores the previous lighting.",restoreLight:"Natural light",
spotlight:"Character spotlight",spotlightDesc:"A steady light on the target until you turn it off.",effects:"Effects",effectsDesc:"A short effect on the target.",scanTest:"Scan and rating",scanDesc:"Test the scan, or set a rating for one character.",rating:"Rating",run:"Run",applyRating:"Apply rating",
punishment:"After punishment",punishmentDesc:"For held characters: back to the line, release, or remove.",freezeEvent:"Character freeze",freezeDesc:"Freezing the front character pauses their turn until you unfreeze.",door:"Door",open:"Open",close:"Close",audioEvents:"Sound in Roblox",play:"Play",stop:"Stop",
noTrack:"No track",volume:"Volume",fadeSeconds:"Fade (s)",shuffle:"Shuffle",duck:"Duck music",duckHint:"Turn on during a voice message, off to restore",audioHere:"Music plays in this browser; the dance plays in Roblox.",
library:"Library",addDance:"Add a dance",danceName:"Dance name",animationId:"Animation ID",audioFile:"Audio file (max 25MB)",startSec:"Start (s)",endSec:"End (0 = full)",robloxAnim:"Play animation by ID",robloxVolumes:"Roblox volume groups",emptyLibrary:"Library is empty.",playing:"Playing",paused:"Stopped",audioFailed:"Could not play the audio file",
confirmDeleteDance:"Delete “{name}” from the library?",needDance:"Enter a name, an animation ID and a file or HTTPS link.",pickTrack:"Add a dance to the library first.",
refresh:"Refresh",reconnectTikTok:"Reconnect TikTok",disconnectTikTok:"Disconnect TikTok",confirmDisconnect:"Disconnect TikTok?",commands:"Recent commands",tiktokEvents:"TikTok events",clearQueue:"Clear TikTok queue",confirmClear:"This deletes every viewer in the queue. Continue?",noCommands:"No commands.",noEvents:"No events.",cancel:"Cancel",
server:"Railway",roblox:"Roblox",tiktok:"TikTok",latency:"Latency",inMap:"In map",waitingCount:"Waiting",queueCount:"TikTok queue",djState:"DJ",failedCount:"Failed commands",lastContact:"Last contact",
admission:"Admission",batchSize:"Batch size",waitSeconds:"Wait time (s)",apply:"Apply",pause:"Pause admission",resume:"Resume",demo:"Demo",demoEnabled:"Add Demo characters automatically",demoNames:"Names (one per line)",focusedUser:"Focused player",save:"Save",playerRating:"Player rating",ratingPh:"0–100 (empty to delete)",ratingCount:"{n} saved ratings",
profiles:"Saved scenes",profilesHint:"Saves flashlight, light and volume values on this device.",profileName:"Scene name",saveScene:"Save scene",restore:"Restore",del:"Delete",resetDefaults:"Reset to defaults",restored:"Values restored. Press On to send them.",
waitingAck:"Waiting for Roblox to confirm…",done:"Done in Roblox",failed:"Failed",expired:"Command expired",cancelled:"Command cancelled",noReply:"No reply from Roblox yet. Check Monitor.",busy:"This command is still running",needLive:"Pick a character that is in the map.",needOne:"Pick one character.",needPick:"Select 1 to 4 characters.",needManual:"Turn on manual mode first.",saved:"Saved",badName:"Invalid Roblox name (3–20: letters, digits, _)",
offline:"Cannot reach Railway.",bridgeDown:"Roblox bridge is offline. Open the game and wait a few seconds.",wrongPassword:"Wrong password.",updated:"Updated"},
};
let lang = store.get("rxdz-lang", "ar") === "en" ? "en" : "ar";
const t = (k, v = {}) => (T[lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x]);

let token = "";
let S = { roster: [], game: null, online: false, queue: [], demo: {names: [], ratings: {}}, status: null, commands: [], results: [], events: [], dj: [], latency: null, serverOk: false, loaded: false };
let filter = "all", selected = new Set(), expanded = null, customNames = [], timer = null, refreshing = false;
const locks = new Set();

function toast(msg, kind = "") {
  const d = document.createElement("div");
  d.className = "toast " + kind; d.textContent = msg;
  $("toasts").append(d);
  while ($("toasts").children.length > 3) $("toasts").firstChild.remove();
  setTimeout(() => d.remove(), kind === "bad" ? 6000 : 3500);
}

async function api(path, { method = "GET", body, raw = false, contentType } = {}) {
  const headers = {};
  if (!raw) headers["Content-Type"] = "application/json";
  if (contentType) headers["Content-Type"] = contentType;
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(API + path, { method, headers, credentials: "include", body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  let data = {}; try { data = await res.json(); } catch {}
  if (!res.ok) { const e = new Error(data.detail || data.error || "http_" + res.status); e.status = res.status; throw e; }
  return data;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// Success is shown only after Roblox acknowledges the command.
async function cmd(type, payload = {}) {
  const key = type + JSON.stringify(payload);
  if (locks.has(key)) { toast(t("busy"), "wait"); return false; }
  locks.add(key);
  try {
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");
    const d = await api("/api/admin/roblox/commands", { method: "POST", body: { type, payload, requestId } });
    const id = d.command?.id;
    toast(t("waitingAck"), "wait");
    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const s = await api("/api/admin/roblox/commands?limit=30");
      S.commands = s.commands || []; S.results = s.results || []; renderMonitor();
      const r = S.results.find(x => x.commandId === id);
      if (!r) continue;
      if (r.status === "completed") { toast(t("done") + (r.message ? " · " + r.message : ""), "ok"); loadRoster().catch(() => {}); return true; }
      toast(r.status === "failed" ? t("failed") + ": " + (r.message || type) : t(r.status), "bad");
      return false;
    }
    toast(t("noReply"), "bad"); return false;
  } catch (e) {
    if (e.status === 401) signedOut(); else toast(t("failed") + ": " + e.message, "bad");
    return false;
  } finally { locks.delete(key); }
}

function characters() {
  const out = new Map();
  const put = (name, row) => { const k = name.toLowerCase(); if (!out.has(k)) out.set(k, { key: k, username: name, ...row }); };
  S.roster.forEach(c => put(c.username, { displayName: c.displayName, state: c.state || "line", source: c.source || "tiktok", frozen: c.frozen, hidden: c.hidden, spotlight: c.spotlight }));
  S.queue.forEach(q => q.roblox && put(q.roblox, { displayName: q.roblox, state: "redis", source: "tiktok", tiktok: q.tiktok }));
  customNames.forEach(n => put(n, { displayName: n, state: "picked", source: "manual" }));
  (S.demo.names || []).forEach(n => put(n, { displayName: n, state: "demoState", source: "demo" }));
  return [...out.values()];
}

function renderChars() {
  const list = characters();
  const keys = new Set(list.map(c => c.key));
  selected.forEach(k => keys.has(k) || selected.delete(k));
  const groups = ["all", "line", "waiting", "held", "parked", "redis", "demoState", "picked"];
  $("filters").innerHTML = groups.map(g => {
    const n = g === "all" ? list.length : list.filter(c => c.state === g).length;
    if (!n && ["parked", "picked"].includes(g)) return "";
    return `<button data-filter="${g}" class="${g === filter ? "on" : ""}">${t(g)}<b>${n}</b></button>`;
  }).join("");
  const shown = list.filter(c => filter === "all" || c.state === filter);
  const root = $("charList");
  if (!S.loaded) root.innerHTML = `<div class="loading">${t("loading")}</div>`;
  else if (!shown.length) root.innerHTML = `<div class="empty">${t("noChars")}</div>`;
  else root.innerHTML = shown.map(c => {
    const inMap = c.state === "line", held = c.state === "held";
    const b = (act, icon, label, on = false, enabled = inMap || held) => `<button class="btn${on ? " act" : ""}" data-act="${act}" title="${t(label)}" aria-label="${t(label)}" ${enabled ? "" : "disabled"}>${icon}</button>`;
    let extra = "";
    if (held) extra = `<div class="acts"><button class="btn txt" data-act="continue">${t("continue")}</button><button class="btn txt primary" data-act="release">${t("release")}</button><button class="btn txt danger" data-act="heldRemove">${t("remove")}</button></div>`;
    else if (expanded === c.key) extra = `<div class="more"><button class="btn small" data-act="scan" ${inMap ? "" : "disabled"}>📟 ${t("scan")}</button><button class="btn small" data-act="confetti" ${inMap ? "" : "disabled"}>🎆 ${t("confetti")}</button><button class="btn small danger" data-act="remove" ${["line", "waiting", "parked"].includes(c.state) ? "" : "disabled"}>🗑 ${t("remove")}</button></div>`;
    const sub = [c.displayName && c.displayName !== c.username ? "@" + c.username : "", c.source === "demo" ? "Demo" : c.source === "manual" ? "Manual" : "TikTok" + (c.tiktok ? " @" + c.tiktok : ""), c.frozen && !held ? t("frozen") : "", c.hidden ? t("hiddenState") : ""].filter(Boolean).join(" · ");
    return `<article class="char${selected.has(c.key) ? " sel" : ""}" data-key="${esc(c.key)}">
      <div class="head"><input type="checkbox" data-act="select" ${selected.has(c.key) ? "checked" : ""}>
        <div class="who"><b>${esc(c.displayName || c.username)}</b><small>${esc(sub)}</small></div>
        <span class="tag ${c.frozen && inMap ? "frozen" : c.state}">${t(c.frozen && inMap ? "frozen" : c.state)}</span></div>
      <div class="acts">${b("vis", c.hidden ? "👁" : "🙈", c.hidden ? "show" : "hide", c.hidden)}${b("freeze", c.frozen && !held ? "▶️" : "❄️", c.frozen ? "unfreeze" : "freeze", c.frozen && !held, inMap)}${b("light", "🔦", "spotlight", c.spotlight)}${b("more", "⋯", "more", expanded === c.key, true)}</div>${extra}
    </article>`;
  }).join("");
  $("selCount").textContent = selected.size ? selected.size + " " + t("selected") : "";
  $("bulk").classList.toggle("hidden", !selected.size);
  if (selected.size) {
    const names = list.filter(c => selected.has(c.key)).map(c => c.username);
    $("bulkPreview").textContent = names.join(" · ");
    $("admitBtn").textContent = t("admitN", { n: names.length });
    $("admitBtn").classList.toggle("hidden", !S.game?.manual);
  }
  const manual = !!S.game?.manual;
  document.querySelectorAll("#modeSeg button").forEach(x => x.classList.toggle("on", (x.dataset.mode === "manual") === manual));
  if (!$("holdSwitch").disabled) $("holdSwitch").checked = !!S.game?.hold;
  renderTargets();
}

function renderTargets() {
  const sel = $("eventTarget"), cur = sel.value;
  const opts = [["all", t("everyone")], ["@selected", t("selectedChars") + (selected.size ? ` (${selected.size})` : "")], ...S.roster.filter(c => ["line", "held"].includes(c.state || "line")).map(c => [c.username, c.displayName || c.username])];
  if (document.activeElement === sel) return;
  sel.innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join("");
  if (opts.some(o => o[0] === cur)) sel.value = cur;
}

function targets() {
  const v = $("eventTarget").value || "all";
  if (v !== "@selected") return [v];
  const list = characters().filter(c => selected.has(c.key) && ["line", "held"].includes(c.state)).map(c => c.username);
  if (!list.length) toast(t("needLive"), "bad");
  return list;
}
async function each(names, fn) { await Promise.all(names.map(fn)); }

async function charAction(c, act) {
  const target = c.username;
  switch (act) {
    case "select": selected.has(c.key) ? selected.delete(c.key) : selected.add(c.key); return renderChars();
    case "more": expanded = expanded === c.key ? null : c.key; return renderChars();
    case "vis": return cmd("character.visibility", { target, visible: !!c.hidden });
    case "freeze": return cmd("character.freeze", { target, frozen: !c.frozen });
    case "light": return cmd("character.spotlight", { target, enabled: !c.spotlight, brightness: +$("sBrightness").value, range: +$("sRange").value });
    case "scan": return cmd("scanner.test", { target, rating: +$("scanRating").value });
    case "confetti": return cmd("effect.trigger", { effect: "confetti", target });
    case "continue": case "release": return cmd("hold.action", { target, action: act });
    case "heldRemove": return confirm(t("confirmRemove", { name: target })) && cmd("hold.action", { target, action: "remove" });
    case "remove": return confirm(t("confirmRemove", { name: target })) && cmd("character.remove", { target });
  }
}

const torch = () => ({ brightness: +$("tBrightness").value, range: +$("tRange").value, angle: +$("tAngle").value, width: +$("tWidth").value });
const EV = {
  torchOn: () => cmd("torch.set", { enabled: true, ...torch(), duration: 0 }),
  torchFlash: () => cmd("torch.set", { enabled: true, ...torch(), duration: +$("tDuration").value }),
  torchOff: () => cmd("torch.set", { enabled: false, ...torch(), duration: 0 }),
  lightsOn: () => cmd("lights.set", { enabled: true }), lightsOff: () => cmd("lights.set", { enabled: false }),
  horrorOn: () => cmd("horror.set", { enabled: true }), horrorOff: () => cmd("horror.set", { enabled: false }),
  doorOpen: () => cmd("door.set", { open: true }), doorClose: () => cmd("door.set", { open: false }),
  sfx: () => cmd("audio.play", { key: $("sfxKey").value, volume: 1 }),
  spotOn: () => each(targets(), target => cmd("character.spotlight", { target, enabled: true, brightness: +$("sBrightness").value, range: +$("sRange").value })),
  spotOff: () => each(targets(), target => cmd("character.spotlight", { target, enabled: false })),
  fxScan: () => each(targets(), target => cmd("effect.trigger", { effect: "scan", target })),
  fxSpotlight: () => each(targets(), target => cmd("effect.trigger", { effect: "spotlight", target })),
  fxConfetti: () => each(targets(), target => cmd("effect.trigger", { effect: "confetti", target })),
  freezeOn: () => each(targets(), target => cmd("character.freeze", { target, frozen: true })),
  freezeOff: () => each(targets(), target => cmd("character.freeze", { target, frozen: false })),
  scan: () => each(targets(), target => cmd("scanner.test", { target, rating: +$("scanRating").value })),
  rate: () => { const v = $("eventTarget").value; if (v === "all" || v === "@selected") return toast(t("needOne"), "bad"); return cmd("character.rating", { target: v, rating: +$("scanRating").value }); },
  heldContinue: () => each(targets(), target => cmd("hold.action", { target, action: "continue" })),
  heldRelease: () => each(targets(), target => cmd("hold.action", { target, action: "release" })),
  heldRemove: () => { const l = targets(); if (l.length && confirm(l[0] === "all" ? t("confirmRemoveAll") : t("confirmRemove", { name: l.join(", ") }))) return each(l, target => cmd("hold.action", { target, action: "remove" })); },
};

async function bulk(kind) {
  const list = characters().filter(c => selected.has(c.key));
  if (kind === "admit") {
    if (!S.game?.manual) return toast(t("needManual"), "bad");
    if (list.length < 1 || list.length > 4) return toast(t("needPick"), "bad");
    if (await cmd("manual.admit", { usernames: list.map(c => c.username) })) { selected.clear(); renderChars(); }
    return;
  }
  const live = list.filter(c => ["line", "held"].includes(c.state)).map(c => c.username);
  if (!live.length) return toast(t("needLive"), "bad");
  const make = {
    hide: target => cmd("character.visibility", { target, visible: false }),
    show: target => cmd("character.visibility", { target, visible: true }),
    freeze: target => cmd("character.freeze", { target, frozen: true }),
    unfreeze: target => cmd("character.freeze", { target, frozen: false }),
    light: target => cmd("character.spotlight", { target, enabled: true, brightness: +$("sBrightness").value, range: +$("sRange").value }),
    lightoff: target => cmd("character.spotlight", { target, enabled: false }),
  }[kind];
  await each(live, make);
}

function renderChips() {
  const tk = S.status?.tiktok?.state;
  const chip = (label, cls) => `<span class="chip ${cls}"><i></i>${label}</span>`;
  $("chips").innerHTML = token || S.loaded ? chip(t("server"), S.serverOk ? "ok" : "bad") + chip(t("roblox"), S.online ? "ok" : "bad") + chip(t("tiktok"), tk === "connected" ? "ok" : ["connecting", "offline"].includes(tk) ? "warn" : "bad") : "";
  const al = !S.loaded ? "" : !S.serverOk ? t("offline") : !S.online ? t("bridgeDown") : "";
  $("alert").textContent = al; $("alert").classList.toggle("hidden", !al);
}

function renderMonitor() {
  const stat = (k, v) => `<div class="stat"><small>${t(k)}</small><b>${esc(v ?? "—")}</b></div>`;
  const count = (s) => S.roster.filter(c => (c.state || "line") === s).length;
  $("stats").innerHTML = stat("server", S.serverOk ? "✓" : "✕") + stat("roblox", S.online ? "✓" : "✕") + stat("tiktok", S.status?.tiktok?.state) + stat("latency", S.latency != null ? S.latency + " ms" : null) +
    stat("inMap", count("line")) + stat("waitingCount", count("waiting")) + stat("queueCount", S.status?.queue?.count) + stat("djState", S.status?.dj ? t(S.status.dj.playing ? "playing" : "paused") : null) +
    stat("held", count("held")) + stat("failedCount", S.results.filter(r => ["failed", "expired"].includes(r.status)).length) + stat("lastContact", S.updatedAt ? new Date(S.updatedAt).toLocaleTimeString(lang) : null);
  const rows = [...S.commands.map(c => ({ id: c.id, type: c.type, status: c.state || "queued", message: "", at: c.createdAt })), ...S.results.map(r => ({ id: r.commandId, type: r.type, status: r.status, message: r.message, at: r.completedAt }))].slice(0, 40);
  $("cmdList").innerHTML = rows.length ? rows.map(r => `<div class="item"><div><b dir="ltr">${esc(r.type || r.id)}</b><small>${esc(r.at ? new Date(r.at).toLocaleTimeString(lang) : "")} ${esc(r.message || "")}</small></div><span class="st ${esc(r.status)}">${esc(r.status)}</span>${r.status === "queued" ? `<button class="btn small" data-cancel="${esc(r.id)}">${t("cancel")}</button>` : ""}</div>`).join("") : `<div class="empty">${t("noCommands")}</div>`;
  $("eventList").innerHTML = S.events.length ? S.events.slice(0, 15).map(e => `<div class="item"><div><b>${esc(e.tiktok)}</b><small>${esc(e.comment || e.status)}</small></div><span class="st">${esc(e.status)}</span></div>`).join("") : `<div class="empty">${t("noEvents")}</div>`;
}

async function loadRoster() {
  const d = await api("/api/admin/roblox/characters");
  S.online = !!d.online; S.roster = d.characters || []; S.game = d.game || null; S.updatedAt = d.updatedAt;
  renderChars(); renderChips();
}
async function refresh() {
  if (refreshing || document.hidden) return;
  refreshing = true;
  const t0 = performance.now();
  try {
    const rs = await Promise.allSettled([
      api("/api/admin/status").then(d => { S.status = d; S.serverOk = true; S.latency = Math.round(performance.now() - t0); }),
      api("/api/admin/queue?limit=50").then(d => { S.queue = d.viewers || []; }),
      api("/api/admin/events?limit=30").then(d => { S.events = d.events || []; }),
      api("/api/admin/roblox/commands?limit=30").then(d => { S.commands = d.commands || []; S.results = d.results || []; }),
      loadRoster(),
    ]);
    if (rs.some(r => r.status === "rejected" && r.reason.status === 401)) return signedOut();
    if (rs[0].status === "rejected") S.serverOk = false;
    S.loaded = true;
    $("lastUpdate").textContent = t("updated") + " " + new Date().toLocaleTimeString(lang);
    renderChars(); renderMonitor(); renderChips();
  } finally { refreshing = false; }
}

/* ---------- DJ: music in this browser, dance in Roblox ---------- */
const player = $("player");
let track = -1, fadeTimer = null, djLoaded = false;
const baseVolume = () => ($("djVolume").value / 100) * ($("duck").checked ? 0.2 : 1);
function fadeTo(to, seconds, done) {
  clearInterval(fadeTimer);
  const from = player.volume, start = Date.now();
  if (seconds <= 0) { player.volume = to; done && done(); return; }
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (Date.now() - start) / (seconds * 1000));
    player.volume = from + (to - from) * k;
    if (k >= 1) { clearInterval(fadeTimer); done && done(); }
  }, 50);
}
function renderDJ() {
  $("djList").innerHTML = S.dj.length ? S.dj.map((x, i) => `<div class="item"><div><b>${esc(x.name)}</b><small dir="ltr">${esc(x.animationId)} · ${esc(x.audioName || x.audioFile || x.audioUrl)}</small></div><button class="btn small primary" data-play="${i}">▶</button><button class="btn small danger" data-del="${i}">✕</button></div>`).join("") : `<div class="empty">${t("emptyLibrary")}</div>`;
  $("trackName").textContent = S.dj[track]?.name || t("noTrack");
  $("trackState").textContent = track >= 0 && !player.paused ? t("playing") : t("paused");
  $("playBtn").textContent = player.paused ? "▶" : "⏸";
}
async function loadDJ() {
  const d = await api("/api/admin/dj");
  S.dj = d.items || [];
  if (!djLoaded) { $("djVolume").value = Math.round((d.control?.volume ?? .85) * 100); syncOutputs(); djLoaded = true; }
  renderDJ();
}
let djBusy = false;
async function playTrack(i) {
  if (djBusy) return toast(t("busy"), "wait");
  if (!S.dj.length) return toast(t("pickTrack"), "bad");
  djBusy = true;
  track = (i + S.dj.length) % S.dj.length;
  const x = S.dj[track];
  player.src = x.audioFile ? API + "/media/" + encodeURIComponent(x.audioFile) : x.audioUrl;
  player.volume = 0;
  const started = player.play().then(() => { player.currentTime = x.startSeconds || 0; fadeTo(baseVolume(), +$("djFade").value); }).catch(() => toast(t("audioFailed"), "bad"));
  try { await api("/api/admin/dj/control", { method: "PUT", body: { playing: true, activeId: x.id, action: "play" } }); }
  catch (e) { toast(t("failed") + ": " + e.message, "bad"); }
  await started; djBusy = false; renderDJ();
}
function nextTrack(step = 1) {
  if ($("shuffle").checked && S.dj.length > 1) { let n; do { n = Math.floor(Math.random() * S.dj.length); } while (n === track); return playTrack(n); }
  playTrack(track + step);
}
async function stopTrack() {
  fadeTo(0, +$("djFade").value, () => { player.pause(); renderDJ(); });
  try { await api("/api/admin/dj/control", { method: "PUT", body: { playing: false, activeId: null, action: "stop" } }); } catch (e) { toast(t("failed") + ": " + e.message, "bad"); }
}
player.addEventListener("ended", () => nextTrack());
player.addEventListener("timeupdate", () => { const x = S.dj[track]; if (x && x.endSeconds > 0 && player.currentTime >= x.endSeconds && !djBusy) nextTrack(); });
["play", "pause"].forEach(e => player.addEventListener(e, renderDJ));
$("playBtn").onclick = () => { if (track < 0) return playTrack(0); if (player.paused) { player.play(); fadeTo(baseVolume(), 0.3); } else player.pause(); };
$("stopBtn").onclick = stopTrack;
$("nextBtn").onclick = () => nextTrack(1);
$("prevBtn").onclick = () => playTrack(track - 1);
$("duck").onchange = () => fadeTo(baseVolume(), 0.6);
let volTimer;
$("djVolume").oninput = () => {
  if (!player.paused) { clearInterval(fadeTimer); player.volume = baseVolume(); }
  clearTimeout(volTimer);
  volTimer = setTimeout(() => api("/api/admin/dj/volume", { method: "PUT", body: { volumePercent: +$("djVolume").value } }).catch(e => toast(e.message, "bad")), 350);
};
$("djList").onclick = async (e) => {
  const p = e.target.closest("[data-play]"), d = e.target.closest("[data-del]");
  if (p) return playTrack(+p.dataset.play);
  if (!d) return;
  const item = S.dj[+d.dataset.del];
  if (!confirm(t("confirmDeleteDance", { name: item.name }))) return;
  try {
    const next = S.dj.filter(x => x !== item);
    await api("/api/admin/dj", { method: "PUT", body: { items: next } });
    if (item.audioFile) await api("/api/admin/dj/audio/" + encodeURIComponent(item.audioFile), { method: "DELETE" }).catch(() => {});
    S.dj = next; track = -1; renderDJ();
  } catch (err) { toast(t("failed") + ": " + err.message, "bad"); }
};
$("addDance").onclick = async () => {
  const name = $("danceName").value.trim(), animationId = $("animationId").value.trim(), file = $("danceAudio").files[0], audioUrl = $("danceAudioUrl").value.trim();
  if (!name || !animationId || (!file && !/^https:\/\//i.test(audioUrl))) return toast(t("needDance"), "bad");
  $("addDance").disabled = true;
  try {
    let audioFile = "", audioName = "";
    if (file) { const up = await api("/api/admin/dj/upload", { method: "POST", body: file, raw: true, contentType: file.type || "application/octet-stream" }); audioFile = up.filename; audioName = file.name; }
    const next = [...S.dj, { id: crypto.randomUUID(), name, animationId, audioName, audioFile, audioUrl, startSeconds: +$("startSeconds").value || 0, endSeconds: +$("endSeconds").value || 0 }];
    await api("/api/admin/dj", { method: "PUT", body: { items: next } });
    ["danceName", "animationId", "danceAudio", "danceAudioUrl"].forEach(id => $(id).value = "");
    toast(t("saved"), "ok"); await loadDJ();
  } catch (e) { toast(t("failed") + ": " + e.message, "bad"); }
  finally { $("addDance").disabled = false; }
};
$("animPlay").onclick = () => cmd("dj.play", { animationId: $("robloxAnim").value.trim() });
$("animStop").onclick = () => cmd("dj.stop");
document.querySelectorAll("[data-group]").forEach(r => r.onchange = () => cmd("audio.groupVolume", { group: r.dataset.group, volume: r.value / 100 }));

/* ---------- settings ---------- */
async function loadDemo() {
  S.demo = await api("/api/admin/config");
  $("demoEnabled").checked = !!S.demo.enabled;
  $("demoNames").value = (S.demo.names || []).join("\n");
  $("focusedUser").value = S.demo.focusedUser || "";
  $("ratingSummary").textContent = t("ratingCount", { n: Object.keys(S.demo.ratings || {}).length });
  renderChars();
}
$("saveDemo").onclick = async () => {
  const names = $("demoNames").value.split(/[\n,]+/).map(x => x.trim()).filter(Boolean), focused = $("focusedUser").value.trim();
  if (!names.length || names.some(x => !NAME_RE.test(x)) || (focused && !NAME_RE.test(focused))) return toast(t("badName"), "bad");
  try { const d = await api("/api/admin/config", { method: "PUT", body: { enabled: $("demoEnabled").checked, names, ratings: S.demo.ratings || {}, focusedUser: focused || null } }); S.demo = d.config; toast(t("saved"), "ok"); renderChars(); }
  catch (e) { toast(t("failed") + ": " + e.message, "bad"); }
};
$("saveRating").onclick = async () => {
  const target = $("ratingTarget").value.trim(), raw = $("ratingPercent").value;
  if (!NAME_RE.test(target)) return toast(t("badName"), "bad");
  try { const d = await api("/api/admin/demo/spotlight", { method: "PUT", body: { ratingTarget: target, ratingPercent: raw === "" ? null : +raw } }); S.demo.ratings = d.ratings || {}; $("ratingSummary").textContent = t("ratingCount", { n: Object.keys(S.demo.ratings).length }); toast(t("saved"), "ok"); }
  catch (e) { toast(t("failed") + ": " + e.message, "bad"); }
};
$("saveAdmission").onclick = () => cmd("admission.config", { batchSize: +$("batchSize").value, waitSeconds: +$("waitSeconds").value });
$("pauseBtn").onclick = () => cmd("admission.config", { paused: true });
$("resumeBtn").onclick = () => cmd("admission.config", { paused: false });

const SCENE = ["tBrightness", "tRange", "tAngle", "tWidth", "tDuration", "sBrightness", "sRange", "djVolume", "djFade", "batchSize", "waitSeconds"];
const DEFAULTS = Object.fromEntries(SCENE.map(id => [id, $(id).value]));
function applyValues(v) { SCENE.forEach(id => { if (v[id] !== undefined) $(id).value = v[id]; }); syncOutputs(); }
function renderProfiles() {
  const p = store.get("rxdz-profiles", {});
  $("profileList").innerHTML = Object.keys(p).map(n => `<div class="item"><div><b>${esc(n)}</b></div><button class="btn small" data-load="${esc(n)}">${t("restore")}</button><button class="btn small danger" data-drop="${esc(n)}">${t("del")}</button></div>`).join("");
}
$("profileForm").onsubmit = (e) => {
  e.preventDefault();
  const n = $("profileName").value.trim(); if (!n) return;
  const p = store.get("rxdz-profiles", {}); p[n] = Object.fromEntries(SCENE.map(id => [id, $(id).value]));
  store.set("rxdz-profiles", p); $("profileName").value = ""; renderProfiles(); toast(t("saved"), "ok");
};
$("profileList").onclick = (e) => {
  const p = store.get("rxdz-profiles", {}), l = e.target.closest("[data-load]"), d = e.target.closest("[data-drop]");
  if (l) { applyValues(p[l.dataset.load]); toast(t("restored"), "ok"); }
  if (d) { delete p[d.dataset.drop]; store.set("rxdz-profiles", p); renderProfiles(); }
};
$("resetPrefs").onclick = () => { applyValues(DEFAULTS); toast(t("restored"), "ok"); };

function syncOutputs() {
  document.querySelectorAll(".sl").forEach(l => { const i = l.querySelector("input[type=range]"), o = l.querySelector("output"); if (i && o) o.textContent = i.value; });
  const a = +$("tAngle").value, len = 30 + +$("tRange").value * 3.6, spread = Math.min(50, Math.tan(a * Math.PI / 360) * len / 2.2);
  const c = $("cone");
  c.style.width = len + "px";
  c.style.opacity = 0.15 + $("tBrightness").value / 12;
  c.style.clipPath = `polygon(0 46%, 100% ${50 - spread}%, 100% ${50 + spread}%, 0 54%)`;
  c.style.filter = `blur(${$("tWidth").value / 1.5}px)`;
}
document.addEventListener("input", (e) => { if (e.target.type === "range") syncOutputs(); });

/* ---------- navigation, modes, language, session ---------- */
$("nav").onclick = (e) => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  document.querySelectorAll("#nav button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll("[data-panel]").forEach(p => p.classList.toggle("hidden", p.dataset.panel !== b.dataset.tab));
};
$("modeSeg").onclick = (e) => {
  const b = e.target.closest("[data-mode]"); if (!b) return;
  const enabled = b.dataset.mode === "manual";
  if (enabled === !!S.game?.manual) return;
  cmd("manual.set", { enabled, hideExisting: enabled && $("hideExisting").checked });
};
$("holdSwitch").onchange = async () => {
  const s = $("holdSwitch"), want = s.checked;
  s.disabled = true;
  const ok = await cmd("hold.set", { enabled: want });
  s.disabled = false; s.checked = ok ? want : !!S.game?.hold;
};
$("filters").onclick = (e) => { const b = e.target.closest("[data-filter]"); if (b) { filter = b.dataset.filter; renderChars(); } };
$("charList").onclick = (e) => {
  const b = e.target.closest("[data-act]"), card = e.target.closest("[data-key]");
  if (!b || !card || b.disabled) return;
  const c = characters().find(x => x.key === card.dataset.key);
  if (c) charAction(c, b.dataset.act);
};
$("selectAll").onclick = () => { characters().filter(c => filter === "all" || c.state === filter).forEach(c => selected.add(c.key)); renderChars(); };
$("selectNone").onclick = () => { selected.clear(); renderChars(); };
$("addName").onsubmit = (e) => {
  e.preventDefault();
  const n = $("addNameInput").value.trim();
  if (!NAME_RE.test(n)) return toast(t("badName"), "bad");
  if (!customNames.some(x => x.toLowerCase() === n.toLowerCase())) customNames.push(n);
  selected.add(n.toLowerCase()); $("addNameInput").value = ""; renderChars();
};
$("bulk").onclick = (e) => { const b = e.target.closest("[data-bulk]"); if (b) bulk(b.dataset.bulk); };
document.querySelector('[data-panel="events"]').addEventListener("click", (e) => { const b = e.target.closest("[data-ev]"); if (b) EV[b.dataset.ev](); });
$("cmdList").onclick = async (e) => {
  const b = e.target.closest("[data-cancel]"); if (!b) return;
  try { await api("/api/admin/roblox/commands/" + encodeURIComponent(b.dataset.cancel), { method: "DELETE" }); toast(t("cancelled"), "ok"); refresh(); }
  catch (err) { toast(t("failed") + ": " + err.message, "bad"); }
};
$("refreshBtn").onclick = refresh;
$("reconnectBtn").onclick = async () => { try { await api("/api/admin/tiktok/reconnect", { method: "POST", body: {} }); toast("TikTok ↻", "ok"); refresh(); } catch (e) { toast(e.message, "bad"); } };
$("disconnectBtn").onclick = async () => { if (!confirm(t("confirmDisconnect"))) return; try { await api("/api/admin/tiktok/disconnect", { method: "POST", body: {} }); refresh(); } catch (e) { toast(e.message, "bad"); } };
$("clearQueue").onclick = async () => { if (!confirm(t("confirmClear"))) return; try { await api("/api/admin/queue", { method: "DELETE" }); toast("✓", "ok"); refresh(); } catch (e) { toast(e.message, "bad"); } };

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $("langBtn").textContent = lang === "ar" ? "EN" : "ع";
  document.querySelectorAll("[data-t]").forEach(el => { if (el.id !== "trackName") el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-ph]").forEach(el => el.placeholder = t(el.dataset.ph));
  renderChars(); renderMonitor(); renderChips(); renderDJ(); renderProfiles();
}
$("langBtn").onclick = () => { lang = lang === "ar" ? "en" : "ar"; store.set("rxdz-lang", lang); applyLang(); };

function signedOut() {
  token = ""; clearInterval(timer); timer = null;
  $("app").classList.add("hidden"); $("loginView").classList.remove("hidden"); $("chips").innerHTML = "";
}
function signedIn() {
  $("loginView").classList.add("hidden"); $("app").classList.remove("hidden");
  refresh(); loadDJ().catch(() => {}); loadDemo().catch(() => {});
  clearInterval(timer); timer = setInterval(refresh, 6000);
}
$("loginForm").onsubmit = async (e) => {
  e.preventDefault(); $("loginError").textContent = "";
  try {
    const d = await api("/api/admin/login", { method: "POST", body: { password: $("password").value } });
    token = d.token || ""; $("password").value = ""; signedIn();
  } catch (err) { $("loginError").textContent = err.message === "invalid_password" ? t("wrongPassword") : err.status ? err.message : t("offline"); }
};
$("logoutBtn").onclick = async () => { try { await api("/api/admin/logout", { method: "POST" }); } catch {} player.pause(); signedOut(); };

syncOutputs(); applyLang();
api("/api/admin/me").then(d => d.authenticated ? signedIn() : signedOut()).catch(signedOut);
