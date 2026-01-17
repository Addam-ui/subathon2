export function sanitizeChannel(input){
  const raw = String(input || 'default').trim().toLowerCase();
  const safe = raw.replace(/[^a-z0-9_]/g, '').slice(0, 25);
  return safe || 'default';
}

export function jsonResponse(data, status=200, extraHeaders={}){
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    }
  });
}

export function requireAdmin(req){
  const expected = process.env.ADMIN_KEY;
  if(!expected){
    return { ok:false, res: new Response('Missing ADMIN_KEY env var on Netlify.', { status: 500 }) };
  }
  const provided = req.headers.get('x-admin-key')
    || (req.headers.get('authorization') || '').replace(/^Bearer\s+/i,'')
    || '';
  if(provided.trim() !== expected.trim()){
    return { ok:false, res: new Response('Unauthorized', { status: 401 }) };
  }
  return { ok:true };
}
