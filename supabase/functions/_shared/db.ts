import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';
let _admin: SupabaseClient | null = null;
export function admin(): SupabaseClient {
  if (!_admin) _admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  return _admin;
}
// The calling user, from the Authorization header (verified by Supabase Auth).
export async function userFrom(req: Request) {
  const h = req.headers.get('Authorization') || '';
  const jwt = h.replace(/^Bearer\s+/i, '');
  if (!jwt) return null;
  const { data, error } = await admin().auth.getUser(jwt);
  if (error || !data?.user) return null;
  return data.user;
}
export async function notify(ownerId: string, kind: string, message: string, action?: string, ref?: string) {
  await admin().from('notifications').insert({ owner_id: ownerId, kind, message, action: action ?? null, ref: ref ?? null });
}
export async function log(ownerId: string, postId: string | null, network: string | null, event: string, detail?: unknown) {
  await admin().from('publish_log').insert({ owner_id: ownerId, post_id: postId, network, event, detail: detail ?? null });
}
