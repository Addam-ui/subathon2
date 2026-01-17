import { getStore } from "@netlify/blobs";
import { sanitizeChannel, jsonResponse, requireAdmin } from "./_utils.js";

function clamp(n, a, b){
  n = Number(n);
  if(!Number.isFinite(n)) return a;
  return Math.min(b, Math.max(a, n));
}

function sanitizeSnapshot(channel, body){
  const state = body?.state || {};
  const events = Array.isArray(state.events) ? state.events.slice(0, 60) : [];
  const cleanEvents = events.map(e => ({
    id: String(e?.id || ''),
    kind: String(e?.kind || 'other'),
    title: String(e?.title || ''),
    subtitle: String(e?.subtitle || ''),
    meta: String(e?.meta || ''),
    addSeconds: clamp(e?.addSeconds, 0, 999999),
    ts: clamp(e?.ts, 0, 9e15),
  })).filter(e => e.id || e.title);

  const running = !!state.running;
  const endAtMs = running && state.endAtMs != null ? clamp(state.endAtMs, 0, 9e15) : null;

  return {
    v: 1,
    channel,
    updatedAt: Date.now(),
    state: {
      running,
      endAtMs,
      timeRemainingSeconds: clamp(state.timeRemainingSeconds, 0, 99999999),
      totalTimeAddedSeconds: clamp(state.totalTimeAddedSeconds, 0, 99999999),
      donateTotal: clamp(state.donateTotal, 0, 999999999),
      events: cleanEvents,
      lastRewardUnlocked: clamp(state.lastRewardUnlocked, 0, 999999999),
    }
  };
}

export default async (req) => {
  if(req.method !== 'POST'){
    return new Response('Method Not Allowed', { status: 405 });
  }

  const auth = requireAdmin(req);
  if(!auth.ok) return auth.res;

  const url = new URL(req.url);
  const channel = sanitizeChannel(url.searchParams.get('channel'));

  let body;
  try{
    body = await req.json();
  }catch{
    return jsonResponse({ ok:false, error:"bad_json" }, 400);
  }

  const snap = sanitizeSnapshot(channel, body);

  const store = getStore("subathon");
  const key = `state/${channel}`;
  await store.setJSON(key, snap);

  return jsonResponse({ ok:true, channel, updatedAt: snap.updatedAt });
};
