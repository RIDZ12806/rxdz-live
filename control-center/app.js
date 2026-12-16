const API = "https://rxdz-live-production-cf2fe2b0.up.railway.app";
let adminToken = "";
let djItems = [];
let demoConfig = { enabled: false, names: [], ratings: {}, focusedUser: null };
let liveCharacters = [];
let queuedViewers = [];
let selectedCharacter = null;
const manualAdmissions = new Set();
let refreshTimer = null;
const $ = (id) => document.getElementById(id);
const show = (id, yes=true) => $(id).classList.toggle("hidden", !yes);
const safe = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notice(message,error=false){$("notice").textContent=message;$("notice").classList.remove("hidden","error");if(error)$("notice").classList.add("error");}
function statePill(el,state){el.textContent=state||"غير معروف";el.className="pill "+(state==="connected"?"ok":(["connecting","offline"].includes(state)?"warn":state==="error"||state==="disconnected"?"bad":"muted"));}
async function api(path,{method="GET",body,auth=true,raw=false,contentType}={}){const headers={};if(!raw)headers["Content-Type"]="application/json";if(contentType)headers["Content-Type"]=contentType;if(adminToken&&auth)headers.Authorization="Bearer "+adminToken;const res=await fetch(API+path,{method,headers,credentials:"include",body:body===undefined?undefined:raw?body:JSON.stringify(body)});let data={};try{data=await res.json()}catch{}if(!res.ok){const e=new Error(data.error||("http_"+res.status+" · "+path));e.status=res.status;e.path=path;throw e}return data;}
function loginView(){show("loginView");show("dashboardView",false);show("logoutBtn",false);$("connection").textContent="غير متصل";$("connection").className="pill muted";if(refreshTimer)clearInterval(refreshTimer);}
function dashboardView(){show("loginView",false);show("dashboardView");show("logoutBtn");$("connection").textContent="متصل بالخادم";$("connection").className="pill ok";}
function renderQueue(items=[]){queuedViewers=items;const root=$("queueList");if(!items.length){root.className="list empty";root.textContent="قائمة الانتظار فارغة."; }else{root.className="list";root.innerHTML=items.map((x,i)=>'<button type="button" class="item picker-button" data-queue-user="'+safe(x.roblox||"")+'"><span><b>'+safe(x.roblox||"بدون اسم")+'</b><small>@'+safe(x.tiktok||"unknown")+'</small></span><span class="pill warn">انتظار · '+(i+1)+'</span></button>').join("");root.querySelectorAll("[data-queue-user]").forEach(b=>b.addEventListener("click",()=>selectCharacter(b.dataset.queueUser,b.dataset.queueUser,"waiting")));}renderCharacterHub();}
function renderEvents(items=[]){const root=$("eventsList");if(!items.length){root.className="list empty";root.textContent="لا توجد أحداث مسجلة.";return}root.className="list";root.innerHTML=items.slice(0,12).map(x=>'<div class="item"><div><b>'+safe(x.tiktok||"TikTok")+'</b><small>'+safe(x.comment||x.status||"event")+'</small></div><span class="pill '+(x.status==="queued"?"ok":"muted")+'">'+safe(x.status||"event")+'</span></div>').join("");}
async function loadStatus(){const d=await api("/api/admin/status");const t=d.tiktok||{};$("tiktokState").textContent=t.state||"—";$("tiktokUser").textContent="@"+(t.username||"—");$("queueCount").textContent=d.queue?.count??0;$("djCount").textContent=d.dj?.count??0;$("djState").textContent=d.dj?.playing?"يعمل الآن":"متوقف";$("demoState").textContent=d.demo?.enabled?"مفعّل":"متوقف";$("serverTime").textContent=d.serverTime?new Date(d.serverTime).toLocaleTimeString("ar",{hour:"2-digit",minute:"2-digit"}):"—";$("tiktokDetails").textContent=t.lastError?"آخر خطأ: "+t.lastError:"آخر تحديث: "+(t.lastEventAt?new Date(t.lastEventAt).toLocaleString("ar"):"لا توجد أحداث بعد");statePill($("liveBadge"),t.state);statePill($("djBadge"),d.dj?.playing?"connected":"disconnected");}
async function loadQueue(){const d=await api("/api/admin/queue?limit=50");renderQueue(d.viewers||[]);$("queueCount").textContent=(d.viewers||[]).length;}
async function loadEvents(){const d=await api("/api/admin/events?limit=30");renderEvents(d.events||[]);}
function renderDJ(){const root=$("djLibraryList");if(!djItems.length){root.className="list empty";root.textContent="لا توجد رقصات في المكتبة.";return}root.className="list";root.innerHTML=djItems.map((x,i)=>'<div class="item"><div><b>'+safe(x.name)+'</b><small>Animation: '+safe(x.animationId||"—")+' · '+safe(x.audioName||x.audioFile||"لا يوجد صوت")+'</small></div><button class="danger-outline compact" data-delete-dj="'+i+'">حذف</button></div>').join("");root.querySelectorAll("[data-delete-dj]").forEach(b=>b.addEventListener("click",()=>deleteDance(Number(b.dataset.deleteDj))));const sel=$("danceSelect"),current=sel.value;sel.innerHTML='<option value="">اختر رقصة</option>'+djItems.map(x=>'<option value="'+safe(x.id)+'">'+safe(x.name)+'</option>').join("");if(djItems.some(x=>x.id===current))sel.value=current;}
async function loadDJ(){const d=await api("/api/admin/dj");djItems=Array.isArray(d.items)?d.items:[];const c=d.control||{};$("volumeRange").value=Math.round((c.volume??.85)*100);$("volumeValue").textContent=$("volumeRange").value+"%";statePill($("djBadge"),c.playing?"connected":"disconnected");renderDJ();}
async function loadDemo(){demoConfig=await api("/api/admin/config");$("demoEnabled").checked=!!demoConfig.enabled;$("demoNames").value=(demoConfig.names||[]).join("\n");$("focusedUser").value=demoConfig.focusedUser||"";$("ratingTarget").value="";$("ratingPercent").value="";$("ratingSummary").textContent=Object.keys(demoConfig.ratings||{}).length+" لاعب لديه تقييم محفوظ.";renderCharacterHub();}
async function refreshAll(){
  const tasks=[loadStatus(),loadQueue(),loadEvents(),loadDJ(),loadDemo(),loadRobloxCommands()];
  const results=await Promise.allSettled(tasks);
  const failed=results.find(x=>x.status==="rejected");
  if(failed){
    const e=failed.reason;
    if(e.status===401){adminToken="";loginView();$("loginError").textContent="انتهت الجلسة. سجّل الدخول مجدداً.";return;}
    notice("تعذر تحديث بعض البيانات: "+e.message,true);
  }
  try{
    await loadRobloxRoster();
  }catch(e){
    if(e.status===401){adminToken="";loginView();$("loginError").textContent="انتهت الجلسة. سجّل الدخول مجدداً.";return;}
    const state=$("robloxRosterState");
    if(state)state.textContent=e.status===404
      ?"قائمة الشخصيات غير متاحة بعد على Railway. حدّث خدمة الخادم ثم أعد المحاولة."
      :"تعذر تحديث قائمة الشخصيات: "+e.message;
    if(!failed)notice("تم تحديث بقية البيانات، لكن قائمة الشخصيات لم تتحدث: "+e.message,true);
  }
  if(!failed){$("connection").textContent="متصل بالخادم";$("connection").className="pill ok";}
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginError").textContent="";const btn=e.submitter;btn.disabled=true;try{const d=await api("/api/admin/login",{method:"POST",body:{password:$("password").value},auth:false});adminToken=d.token||"";$("password").value="";dashboardView();await refreshAll();if(refreshTimer)clearInterval(refreshTimer);refreshTimer=setInterval(refreshAll,20000);}catch(err){$("loginError").textContent=err.message==="invalid_password"?"كلمة المرور غير صحيحة.":err.message;}finally{btn.disabled=false;}});
$("logoutBtn").addEventListener("click",async()=>{try{await api("/api/admin/logout",{method:"POST"})}catch{}adminToken="";loginView();});
$("refreshBtn").addEventListener("click",refreshAll);$("queueBtn").addEventListener("click",()=>loadQueue().catch(e=>notice(e.message,true)));$("eventsBtn").addEventListener("click",()=>loadEvents().catch(e=>notice(e.message,true)));
$("reconnectBtn").addEventListener("click",async()=>{try{await api("/api/admin/tiktok/reconnect",{method:"POST",body:{}});notice("تم إرسال طلب إعادة الاتصال.");await refreshAll()}catch(e){notice(e.message,true)}});
$("disconnectBtn").addEventListener("click",async()=>{if(!confirm("هل تريد فصل اتصال TikTok؟"))return;try{await api("/api/admin/tiktok/disconnect",{method:"POST",body:{}});notice("تم إرسال أمر فصل الاتصال.");await refreshAll()}catch(e){notice(e.message,true)}});
$("clearQueueBtn").addEventListener("click",async()=>{if(!confirm("سيتم حذف جميع المشاهدين من قائمة الانتظار. هل تريد المتابعة؟"))return;try{await api("/api/admin/queue",{method:"DELETE"});notice("تم مسح قائمة الانتظار.");await refreshAll()}catch(e){notice(e.message,true)}});
async function setDJ(playing){const activeId=playing?$("danceSelect").value:null;if(playing&&!activeId){notice("اختر رقصة أولاً.",true);return}try{await api("/api/admin/dj/control",{method:"PUT",body:{playing,activeId,action:playing?"play":"stop"}});notice(playing?"تم إرسال أمر تشغيل DJ.":"تم إرسال أمر إيقاف DJ.");await loadDJ();await loadStatus()}catch(e){notice(e.message,true)}}
$("playDjBtn").addEventListener("click",()=>setDJ(true));$("stopDjBtn").addEventListener("click",()=>setDJ(false));
let volumeDebounce;$("volumeRange").addEventListener("input",()=>{$("volumeValue").textContent=$("volumeRange").value+"%";clearTimeout(volumeDebounce);volumeDebounce=setTimeout(async()=>{try{await api("/api/admin/dj/volume",{method:"PUT",body:{volumePercent:Number($("volumeRange").value)}})}catch(e){notice(e.message,true)}},350)});
$("addDanceBtn").addEventListener("click",async()=>{const name=$("danceName").value.trim(),animationId=$("animationId").value.trim(),file=$("danceAudio").files[0],audioUrl=$("danceAudioUrl").value.trim();if(!name||!animationId||(!file&&!/^https:\/\//i.test(audioUrl))){notice("أدخل اسم الرقصة ورقم الحركة وارفع ملفاً صوتياً أو رابط HTTPS.",true);return}const btn=$("addDanceBtn");btn.disabled=true;try{let audioFile="",audioName="";if(file){const up=await api("/api/admin/dj/upload",{method:"POST",body:file,raw:true,contentType:file.type||"application/octet-stream"});audioFile=up.filename;audioName=file.name;}const item={id:crypto.randomUUID(),name,animationId,audioName,audioFile,audioUrl,startSeconds:Number($("startSeconds").value)||0,endSeconds:Number($("endSeconds").value)||0};const next=[...djItems,item];await api("/api/admin/dj",{method:"PUT",body:{items:next}});djItems=next;renderDJ();$("danceName").value="";$("animationId").value="";$("danceAudio").value="";$("danceAudioUrl").value="";$("startSeconds").value="0";$("endSeconds").value="0";notice("تمت إضافة الرقصة وحفظ المكتبة.");await loadStatus();}catch(e){notice("تعذرت إضافة الرقصة: "+e.message,true)}finally{btn.disabled=false;}});
async function deleteDance(index){const item=djItems[index];if(!item||!confirm("حذف الرقصة «"+item.name+"» من المكتبة؟"))return;try{const next=djItems.filter((_,i)=>i!==index);await api("/api/admin/dj",{method:"PUT",body:{items:next}});if(item.audioFile)await api("/api/admin/dj/audio/"+encodeURIComponent(item.audioFile),{method:"DELETE"}).catch(()=>{});djItems=next;renderDJ();await loadStatus();notice("تم حذف الرقصة.");}catch(e){notice("تعذر حذف الرقصة: "+e.message,true)}}
$("saveDemoBtn").addEventListener("click",async()=>{const names=$("demoNames").value.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);if(!names.length){notice("يجب إضافة اسم لاعب واحد على الأقل.",true);return}if(names.some(x=>!/^[A-Za-z0-9_]{3,20}$/.test(x))){notice("أسماء Demo يجب أن تكون من 3 إلى 20 حرفاً إنجليزياً أو رقماً أو _.",true);return}const focusedUser=$("focusedUser").value.trim();if(focusedUser&&!/^[A-Za-z0-9_]{3,20}$/.test(focusedUser)){notice("اسم اللاعب المميز غير صالح.",true);return}try{const d=await api("/api/admin/config",{method:"PUT",body:{enabled:$("demoEnabled").checked,names,ratings:demoConfig.ratings||{},focusedUser:focusedUser||null}});demoConfig=d.config;notice("تم حفظ إعدادات Demo على الخادم.");await loadStatus()}catch(e){notice("تعذر حفظ إعدادات Demo: "+e.message,true)}});
$("saveRatingBtn").addEventListener("click",async()=>{const target=$("ratingTarget").value.trim(),raw=$("ratingPercent").value;if(!target||!/^[A-Za-z0-9_]{3,20}$/.test(target)){notice("أدخل اسم Roblox صالحاً.",true);return}if(raw!==""&&(!Number.isFinite(Number(raw))||Number(raw)<0||Number(raw)>100)){notice("التقييم يجب أن يكون بين 0 و100.",true);return}try{const d=await api("/api/admin/demo/spotlight",{method:"PUT",body:{ratingTarget:target,ratingPercent:raw===""?null:Number(raw)}});demoConfig.ratings=d.ratings||{};$("ratingSummary").textContent=Object.keys(demoConfig.ratings).length+" لاعب لديه تقييم محفوظ.";notice(raw===""?"تم حذف تقييم اللاعب.":"تم حفظ تقييم اللاعب.");}catch(e){notice("تعذر حفظ التقييم: "+e.message,true)}});
async function loadRobloxRoster(){
  const d=await api("/api/admin/roblox/characters");
  liveCharacters=Array.isArray(d.characters)?d.characters:[];
  // The character hub is the single source of target selection; no second dropdown.
  $("robloxRosterState").textContent=d.online
    ? "الخريطة متصلة — "+liveCharacters.length+" شخصية موجودة حالياً."
    : "لا يوجد تحديث حديث من خادم Roblox. افتح الخريطة وانتظر اتصالها.";
  renderCharacterHub();
}
function selectCharacter(username,displayName,status){
  if(!username)return;
  selectedCharacter={username,displayName:displayName||username,status};
  $("selectedCharacterLabel").textContent=(displayName||username)+" (@"+username+")";
  $("selectedCharacterState").textContent=status==="live"?"متصلة داخل الخريطة — يمكن إرسال الأوامر الآن.":status==="waiting"?"في قائمة الانتظار — انتظر حتى تظهر في الخريطة قبل تنفيذ الأوامر.":"اسم Demo — لا يمكن التحكم به حتى يظهر في الخريطة.";
  const live=status==="live";$("selectedCharacterBadge").textContent=live?"متصلة":status==="waiting"?"في الانتظار":"Demo";
  $("selectedCharacterBadge").className="pill "+(live?"ok":"warn");
  renderCharacterHub();
}
function renderPicker(rootId,items,status){
  const root=$(rootId);if(!root)return;
  if(!items.length){root.className="picker-list empty";root.textContent=status==="live"?"لا توجد شخصيات داخل الخريطة.":status==="waiting"?"قائمة الانتظار فارغة.":"لا توجد أسماء Demo محفوظة.";return;}
  root.className="picker-list";
  root.innerHTML=items.map(x=>{const username=x.username||x.roblox||"",name=x.displayName||x.roblox||username;const active=selectedCharacter?.username===username;return '<button type="button" class="picker-card '+(active?"selected":"")+'" data-pick="'+safe(username)+'"><span class="avatar-dot">'+safe((name||"?").slice(0,1).toUpperCase())+'</span><span class="picker-meta"><b>'+safe(name)+'</b><small>'+(status==="live"?"داخل الخريطة":status==="waiting"?"@"+safe(x.tiktok||"TikTok")+" · ينتظر الدخول":"قائمة Demo")+'</small></span><span class="picker-state">'+(active?"محدد":"اختيار")+'</span></button>';}).join("");
  root.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{const item=items.find(x=>(x.username||x.roblox)===b.dataset.pick);selectCharacter(b.dataset.pick,item?.displayName||item?.roblox||b.dataset.pick,status);}));
}
function renderCharacterHub(){
  renderPicker("livePickerList",liveCharacters,"live");
  renderPicker("queuePickerList",queuedViewers,"waiting");
  renderPicker("demoPickerList",(demoConfig.names||[]).map(username=>({username,displayName:username})),"demo");
  $("livePickerCount").textContent=liveCharacters.length;$("queuePickerCount").textContent=queuedViewers.length;$("demoPickerCount").textContent=(demoConfig.names||[]).length;
  if(selectedCharacter){const live=liveCharacters.some(x=>x.username.toLowerCase()===selectedCharacter.username.toLowerCase());const queued=queuedViewers.some(x=>(x.roblox||"").toLowerCase()===selectedCharacter.username.toLowerCase());const demo=(demoConfig.names||[]).some(x=>x.toLowerCase()===selectedCharacter.username.toLowerCase());if(live){selectedCharacter.status="live";manualAdmissions.delete(selectedCharacter.username.toLowerCase());}else if(queued)selectedCharacter.status="waiting";else if(manualAdmissions.has(selectedCharacter.username.toLowerCase()))selectedCharacter.status="admitting";else if(demo)selectedCharacter.status="demo";selectCharacterStateOnly();}
}
function selectCharacterStateOnly(){const s=selectedCharacter.status;$("selectedCharacterState").textContent=s==="live"?"داخل الخريطة — الأوامر جاهزة.":s==="waiting"?"في قائمة الانتظار — سيُدخلها نظام البث عند وصول دورها.":s==="admitting"?"تم إرسال طلب الإدخال — ننتظر ظهور الشخصية داخل الخريطة.":"شخصية Demo — اضغط «إدخال الشخصية» لإدخالها وحدها."; $("selectedCharacterBadge").textContent=s==="live"?"متصلة":s==="waiting"?"انتظار":s==="admitting"?"جارٍ الإدخال":"Demo";$("selectedCharacterBadge").className="pill "+(s==="live"?"ok":"warn");}
function selectedRobloxTarget(){return selectedCharacter?.username||"none";}
async function loadRobloxCommands(){
  const root=$("robloxCommandList");
  if(!root)return;
  const d=await api("/api/admin/roblox/commands?limit=20");
  const rows=[...(d.results||[]).map(x=>({...x,displayStatus:x.status})),...(d.commands||[]).map(x=>({...x,displayStatus:"pending"}))].slice(0,30);
  if(!rows.length){root.className="list empty";root.textContent="لا توجد أوامر مسجلة بعد.";return;}
  root.className="list";
  root.innerHTML=rows.map(x=>'<div class="item"><div><b>'+safe(x.type||"Roblox command")+'</b><small>'+safe(x.message||x.createdAt||x.completedAt||"")+'</small></div><span class="pill '+(x.displayStatus==="completed"?"ok":x.displayStatus==="failed"?"bad":"warn")+'">'+safe(x.displayStatus||"pending")+'</span></div>').join("");
}
async function sendRobloxCommand(type,payload){
  try{
    const d=await api("/api/admin/roblox/commands",{method:"POST",body:{type,payload}});
    const id=d.command?.id;
    notice("وصل الأمر إلى الخادم — جارٍ انتظار تأكيد Roblox…");
    if(!id){await loadRobloxCommands();return false;}
    for(let attempt=0;attempt<20;attempt++){
      await new Promise(resolve=>setTimeout(resolve,1000));
      const state=await api("/api/admin/roblox/commands?limit=30");
      const result=(state.results||[]).find(x=>x.commandId===id);
      if(result){
        await loadRobloxCommands();
        if(result.status==="completed"){notice("تم تنفيذ الأمر داخل Roblox: "+(result.message||type));return true;}
        notice("Roblox رفض تنفيذ الأمر: "+(result.message||"سبب غير محدد"),true);return false;
      }
    }
    await loadRobloxCommands();
    notice("الأمر ما زال ينتظر رد الخريطة. لا تعِد الضغط الآن؛ تأكد أن خادم Roblox مفتوح ومتصل.",true);
    return false;
  }catch(e){notice("تعذر إرسال/تأكيد أمر Roblox: "+e.message,true);return false;}
}
function bindAudioGroup(group,rangeId,valueId,buttonId){
  const range=$(rangeId),value=$(valueId),button=$(buttonId);
  range.addEventListener("input",()=>{value.textContent=range.value+"%";});
  button.addEventListener("click",()=>sendRobloxCommand("audio.groupVolume",{group,volume:Number(range.value)/100}));
}
$("playRobloxAudioBtn").addEventListener("click",()=>sendRobloxCommand("audio.play",{key:$("robloxAudioKey").value,volume:1}));
bindAudioGroup("sfx","sfxVolume","sfxVolumeValue","setSfxVolumeBtn");
bindAudioGroup("ui","uiVolume","uiVolumeValue","setUiVolumeBtn");
bindAudioGroup("amb","ambVolume","ambVolumeValue","setAmbVolumeBtn");
$("robloxDjPlayBtn").addEventListener("click",()=>{
  const id=$("robloxAnimationId").value.trim();
  if(!/^\d{1,24}$/.test(id)||Number(id)<=0){notice("أدخل رقم Animation ID صحيحاً.",true);return;}
  sendRobloxCommand("dj.play",{animationId:id});
});
$("robloxDjStopBtn").addEventListener("click",()=>sendRobloxCommand("dj.stop",{}));
function setRobloxVisibility(visible){
  const target=selectedRobloxTarget();
  if(target==="none"){notice("اختر شخصية أولاً.",true);return;}
  if(target!=="all"&&selectedCharacter?.status!=="live"){notice("هذه الشخصية ليست داخل الخريطة بعد. ستظهر قابلة للتحكم عند دخولها.",true);return;}
  sendRobloxCommand("character.visibility",{target,visible});
}
$("showRobloxCharactersBtn").addEventListener("click",()=>setRobloxVisibility(true));
$("hideRobloxCharactersBtn").addEventListener("click",()=>setRobloxVisibility(false));
$("triggerRobloxEffectBtn").addEventListener("click",()=>{
  const target=selectedRobloxTarget();
  if(target==="none"){notice("اختر شخصية أولاً.",true);return;}
  if(target!=="all"&&selectedCharacter?.status!=="live"){notice("انتظر حتى تدخل الشخصية إلى الخريطة.",true);return;}
  sendRobloxCommand("effect.trigger",{effect:$("robloxEffect").value,target});
});
function setCharacterFrozen(frozen){
  const target=selectedRobloxTarget();
  if(target==="none"||target==="all"||selectedCharacter?.status!=="live"){
    notice("اختر شخصية واحدة موجودة داخل الخريطة أولاً.",true);
    return;
  }
  sendRobloxCommand("character.freeze",{target,frozen});
}
$("freezeSelectedCharacterBtn").addEventListener("click",()=>setCharacterFrozen(true));
$("unfreezeSelectedCharacterBtn").addEventListener("click",()=>setCharacterFrozen(false));
function setCharacterSpotlight(enabled){
  const target=selectedRobloxTarget();
  if(target==="none"||target==="all"){notice("اختر شخصية واحدة فقط للتحكم بكشافها.",true);return;}if(selectedCharacter?.status!=="live"){notice("انتظر حتى تظهر الشخصية داخل الخريطة.",true);return;}
  sendRobloxCommand("character.spotlight",{target,enabled,brightness:Number($("spotlightBrightness").value),range:Number($("spotlightRange").value)});
}
$("spotlightBrightness").addEventListener("input",()=>{$("spotlightBrightnessValue").textContent=$("spotlightBrightness").value;});
$("spotlightRange").addEventListener("input",()=>{$("spotlightRangeValue").textContent=$("spotlightRange").value;});
$("spotlightOnBtn").addEventListener("click",()=>setCharacterSpotlight(true));
$("spotlightOffBtn").addEventListener("click",()=>setCharacterSpotlight(false));
$("refreshRobloxCommandsBtn").addEventListener("click",()=>loadRobloxCommands().catch(e=>notice(e.message,true)));
function loadControlPrefs(){try{const p=JSON.parse(localStorage.getItem("rxdz-control-prefs")||"{}");if(p.brightness!==undefined)$("spotlightBrightness").value=p.brightness;if(p.range!==undefined)$("spotlightRange").value=p.range;if(p.batchSize!==undefined)$("admissionBatchSize").value=p.batchSize;$("spotlightBrightnessValue").textContent=$("spotlightBrightness").value;$("spotlightRangeValue").textContent=$("spotlightRange").value;}catch{}}
$("saveControlPrefsBtn").addEventListener("click",()=>{localStorage.setItem("rxdz-control-prefs",JSON.stringify({brightness:$("spotlightBrightness").value,range:$("spotlightRange").value,batchSize:$("admissionBatchSize").value}));notice("تم حفظ إعدادات لوحة التحكم على هذا الجهاز.");});
loadControlPrefs();

$("refreshCharacterHubBtn").addEventListener("click",()=>Promise.all([loadQueue(),loadRobloxRoster(),loadDemo()]).then(()=>notice("تم تحديث قوائم الشخصيات.")).catch(e=>notice(e.message,true)));
$("admitSelectedCharacterBtn").addEventListener("click",async()=>{const item=selectedCharacter;if(!item||item.status!=="demo"){notice("اختر شخصية Demo من القائمة أولاً.",true);return;}const ok=await sendRobloxCommand("character.admit",{username:item.username});if(ok){manualAdmissions.add(item.username.toLowerCase());item.status="admitting";selectCharacterStateOnly();}});
$("horrorModeOnBtn").addEventListener("click",()=>sendRobloxCommand("horror.set",{enabled:true}));
$("horrorModeOffBtn").addEventListener("click",()=>sendRobloxCommand("horror.set",{enabled:false}));
$("openDoorBtn").addEventListener("click",()=>sendRobloxCommand("door.set",{open:true}));
$("closeDoorBtn").addEventListener("click",()=>sendRobloxCommand("door.set",{open:false}));
$("lightsOnBtn").addEventListener("click",()=>sendRobloxCommand("lights.set",{enabled:true}));
$("lightsOffBtn").addEventListener("click",()=>sendRobloxCommand("lights.set",{enabled:false}));
$("scannerTestBtn").addEventListener("click",()=>{
  const raw=$("scannerRating").value, rating=Number(raw);
  if(!Number.isInteger(rating)||rating<0||rating>100){notice("التقييم يجب أن يكون بين 0 و100.",true);return;}
  sendRobloxCommand("scanner.test",{target:selectedRobloxTarget(),rating});
});
$("saveAdmissionBtn").addEventListener("click",()=>sendRobloxCommand("admission.config",{batchSize:Number($("admissionBatchSize").value)}));
$("pauseAdmissionBtn").addEventListener("click",()=>sendRobloxCommand("admission.config",{paused:true}));
$("resumeAdmissionBtn").addEventListener("click",()=>sendRobloxCommand("admission.config",{paused:false}));
$("applySelectedRatingBtn").addEventListener("click",()=>{
  const target=selectedRobloxTarget(),rating=Number($("selectedRating").value);
  if(!target||target==="none"||target==="all"){notice("اختر شخصية واحدة من القائمة أولاً.",true);return;}
  if(!Number.isInteger(rating)||rating<0||rating>100){notice("التقييم يجب أن يكون بين 0 و100.",true);return;}
  sendRobloxCommand("character.rating",{target,rating});
});


function activateTab(tabName){
  const buttons=[...document.querySelectorAll("#tabButtons button[data-tab]")];
  const panels=[...document.querySelectorAll("#dashboardView [data-panel]")];
  if(!buttons.some(button=>button.dataset.tab===tabName))return;
  buttons.forEach(button=>{
    const active=button.dataset.tab===tabName;
    button.classList.toggle("active",active);
    button.setAttribute("aria-selected",String(active));
    button.setAttribute("tabindex",active?"0":"-1");
  });
  panels.forEach(panel=>{
    const active=panel.dataset.panel===tabName;
    panel.classList.toggle("hidden",!active);
    panel.setAttribute("aria-hidden",String(!active));
  });
}
document.querySelectorAll("#tabButtons button[data-tab]").forEach(button=>{
  button.type="button";
  button.addEventListener("click",event=>{
    event.preventDefault();
    activateTab(button.dataset.tab);
  });
  button.addEventListener("keydown",event=>{
    if(event.key!=="Enter"&&event.key!==" ")return;
    event.preventDefault();
    activateTab(button.dataset.tab);
  });
});
activateTab("overview");
(async()=>{try{const d=await api("/api/admin/me");if(d.authenticated){dashboardView();await refreshAll();refreshTimer=setInterval(refreshAll,20000)}else loginView()}catch{loginView()}})();
