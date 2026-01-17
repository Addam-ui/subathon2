import { getStore } from "@netlify/blobs";
import { sanitizeChannel, jsonResponse } from "./_utils.js";

export default async (req) => {
  const url = new URL(req.url);
  const channel = sanitizeChannel(url.searchParams.get('channel'));

  const store = getStore("subathon");
  const key = `state/${channel}`;

  const raw = await store.get(key, { consistency: "strong" });
  if(raw === null){
    return jsonResponse({ ok:false, error:"not_found", channel }, 404);
  }

  try{
    const data = JSON.parse(raw);
    return jsonResponse(data, 200);
  }catch{
    return jsonResponse({ ok:false, error:"corrupt_state", channel }, 500);
  }
};
