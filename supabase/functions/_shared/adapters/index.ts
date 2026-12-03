import type { Network, NetworkAdapter } from './types.ts';
import { instagram } from './instagram.ts';
import { facebook } from './facebook.ts';
import { tiktok } from './tiktok.ts';
import { youtube } from './youtube.ts';
import { sandboxAdapter } from './sandbox.ts';
import { missing } from '../env.ts';
export * from './types.ts';
export const LIVE: Record<Network, NetworkAdapter> = { instagram, facebook, tiktok, youtube };
export function adapterFor(network: Network, mode: 'live' | 'sandbox'): NetworkAdapter {
  return mode === 'sandbox' ? sandboxAdapter(network) : LIVE[network];
}
/** Which networks can do a real login right now, and what is missing for the others. */
export async function liveStatus() {
  const out: Record<string, { live: boolean; missing: string[] }> = {};
  for (const n of Object.keys(LIVE) as Network[]) { const m = await missing(LIVE[n].requiredConfig); out[n] = { live: m.length === 0, missing: m }; }
  return out;
}
