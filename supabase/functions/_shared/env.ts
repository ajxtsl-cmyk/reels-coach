// Config lookup: environment variable first, then Supabase Vault / private.config via a service-role-only RPC.
import { admin } from './db.ts';
// Cached for 60 s so a key added in Vault is picked up without a redeploy.
const cache = new Map<string, { v: string | null; at: number }>();
export async function cfg(name: string): Promise<string | null> {
  const e = Deno.env.get(name);
  if (e) return e;
  if (Deno.env.get('ANTZY_CONFIG_ENV_ONLY') === '1') return null; // unit tests: never reach Vault
  const c = cache.get(name);
  if (c && Date.now() - c.at < 60_000) return c.v;
  const { data, error } = await admin().rpc('srv_config', { k: name });
  const v = error ? null : (data as string | null);
  cache.set(name, { v, at: Date.now() });
  return v;
}
export async function missing(names: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const n of names) if (!(await cfg(n))) out.push(n);
  return out;
}
export const SUPABASE_URL = () => Deno.env.get('SUPABASE_URL')!;
export async function appUrl() { return (await cfg('ANTZY_APP_URL')) || 'https://ajxtsl-cmyk.github.io/reels-coach/'; }
export function callbackUrl(network: string) { return `${SUPABASE_URL()}/functions/v1/api/connect/callback/${network}`; }
