import { getStore } from "@netlify/blobs";
import { sanitizeChannel, jsonResponse, requireAdmin } from "./_utils.js";

export default async (req) => {
  if(req.method !== 'POST'){
    return new Response('Method Not Allowed', { status: 405 });
  }

  const auth = requireAdmin(req);
  if(!auth.ok) return auth.res;

  const url = new URL(req.url);
  const channel = sanitizeChannel(url.searchParams.get('channel'));

  const store = getStore("subathon");
  const key = `state/${channel}`;
  await store.delete(key);

  return jsonResponse({ ok:true, channel });
};
