export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-antzy-cron', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
export const fail = (message: string, status = 400, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
export async function fetchJson(url: string, init: RequestInit = {}) {
  const r = await fetch(url, init);
  const text = await r.text();
  let body: any; try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  return { ok: r.ok, status: r.status, body, headers: r.headers };
}
