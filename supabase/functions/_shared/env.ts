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
export const DEFAULT_APP_URL = 'https://ajxtsl-cmyk.github.io/reels-coach/';
// Where the app may be hosted. Extra origins (a custom domain, a different Pages project) go in ANTZY_APP_ORIGINS,
// comma-separated, e.g. "https://app.antzy.my,https://*.antzy-x.pages.dev".
const BUILT_IN_ORIGINS = ['https://ajxtsl-cmyk.github.io', 'https://antzy.pages.dev', 'https://*.antzy.pages.dev'];
function originMatches(origin: string, pattern: string) {
  pattern = pattern.trim().replace(/\/+$/, '');
  if (!pattern) return false;
  if (!pattern.includes('*')) return origin === pattern;
  const m = pattern.match(/^(https?):\/\/\*\.(.+)$/); // only a leading "*." wildcard, one label deep
  if (!m) return false;
  const u = new URL(origin);
  return u.protocol === m[1] + ':' && u.hostname.endsWith('.' + m[2]) && !u.hostname.slice(0, -(m[2].length + 1)).includes('.') && !u.port;
}
/** True when `candidate` is a page of an allowed Antzy front end (used for OAuth, checkout and portal return links). */
export async function isAllowedApp(candidate: string): Promise<boolean> {
  let u: URL; try { u = new URL(candidate); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  const extra = ((await cfg('ANTZY_APP_ORIGINS')) || '').split(',');
  const own = (await cfg('ANTZY_APP_URL')) || DEFAULT_APP_URL;
  if (u.origin === 'https://ajxtsl-cmyk.github.io' && !u.pathname.startsWith('/reels-coach/')) return false; // other repos on github.io are not ours
  return [...BUILT_IN_ORIGINS, new URL(own).origin, ...extra].some(p => originMatches(u.origin, p));
}
/** The app's base URL. Uses the page the user came from when it is an allowed front end, else ANTZY_APP_URL / GitHub Pages. */
export async function appUrl(candidate?: string | null): Promise<string> {
  if (candidate && await isAllowedApp(candidate)) { const u = new URL(candidate); return u.origin + u.pathname.replace(/index\.html$/, ''); }
  return (await cfg('ANTZY_APP_URL')) || DEFAULT_APP_URL;
}
export function callbackUrl(network: string) { return `${SUPABASE_URL()}/functions/v1/api/connect/callback/${network}`; }
