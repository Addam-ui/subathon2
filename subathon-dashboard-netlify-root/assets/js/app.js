import { DEFAULT_CONFIG } from './config.default.js';
import { REWARDS } from './rewards.js';

const LS_KEY = 'subathon.dashboard.state.v1';
const CFG_KEY = 'subathon.dashboard.config.v1';

const deepClone = (obj) => {
  try{
    return (typeof structuredClone === 'function') ? structuredClone(obj) : JSON.parse(JSON.stringify(obj));
  }catch{
    return JSON.parse(JSON.stringify(obj));
  }
};

const $ = (sel) => document.querySelector(sel);
const el = {
  streamEmbed: $('#streamEmbed'),
  chatEmbed: $('#chatEmbed'),
  timerText: $('#timerText'),
  timeAdded: $('#timeAdded'),
  eventsCount: $('#eventsCount'),
  donateTotal: $('#donateTotal'),
  lastEvent: $('#lastEvent'),
  feed: $('#feed'),
  connStatus: $('#connStatus'),

  nextRewardTitle: $('#nextRewardTitle'),
  nextRewardAmount: $('#nextRewardAmount'),
  progressBar: $('#progressBar'),
  progressText: $('#progressText'),
  percentText: $('#percentText'),

  slideBadge: $('#slideBadge'),
  slideTitle: $('#slideTitle'),
  slideAmount: $('#slideAmount'),
  slideSub: $('#slideSub'),

  toast: $('#toast'),
  alertLayer: $('#alertLayer'),

  panelStream: $('#panelStream'),
  panelChat: $('#panelChat'),

  // Buttons
  btnSettings: $('#btnSettings'),
  btnClose: $('#btnClose'),
  btnSave: $('#btnSave'),
  btnReconnect: $('#btnReconnect'),
  btnResetShared: $('#btnResetShared'),
  btnClear: $('#btnClear'),
  btnAudio: $('#btnAudio'),

  btnStart: $('#btnStart'),
  btnPause: $('#btnPause'),
  btnReset: $('#btnReset'),

  btnRewards: $('#btnRewards'),
  btnRewardsClose: $('#btnRewardsClose'),

  // Modals
  modal: $('#modal'),
  modalBackdrop: $('#modalBackdrop'),
  rewardsModal: $('#rewardsModal'),
  rewardsBackdrop: $('#rewardsBackdrop'),
  rewardsList: $('#rewardsList'),

  // Settings inputs
  setChannel: $('#setChannel'),
  setJwt: $('#setJwt'),
  setShared: $('#setShared'),
  setHost: $('#setHost'),
  setAdmin: $('#setAdmin'),
  setStart: $('#setStart'),
  setBits: $('#setBits'),
  setDonate: $('#setDonate'),
  setTheme: $('#setTheme'),
  setShowStream: $('#setShowStream'),
  setShowChat: $('#setShowChat'),
  setSound: $('#setSound'),
  setVol: $('#setVol'),

  // Debug
  btnTestSub: $('#btnTestSub'),
  btnTestBits: $('#btnTestBits'),
  btnTestDonate: $('#btnTestDonate'),
};

function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }

function isViewMode(cfg){ return !!(cfg && cfg.sharedEnabled && !cfg.hostMode); }
function isHostMode(cfg){ return !!(cfg && cfg.sharedEnabled && cfg.hostMode); }

function applyModeUI(cfg){
  const view = isViewMode(cfg);
  const host = isHostMode(cfg);
  document.body.classList.toggle('mode-view', view);
  document.body.classList.toggle('mode-host', host);
  document.body.classList.toggle('mode-local', !cfg.sharedEnabled);

  // Hide manual timer controls (dashboard runs automatically)
  const ta = document.querySelector('.timer-actions');
  if(ta) ta.style.display = 'none';

  // View-only visitors: hide settings + audio + debug triggers
  if(view){
    // Viewers: no sound alerts by default
    cfg.soundEnabled = false;
    if(el.btnSettings) el.btnSettings.style.display = 'none';
    if(el.btnAudio) el.btnAudio.style.display = 'none';
    if(el.btnRewards) el.btnRewards.style.display = 'none';
    closeModal();
  } else {
    if(el.btnSettings) el.btnSettings.style.display = '';
    if(el.btnAudio) el.btnAudio.style.display = '';
  }
}


function fmtMoneyCZK(amount){
  try{
    return new Intl.NumberFormat('cs-CZ').format(Math.round(amount)) + ' Kč';
  }catch{
    return `${Math.round(amount)} Kč`;
  }
}

function fmtHMS(totalSeconds){
  totalSeconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (x) => String(x).padStart(2,'0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function parseHMS(str){
  const m = String(str||'').trim().match(/^(\d{1,2}):(\d{2}):(\d{2})$/);
  if(!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  const s = Number(m[3]);
  if([h,mi,s].some(x=>Number.isNaN(x))) return null;
  return h*3600 + mi*60 + s;
}

function now(){ return Date.now(); }

function uid(){
  if (crypto?.randomUUID) return crypto.randomUUID();
  return Math.random().toString(16).slice(2) + '-' + Math.random().toString(16).slice(2);
}

function loadConfig(){
  try{
    const raw = localStorage.getItem(CFG_KEY);
    if(!raw) return deepClone(DEFAULT_CONFIG);
    const cfg = JSON.parse(raw);
    return { ...deepClone(DEFAULT_CONFIG), ...cfg, timeRules: { ...deepClone(DEFAULT_CONFIG.timeRules), ...(cfg.timeRules||{}) } };
  }catch{
    return deepClone(DEFAULT_CONFIG);
  }
}

function saveConfig(cfg){
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
}

function defaultState(cfg){
  return {
    running: false,
    endAtMs: null,
    timeRemainingSeconds: cfg.startingTimeSeconds,
    totalTimeAddedSeconds: 0,
    events: [],
    donateTotal: 0,
    lastTickTs: now(),
    processedIds: {},
    slideshowIndex: 0,
    lastRewardUnlocked: 0,
  };
}

function loadState(cfg){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(!raw) return defaultState(cfg);
    const st = JSON.parse(raw);
    const base = defaultState(cfg);
    return {
      ...base,
      ...st,
      // sanitize
      running: !!st.running,
      endAtMs: Number.isFinite(st.endAtMs) ? st.endAtMs : null,
      timeRemainingSeconds: Number.isFinite(st.timeRemainingSeconds) ? st.timeRemainingSeconds : base.timeRemainingSeconds,
      totalTimeAddedSeconds: Number.isFinite(st.totalTimeAddedSeconds) ? st.totalTimeAddedSeconds : 0,
      donateTotal: Number.isFinite(st.donateTotal) ? st.donateTotal : 0,
      events: Array.isArray(st.events) ? st.events.slice(0, 100) : [],
      processedIds: typeof st.processedIds === 'object' && st.processedIds ? st.processedIds : {},
      slideshowIndex: Number.isFinite(st.slideshowIndex) ? st.slideshowIndex : 0,
      lastRewardUnlocked: Number.isFinite(st.lastRewardUnlocked) ? st.lastRewardUnlocked : 0,
      lastTickTs: now(),
    };
  }catch{
    return defaultState(cfg);
  }
}

function saveState(st){
  // keep processedIds small
  const ids = st.processedIds || {};
  const keys = Object.keys(ids);
  if(keys.length > 600){
    keys.slice(0, keys.length - 600).forEach(k=>delete ids[k]);
  }
  localStorage.setItem(LS_KEY, JSON.stringify({ ...st, processedIds: ids }));
}

// --- UI rendering ---
function setTheme(cfg){
  document.body.dataset.theme = cfg.theme || 'purple';
}

function renderEmbeds(cfg){
  const host = location.hostname || 'localhost';
  const channel = (cfg.twitchChannel||'').trim();

  if(cfg.showStream){
    el.panelStream.style.display = '';
    el.streamEmbed.innerHTML = `
      <iframe
        src="https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(host)}&muted=true"
        allowfullscreen="true"
        scrolling="no"
        allow="autoplay; fullscreen"
      ></iframe>
    `;
  } else {
    el.panelStream.style.display = 'none';
    el.streamEmbed.innerHTML = '';
  }

  if(cfg.showChat){
    el.panelChat.style.display = '';
    el.chatEmbed.innerHTML = `
      <iframe
        src="https://www.twitch.tv/embed/${encodeURIComponent(channel)}/chat?parent=${encodeURIComponent(host)}&darkpopout"
        scrolling="no"
      ></iframe>
    `;
  } else {
    el.panelChat.style.display = 'none';
    el.chatEmbed.innerHTML = '';
  }
}

function toast(msg){
  const node = document.createElement('div');
  node.className = 'toast-item';
  node.textContent = msg;
  el.toast.appendChild(node);
  setTimeout(()=>{ node.remove(); }, 4200);
}

function renderTimer(st){
  el.timerText.textContent = fmtHMS(st.timeRemainingSeconds);
  el.timeAdded.textContent = fmtHMS(st.totalTimeAddedSeconds).replace(/^00:/,'');
  el.eventsCount.textContent = String(st.events.length);
  el.donateTotal.textContent = fmtMoneyCZK(st.donateTotal);
}

function iconFor(kind){
  if(kind==='donate') return '💜';
  if(kind==='sub') return '⭐';
  if(kind==='giftsub') return '🎁';
  if(kind==='bits') return '⚡';
  return '✨';
}

function renderFeed(cfg, st){
  el.feed.innerHTML = '';
  const items = st.events.slice(0, cfg.feedMaxItems);
  for(const e of items){
    const row = document.createElement('div');
    row.className = 'feed-item';
    row.innerHTML = `
      <div class="feed-ico">${iconFor(e.kind)}</div>
      <div class="feed-main">
        <div class="feed-title">${escapeHtml(e.title)}</div>
        <div class="feed-sub">${escapeHtml(e.subtitle || '')}</div>
      </div>
      <div class="feed-meta">${escapeHtml(e.meta || '')}</div>
    `;
    el.feed.appendChild(row);
  }
  el.lastEvent.textContent = st.events[0]?.title ? `poslední: ${st.events[0].title}` : '—';
}

function escapeHtml(str){
  return String(str ?? '').replace(/[&<>"']/g, (c)=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

function getNextReward(total){
  for(const r of REWARDS){
    if(total < r.amount) return r;
  }
  return null;
}

function renderGoals(st){
  const total = st.donateTotal;
  const next = getNextReward(total);
  if(!next){
    el.nextRewardTitle.textContent = 'Vše splněno 🎉';
    el.nextRewardAmount.textContent = fmtMoneyCZK(REWARDS[REWARDS.length-1]?.amount || total);
    el.progressBar.style.width = '100%';
    el.progressText.textContent = `${fmtMoneyCZK(total)} / ${fmtMoneyCZK(total)}`;
    el.percentText.textContent = '100%';
    return;
  }
  const prev = [...REWARDS].reverse().find(r=>r.amount <= total);
  const prevAmount = prev ? prev.amount : 0;
  const span = next.amount - prevAmount;
  const prog = span <= 0 ? 1 : (total - prevAmount) / span;
  const pct = clamp(prog, 0, 1);

  el.nextRewardTitle.textContent = next.title;
  el.nextRewardAmount.textContent = fmtMoneyCZK(next.amount);
  el.progressBar.style.width = `${Math.round(pct*100)}%`;
  el.progressText.textContent = `${fmtMoneyCZK(total)} / ${fmtMoneyCZK(next.amount)}`;
  el.percentText.textContent = `${Math.round(pct*100)}%`;
}

function renderRewardsList(st){
  const total = st.donateTotal;
  el.rewardsList.innerHTML = '';
  for(const r of REWARDS){
    const done = total >= r.amount;
    const row = document.createElement('div');
    row.className = 'reward' + (done ? ' done' : '');
    row.innerHTML = `
      <div class="reward-left">
        <div class="reward-title">${escapeHtml(r.title)}</div>
        <div class="reward-amt">${fmtMoneyCZK(r.amount)}</div>
      </div>
      <div class="reward-right">${done ? '✅' : '⬜'}</div>
    `;
    el.rewardsList.appendChild(row);
  }
}

function slideshowNext(cfg, st){
  const total = st.donateTotal;
  const i = st.slideshowIndex % REWARDS.length;
  const r = REWARDS[i];
  const done = total >= r.amount;
  el.slideBadge.textContent = done ? 'UNLOCKED' : 'UPCOMING';
  el.slideTitle.textContent = r.title;
  el.slideAmount.textContent = fmtMoneyCZK(r.amount);
  el.slideSub.textContent = done ? 'Splněno 🎉' : 'Čeká na splnění…';
  st.slideshowIndex = (st.slideshowIndex + 1) % REWARDS.length;
}

// --- Alerts & sounds ---
const alertAudio = new Audio('assets/audio/alert.wav');
let audioArmed = false;

function setVolume(cfg){
  alertAudio.volume = clamp((cfg.volume ?? 0.6), 0, 1);
}

async function armAudio(cfg){
  try{
    setVolume(cfg);
    // play/pause to unlock
    await alertAudio.play();
    alertAudio.pause();
    alertAudio.currentTime = 0;
    audioArmed = true;
    toast('Zvuk povolen ✅');
  }catch{
    toast('Pro zvuk klikni na stránku (prohlížeč blokuje autoplay).');
  }
}

function playAlert(cfg){
  if(!cfg.soundEnabled) return;
  if(!audioArmed) return;
  try{
    alertAudio.currentTime = 0;
    alertAudio.play();
  }catch{}
}

function showAlert({kind, title, subtitle, addSeconds, meta}, cfg){
  const node = document.createElement('div');
  node.className = 'alert';
  const plus = addSeconds ? `+${fmtHMS(addSeconds)}` : '';
  node.innerHTML = `
    <div class="alert-head">
      <div class="alert-kind">${iconFor(kind)} ${escapeHtml(title)}</div>
      <div class="alert-plus">${escapeHtml(plus)}</div>
    </div>
    <div class="alert-body">${escapeHtml(subtitle || meta || '')}</div>
    <div class="alert-bar"><div></div></div>
  `;
  el.alertLayer.appendChild(node);
  playAlert(cfg);

  setTimeout(()=>{ node.style.opacity = '0'; node.style.transform = 'translateY(8px) scale(.99)'; }, 4200);
  setTimeout(()=>{ node.remove(); }, 4700);
}

// --- Timer engine ---
function syncEndAt(st){
  if(st.running){
    if(!Number.isFinite(st.endAtMs)) st.endAtMs = now() + Math.max(0, st.timeRemainingSeconds) * 1000;
  } else {
    st.endAtMs = null;
  }
}

function startTimer(st){
  if(st.running) return;
  st.running = true;
  st.endAtMs = now() + Math.max(0, st.timeRemainingSeconds) * 1000;
  st.lastTickTs = now();
  markSharedDirty();
  toast('Timer spuštěn');
}

function pauseTimer(st){
  if(st.running && Number.isFinite(st.endAtMs)) {
    st.timeRemainingSeconds = Math.max(0, (st.endAtMs - now()) / 1000);
  }
  st.running = false;
  st.endAtMs = null;
  st.lastTickTs = now();
  markSharedDirty();
  toast('Timer pozastaven');
}

function resetTimer(cfg, st){
  st.running = false;
  st.timeRemainingSeconds = cfg.startingTimeSeconds;
  st.totalTimeAddedSeconds = 0;
  st.endAtMs = null;
  st.lastTickTs = now();
  markSharedDirty();
  toast('Timer reset');
}

function addTime(st, seconds){
  if(!Number.isFinite(seconds) || seconds <= 0) return;
  st.timeRemainingSeconds += seconds;
  st.totalTimeAddedSeconds += seconds;
  if(st.running && Number.isFinite(st.endAtMs)) st.endAtMs += seconds * 1000;
  markSharedDirty();
}

function tick(cfg, st){
  // Prefer endAtMs for stable sync across clients
  if(st.running){
    syncEndAt(st);
    const rem = (st.endAtMs - now()) / 1000;
    st.timeRemainingSeconds = rem;
    if(st.timeRemainingSeconds <= 0){
      st.timeRemainingSeconds = 0;
      st.running = false;
      st.endAtMs = null;
      markSharedDirty();
      toast('⏱️ Čas vypršel');
    }
  }

  renderTimer(st);
  renderGoals(st);
}

// --- StreamElements websocket ---
let ws = null;
let wsBackoff = 1000;

function setConn(text, ok){
  el.connStatus.textContent = ok ? `● ${text}` : `● ${text}`;
  el.connStatus.style.color = ok ? 'rgba(52,211,153,.85)' : 'rgba(245,243,255,.72)';
}

function subMsg(topic, token){
  return {
    type: 'subscribe',
    nonce: uid(),
    data: {
      topic,
      token,
      token_type: 'jwt',
    }
  };
}

function connect(cfg, st){
  const token = (cfg.streamElementsJwt || '').trim();
  if(!token){
    setConn('chybí token', false);
    return;
  }
  if(ws){
    try{ ws.close(); }catch{}
    ws = null;
  }

  setConn('připojuji…', false);

  ws = new WebSocket('wss://astro.streamelements.com');

  ws.addEventListener('open', ()=>{
    wsBackoff = 1000;
    setConn('online', true);
    ws.send(JSON.stringify(subMsg('channel.activities', token)));
    ws.send(JSON.stringify(subMsg('channel.tips', token)));
  });

  ws.addEventListener('message', (ev)=>{
    let msg;
    try{ msg = JSON.parse(ev.data); }catch{ return; }

    if(msg.type === 'response' && msg.error){
      console.warn('SE response error:', msg);
      setConn('token error', false);
      toast('StreamElements: token error (zkontroluj JWT).');
      return;
    }

    if(msg.type !== 'message') return;

    if(msg.topic === 'channel.tips'){
      handleTipMessage(msg, cfg, st);
      return;
    }
    if(msg.topic === 'channel.activities'){
      handleActivityMessage(msg, cfg, st);
      return;
    }
  });

  ws.addEventListener('close', ()=>{
    setConn('offline', false);
    scheduleReconnect(cfg, st);
  });

  ws.addEventListener('error', ()=>{
    setConn('error', false);
    try{ ws.close(); }catch{}
  });
}

function scheduleReconnect(cfg, st){
  if(!cfg.streamElementsJwt) return;
  const wait = wsBackoff;
  wsBackoff = Math.min(30000, Math.floor(wsBackoff * 1.6));
  setTimeout(()=>connect(cfg, st), wait);
}

// --- Shared state (Netlify Functions + Blobs) ---
let sharedPollTimer = null;
let sharedFirstSync = true;
let lastSharedTopEventId = null;
let sharedDirty = false;
let sharedPushTimer = null;

function channelKey(cfg){
  const raw = (cfg.twitchChannel || 'default').trim().toLowerCase();
  const safe = raw.replace(/[^a-z0-9_]/g,'').slice(0, 25);
  return safe || 'default';
}

function apiUrl(path, cfg){
  const ch = channelKey(cfg);
  return `/.netlify/functions/${path}?channel=${encodeURIComponent(ch)}`;
}

function snapshotForShare(cfg, st){
  const ch = channelKey(cfg);
  const rem = st.running && Number.isFinite(st.endAtMs) ? Math.max(0, Math.round((st.endAtMs - now())/1000)) : Math.max(0, Math.round(st.timeRemainingSeconds || 0));
  return {
    v: 1,
    channel: ch,
    updatedAt: now(),
    state: {
      running: !!st.running,
      endAtMs: (st.running && Number.isFinite(st.endAtMs)) ? Math.round(st.endAtMs) : null,
      timeRemainingSeconds: rem,
      totalTimeAddedSeconds: Math.max(0, Math.round(st.totalTimeAddedSeconds || 0)),
      donateTotal: Math.max(0, Math.round(st.donateTotal || 0)),
      events: Array.isArray(st.events) ? st.events.slice(0, 60) : [],
      lastRewardUnlocked: Math.max(0, Math.round(st.lastRewardUnlocked || 0)),
    }
  };
}

function applySharedSnapshot(cfg, st, snap){
  if(!snap || !snap.state) return;
  const s = snap.state;

  st.running = !!s.running;

  // VIEW mode: do not trust host clock. Use remaining seconds and set local endAt.
  if(st.running){
    const rem = Number.isFinite(s.timeRemainingSeconds) ? Math.max(0, Number(s.timeRemainingSeconds)) : 0;
    if(isViewMode(cfg)){
      st.endAtMs = now() + rem * 1000;
    } else {
      // HOST (or local) may keep authoritative endAtMs if present
      st.endAtMs = (s.endAtMs == null) ? (now() + rem * 1000) : Number(s.endAtMs);
    }
    st.timeRemainingSeconds = rem;
  } else {
    st.endAtMs = null;
    st.timeRemainingSeconds = Number.isFinite(s.timeRemainingSeconds) ? Number(s.timeRemainingSeconds) : st.timeRemainingSeconds;
  }

  st.totalTimeAddedSeconds = Number.isFinite(s.totalTimeAddedSeconds) ? s.totalTimeAddedSeconds : st.totalTimeAddedSeconds;
  st.donateTotal = Number.isFinite(s.donateTotal) ? s.donateTotal : st.donateTotal;
  st.events = Array.isArray(s.events) ? s.events.slice(0, 60) : st.events;
  st.lastRewardUnlocked = Number.isFinite(s.lastRewardUnlocked) ? s.lastRewardUnlocked : st.lastRewardUnlocked;
}


async function sharedFetch(cfg, st){
  try{
    const r = await fetch(apiUrl('state', cfg), { cache: 'no-store' });
    if(!r.ok){
      setConn('shared: žádná data', false);
      return;
    }
    const snap = await r.json();
    applySharedSnapshot(cfg, st, snap);

    // Alert for new top event (VIEW only). HOST already shows alerts from realtime websocket.
    const top = st.events && st.events[0];
    const topId = top && top.id ? top.id : null;
    if(isHostMode(cfg)) {
      lastSharedTopEventId = topId;
      sharedFirstSync = false;
    } else if(sharedFirstSync){
      lastSharedTopEventId = topId;
      sharedFirstSync = false;
    } else if(topId && topId !== lastSharedTopEventId){
      lastSharedTopEventId = topId;
      showAlert({
        kind: top.kind || 'other',
        title: top.title || 'Event',
        subtitle: top.meta || top.subtitle || '',
        addSeconds: Math.round(top.addSeconds || 0),
        meta: top.meta || ''
      }, cfg);
    }

    setConn(cfg.hostMode ? 'shared: HOST' : 'shared: VIEW', true);
  }catch(e){
    console.warn('sharedFetch failed', e);
    setConn('shared: offline', false);
  } finally {
    renderAll();
  }
}

async function sharedPush(cfg, st){
  const key = (cfg.adminKey || '').trim();
  if(!key){
    setConn('shared: chybí admin key', false);
    return;
  }
  try{
    const payload = snapshotForShare(cfg, st);
    const r = await fetch(apiUrl('push', cfg), {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify(payload)
    });
    if(!r.ok){
      const t = await r.text().catch(()=> '');
      console.warn('sharedPush bad response', r.status, t);
      setConn('shared: push error', false);
      return;
    }
    setConn('shared: HOST', true);
  }catch(e){
    console.warn('sharedPush failed', e);
    setConn('shared: push offline', false);
  }
}

async function sharedReset(cfg){
  const key = (cfg.adminKey || '').trim();
  if(!key){ toast('Chybí Admin key'); return; }
  const r = await fetch(apiUrl('reset', cfg), { method:'POST', headers: { 'x-admin-key': key } });
  if(r.ok){ toast('Sdílená data resetnuta'); } else { toast('Reset selhal'); }
}

function markSharedDirty(){
  if(!cfg.sharedEnabled || !cfg.hostMode) return;
  sharedDirty = true;
  if(sharedPushTimer) return;
  sharedPushTimer = setTimeout(async ()=>{
    sharedPushTimer = null;
    if(!sharedDirty) return;
    sharedDirty = false;
    await sharedPush(cfg, st);
  }, 250);
}

function stopSharedPoll(){
  if(sharedPollTimer){
    clearInterval(sharedPollTimer);
    sharedPollTimer = null;
  }
}

function startSharedPoll(){
  stopSharedPoll();
  sharedFirstSync = true;
  sharedPollTimer = setInterval(()=>sharedFetch(cfg, st), clamp(Number(cfg.sharedPollMs || 1000), 250, 10000));
  sharedFetch(cfg, st);
}

function reconfigureRealtime(){
  applyModeUI(cfg);

  if(cfg.sharedEnabled){
    // Shared mode
    if(cfg.hostMode){
      stopSharedPoll();

      // HOST: pull current shared state once (so reload continues), then ensure timer is running.
      sharedFetch(cfg, st).finally(()=>{
        if(!st.running){
          // start automatically (no Start/Pause/Reset buttons)
          startTimer(st);
        }
        saveState(st);
        renderAll();

        // Connect to StreamElements and push state for viewers
        if(cfg.streamElementsJwt) connect(cfg, st); else setConn('shared: chybí JWT', false);
        sharedPush(cfg, st);
      });

    } else {
      // VIEWER: polls shared state, no websocket, no token
      try{ if(ws) ws.close(); }catch{}
      ws = null;
      startSharedPoll();
    }
  } else {
    // Local mode (for testing)
    stopSharedPoll();
    if(cfg.streamElementsJwt){
      connect(cfg, st);
    } else {
      setConn('offline', false);
    }
  }
}


function markProcessed(st, id){
  if(!id) return false;
  if(st.processedIds[id]) return false;
  st.processedIds[id] = now();
  return true;
}

function parseTier(raw){
  const v = String(raw ?? '').toLowerCase();
  if(['1','tier1','t1','1000','prime','primegaming'].includes(v)) return 1;
  if(['2','tier2','t2','2000'].includes(v)) return 2;
  if(['3','tier3','t3','3000'].includes(v)) return 3;
  // Sometimes it's already a number
  const n = Number(raw);
  if(n===1||n===2||n===3) return n;
  if(n===1000) return 1;
  if(n===2000) return 2;
  if(n===3000) return 3;
  return 1;
}

function addEvent(st, evt){
  st.events.unshift({ ...evt, id: evt.id || uid(), ts: now() });
  st.events = st.events.slice(0, 60);
  markSharedDirty();
}

function maybeUnlockRewards(cfg, st){
  const total = st.donateTotal;
  const unlocked = REWARDS.filter(r => total >= r.amount).map(r=>r.amount);
  const newest = unlocked.length ? Math.max(...unlocked) : 0;
  if(newest > st.lastRewardUnlocked){
    st.lastRewardUnlocked = newest;
    markSharedDirty();
    const r = REWARDS.find(x=>x.amount === newest);
    if(r){
      toast(`✅ Reward splněn: ${r.title} (${fmtMoneyCZK(r.amount)})`);
      showAlert({ kind:'donate', title:`Reward splněn: ${r.title}`, subtitle: fmtMoneyCZK(r.amount), addSeconds: 0 }, cfg);
    }
  }
}

function handleTipMessage(msg, cfg, st){
  // Dedup via donation _id / transactionId / message id
  const donation = msg?.data?.donation;
  if(!donation) return;
  const id = msg?.data?._id || msg?.data?.transactionId || msg.id;
  if(!markProcessed(st, id)) return;

  const amount = Number(donation.amount || 0);
  const currency = donation.currency || cfg.currency || 'CZK';
  const username = donation.user?.username || donation.user?.displayName || 'anon';
  const text = donation.message || '';

  // Add time: configured as per-100
  const per100 = cfg.timeRules?.donatePer100?.amount ?? 100;
  const minutes = cfg.timeRules?.donatePer100?.minutes ?? 15;
  const addSeconds = Math.max(0, (amount / per100) * (minutes * 60));

  // money tracking: only count configured currency as CZK by default
  if(String(currency).toUpperCase() === String(cfg.currency).toUpperCase()){
    st.donateTotal += amount;
  }else{
    // still show event, but do not add to CZK goal by default
    console.warn('Donation currency mismatch, not adding to goal:', currency);
  }

  addTime(st, addSeconds);

  const title = `${username} poslal/a donate`;
  const meta = `${Math.round(amount)} ${currency}`;
  addEvent(st, {
    kind: 'donate',
    title,
    subtitle: text ? text : '—',
    meta,
    addSeconds: Math.round(addSeconds),
  });

  if(cfg.autoStartOnFirstEvent && !st.running){
    startTimer(st);
  }

  showAlert({ kind:'donate', title, subtitle: meta, addSeconds: Math.round(addSeconds), meta }, cfg);
  maybeUnlockRewards(cfg, st);
}

function handleActivityMessage(msg, cfg, st){
  const data = msg.data;
  if(!data) return;

  // msg.id should be unique
  if(!markProcessed(st, msg.id)) return;

  const type = data.type;
  const d = data.data || {};

  // Tips can also appear here; we avoid double counting by preferring channel.tips.
  if(type === 'tip') return;

  if(type === 'subscriber'){
    const tier = parseTier(d.tier ?? d.sub_tier ?? d.plan ?? d.subTier);
    const minutes = cfg.timeRules?.subTierMinutes?.[tier] ?? 10;
    const addSeconds = minutes * 60;

    const name = d.displayName || d.username || d.user || 'sub';
    const isGift = !!(d.gifted || d.isGift || d.sender || d.gifter || d.from);
    const gifter = d.sender || d.gifter || d.from || '';

    const title = isGift ? `${gifter || 'Někdo'} daroval sub` : `${name} sub`;
    const meta = `T${tier} +${minutes} min`;

    addTime(st, addSeconds);
    addEvent(st, { kind: isGift ? 'giftsub' : 'sub', title, subtitle: isGift ? `pro: ${name}` : '—', meta, addSeconds });

    if(cfg.autoStartOnFirstEvent && !st.running){
      startTimer(st);
    }

    showAlert({ kind: isGift ? 'giftsub' : 'sub', title, subtitle: meta, addSeconds, meta }, cfg);
    return;
  }

  if(type === 'communityGiftPurchase'){
    const tier = parseTier(d.tier ?? d.sub_tier ?? d.plan ?? d.subTier);
    const minutes = cfg.timeRules?.subTierMinutes?.[tier] ?? 10;
    const count = Number(d.amount ?? d.count ?? d.quantity ?? 1);
    const addSeconds = Math.max(0, Math.round(count * minutes * 60));

    const gifter = d.displayName || d.username || d.sender || d.gifter || 'Někdo';
    const title = `${gifter} daroval/a ${count} subů`;
    const meta = `T${tier} x${count} (+${minutes} min)`;

    addTime(st, addSeconds);
    addEvent(st, { kind: 'giftsub', title, subtitle: '—', meta, addSeconds });

    if(cfg.autoStartOnFirstEvent && !st.running){
      startTimer(st);
    }

    showAlert({ kind:'giftsub', title, subtitle: meta, addSeconds, meta }, cfg);
    return;
  }

  if(type === 'cheer' || type === 'cheerPurchase'){
    const bits = Number(d.amount ?? d.bits ?? d.quantity ?? 0);
    const secPer = Number(cfg.timeRules?.bitsSecondsPerBit ?? 1);
    const addSeconds = Math.max(0, Math.round(bits * secPer));
    const name = d.displayName || d.username || 'anon';

    const title = `${name} cheer`;
    const meta = `${bits} bits (+${fmtHMS(addSeconds)})`;

    addTime(st, addSeconds);
    addEvent(st, { kind: 'bits', title, subtitle: '—', meta, addSeconds });

    if(cfg.autoStartOnFirstEvent && !st.running){
      startTimer(st);
    }

    showAlert({ kind:'bits', title, subtitle: `${bits} bits`, addSeconds, meta }, cfg);
    return;
  }

  // Others: follow, raid, etc. Optional: show feed only
  if(type === 'follow'){
    const name = d.displayName || d.username || 'follow';
    addEvent(st, { kind:'other', title:`${name} follow`, subtitle:'—', meta:'', addSeconds:0 });
  }
}

// --- Settings modal ---
function openModal(){ el.modal.setAttribute('aria-hidden','false'); }
function closeModal(){ el.modal.setAttribute('aria-hidden','true'); }

function openRewards(){ el.rewardsModal.setAttribute('aria-hidden','false'); }
function closeRewards(){ el.rewardsModal.setAttribute('aria-hidden','true'); }

function fillSettings(cfg){
  el.setChannel.value = cfg.twitchChannel || '';
  el.setJwt.value = cfg.streamElementsJwt || '';
  el.setShared.checked = !!cfg.sharedEnabled;
  el.setHost.checked = !!cfg.hostMode;
  el.setAdmin.value = cfg.adminKey || '';
  el.setStart.value = fmtHMS(cfg.startingTimeSeconds);
  el.setBits.value = Number(cfg.timeRules?.bitsSecondsPerBit ?? 1);
  el.setDonate.value = Number(cfg.timeRules?.donatePer100?.minutes ?? 15);
  el.setTheme.value = cfg.theme || 'purple';
  el.setShowStream.checked = !!cfg.showStream;
  el.setShowChat.checked = !!cfg.showChat;
  el.setSound.checked = !!cfg.soundEnabled;
  el.setVol.value = Math.round(clamp((cfg.volume ?? 0.6) * 100, 0, 100));
}

function applySettingsFromUI(cfg){
  cfg.twitchChannel = el.setChannel.value.trim() || cfg.twitchChannel;
  cfg.streamElementsJwt = el.setJwt.value.trim();

  cfg.sharedEnabled = !!el.setShared.checked;
  cfg.hostMode = !!el.setHost.checked;
  cfg.adminKey = (el.setAdmin.value || '').trim();

  const hms = parseHMS(el.setStart.value);
  if(hms != null) cfg.startingTimeSeconds = hms;

  cfg.timeRules.bitsSecondsPerBit = clamp(Number(el.setBits.value || 0), 0, 9999);
  cfg.timeRules.donatePer100.minutes = clamp(Number(el.setDonate.value || 0), 0, 9999);

  cfg.theme = el.setTheme.value;
  cfg.showStream = el.setShowStream.checked;
  cfg.showChat = el.setShowChat.checked;
  cfg.soundEnabled = el.setSound.checked;
  cfg.volume = clamp(Number(el.setVol.value || 0) / 100, 0, 1);

  return cfg;
}

// --- Main ---
function applyUrlOverrides(cfg){
  try{
    const q = new URLSearchParams(window.location.search);
    const ch = q.get('channel');
    if(ch) cfg.twitchChannel = ch.trim();

    const mode = (q.get('mode') || '').toLowerCase();
    const isView = q.get('view') === '1' || mode === 'view' || mode === 'viewer';
    const isHost = q.get('host') === '1' || mode === 'host';
    if(isView || isHost){
      cfg.sharedEnabled = true;
      cfg.hostMode = !!isHost;
      if(isView) cfg.soundEnabled = false;
    }
  }catch{}
  return cfg;
}

let cfg = applyUrlOverrides(loadConfig());
let st = loadState(cfg);

function hardClear(){
  localStorage.removeItem(LS_KEY);
  localStorage.removeItem(CFG_KEY);
  cfg = deepClone(DEFAULT_CONFIG);
  st = defaultState(cfg);
  setTheme(cfg);
  renderEmbeds(cfg);
  renderAll();
  toast('Data vymazána');
}

function renderAll(){
  setTheme(cfg);
  setVolume(cfg);
  renderTimer(st);
  renderGoals(st);
  renderFeed(cfg, st);
  slideshowNext(cfg, st);
  renderRewardsList(st);
}

// UI wire
el.btnSettings.addEventListener('click', ()=>{ if(isViewMode(cfg)) return; fillSettings(cfg); openModal(); });
el.btnClose.addEventListener('click', closeModal);
el.modalBackdrop.addEventListener('click', closeModal);

el.btnRewards.addEventListener('click', ()=>{ renderRewardsList(st); openRewards(); });
el.btnRewardsClose.addEventListener('click', closeRewards);
el.rewardsBackdrop.addEventListener('click', closeRewards);

el.btnSave.addEventListener('click', ()=>{
  cfg = applySettingsFromUI(cfg);
  saveConfig(cfg);
  reconfigureRealtime();

  // adjust state if starting time changed and timer not running and no progress
  if(!st.running && st.totalTimeAddedSeconds === 0 && st.events.length === 0){
    st.timeRemainingSeconds = cfg.startingTimeSeconds;
  }

  renderEmbeds(cfg);
  renderAll();
  restartSlideshow();
  closeModal();
  toast('Uloženo');
});

el.btnReconnect.addEventListener('click', ()=>{
  cfg = applySettingsFromUI(cfg);
  saveConfig(cfg);
  reconfigureRealtime();
  toast('Aktualizováno');
});

el.btnResetShared?.addEventListener('click', async ()=>{
  cfg = applySettingsFromUI(cfg);
  saveConfig(cfg);
  if(!cfg.sharedEnabled || !cfg.hostMode){
    toast('Zapni Sdílený režim + HOST mód');
    return;
  }
  if(confirm('Opravdu resetnout sdílená data pro všechny?')){
    await sharedReset(cfg);
    // also push fresh empty snapshot
    st = defaultState(cfg);
    saveState(st);
    await sharedPush(cfg, st);
    renderAll();
  }
});

el.btnClear.addEventListener('click', ()=>{
  if(confirm('Opravdu vymazat data (timer, donate, feed, token, nastavení)?')){
    hardClear();
  }
});

el.btnAudio.addEventListener('click', ()=>armAudio(cfg));

    saveState(st);
    renderTimer(st);
  }
});

// Debug simulated events
el.btnTestSub?.addEventListener('click', ()=>{
  const minutes = cfg.timeRules?.subTierMinutes?.[1] ?? 10;
  const addSeconds = minutes*60;
  addTime(st, addSeconds);
  addEvent(st, { kind:'sub', title:'(TEST) T1 sub', subtitle:'—', meta:`T1 +${minutes} min`, addSeconds });
  if(cfg.autoStartOnFirstEvent && !st.running) startTimer(st);
  showAlert({ kind:'sub', title:'(TEST) T1 sub', subtitle:`T1 +${minutes} min`, addSeconds }, cfg);
});

el.btnTestBits?.addEventListener('click', ()=>{
  const bits = 250;
  const addSeconds = bits * Number(cfg.timeRules?.bitsSecondsPerBit ?? 1);
  addTime(st, addSeconds);
  addEvent(st, { kind:'bits', title:'(TEST) 250 bits', subtitle:'—', meta:`${bits} bits`, addSeconds });
  if(cfg.autoStartOnFirstEvent && !st.running) startTimer(st);
  showAlert({ kind:'bits', title:'(TEST) 250 bits', subtitle:`${bits} bits`, addSeconds }, cfg);
});

el.btnTestDonate?.addEventListener('click', ()=>{
  const amount = 300;
  const per100 = cfg.timeRules?.donatePer100?.amount ?? 100;
  const minutes = cfg.timeRules?.donatePer100?.minutes ?? 15;
  const addSeconds = Math.round((amount/per100) * minutes * 60);
  st.donateTotal += amount;
  addTime(st, addSeconds);
  addEvent(st, { kind:'donate', title:'(TEST) donate', subtitle:'—', meta:`${amount} ${cfg.currency}`, addSeconds });
  if(cfg.autoStartOnFirstEvent && !st.running) startTimer(st);
  showAlert({ kind:'donate', title:'(TEST) donate', subtitle:`${amount} ${cfg.currency}`, addSeconds }, cfg);
  maybeUnlockRewards(cfg, st);
});

// Init
setTheme(cfg);
renderEmbeds(cfg);
renderAll();

// Loops
let slideshowTimer = null;
function restartSlideshow(){
  if(slideshowTimer) clearInterval(slideshowTimer);
  slideshowTimer = setInterval(()=>{ slideshowNext(cfg, st); saveState(st); }, cfg.slideshowIntervalMs);
}

restartSlideshow();

// Tick loop
setInterval(()=>{
  tick(cfg, st);
  renderFeed(cfg, st);
  saveState(st);
}, 250);

// Connect / shared
reconfigureRealtime();

// save on unload
window.addEventListener('beforeunload', ()=>saveState(st));
