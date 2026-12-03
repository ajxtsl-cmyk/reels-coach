// Config lookup: environment variable first, then Supabase Vault / private.config via a service-role-only RPC.
import { admin } from './db.ts';
const cache = new Map<string, string | null>();
export async function cfg(name: string): Promise<string | null> {
  const e = Deno.env.get(name);
  if (e) return e;
  if (cache.has(name)) return cache.get(name)!;
  const { data, error } = await admin().rpc('srv_config', { k: name });
  const v = error ? null : (data as string | null);
  cache.set(name, v);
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
