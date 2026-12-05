import type { Network, NetworkAdapter } from './types.ts';
import { instagram } from './instagram.ts';
import { facebook } from './facebook.ts';
import { tiktok } from './tiktok.ts';
import { youtube } from './youtube.ts';
import { sandboxAdapter } from './sandbox.ts';
import { missing } from '../env.ts';
import { igFlow } from './instagram.ts';
export * from './types.ts';
export const LIVE: Record<Network, NetworkAdapter> = { instagram, facebook, tiktok, youtube };
export function adapterFor(network: Network, mode: 'live' | 'sandbox'): NetworkAdapter {
  return mode === 'sandbox' ? sandboxAdapter(network) : LIVE[network];
}
/** Settings still missing before a network can do a real login. */
export async function missingFor(n: Network): Promise<string[]> {
  const a = LIVE[n]; return a.missingConfig ? a.missingConfig() : missing(a.requiredConfig);
}
/** Which networks can do a real login right now, and what is missing for the others. */
export async function liveStatus() {
  const out: Record<string, { live: boolean; missing: string[] }> = {};
  for (const n of Object.keys(LIVE) as Network[]) { const m = await missingFor(n); out[n] = { live: m.length === 0, missing: m }; }
  (out.instagram as Record<string, unknown>).flow = await igFlow(); // 'unified' | 'instagram_login' | null: which permission list the app shows
  return out;
}
