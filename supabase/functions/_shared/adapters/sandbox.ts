// Sandbox / dry-run adapter: works with no developer credentials. Nothing leaves Antzy; results are clearly marked simulated.
import type { NetworkAdapter, Network, PublishInput, PublishResult, Stats } from './types.ts';
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
export function sandboxAdapter(network: Network): NetworkAdapter {
  return {
    network, requiredConfig: [],
    async authUrl() { throw new Error('Sandbox connections do not use a login page'); },
    async exchange() { throw new Error('Sandbox connections do not use a login page'); },
    async publish(i: PublishInput): Promise<PublishResult> {
      const id = `sandbox-${network}-${i.post.idempotency_key.slice(0, 12)}`; // same key → same id: retries cannot duplicate
      return { state: 'posted', networkPostId: id, url: null, note: 'Simulated in sandbox mode. Nothing was sent to ' + network + '.' };
    },
    async insights(p): Promise<Stats> {
      const h = hash(p.networkPostId), days = Math.max(1, (Date.now() - Date.parse(p.post.created_at)) / 864e5);
      const growth = Math.min(1, Math.log10(1 + days * 3) / 1.3);
      const base = [400, 900, 1600, 3200, 9000][h % 5];
      const views = Math.round(base * growth * (0.6 + (h % 100) / 80));
      const likes = Math.round(views * (0.03 + (h % 7) / 200));
      return { views, reach: Math.round(views * 0.82), likes, comments: Math.round(likes * 0.06), shares: Math.round(likes * ((h % 13) / 100)),
        saves: Math.round(likes * ((h % 11) / 90)), skipRate: network === 'instagram' ? 25 + (h % 35) : null, avgWatchSec: 6 + (h % 14), lengthSec: 24 };
    }
  };
}
