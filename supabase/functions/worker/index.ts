// Scheduled worker, called by pg_cron through pg_net with a shared secret (kept in Supabase Vault).
import { cfg } from '../_shared/env.ts';
import { json, fail } from '../_shared/http.ts';
import { safeEqual } from '../_shared/crypto.ts';
import { runPublish, runInsights, runTrending, runCleanup } from '../_shared/store.ts';
Deno.serve(async (req) => {
  const secret = await cfg('ANTZY_CRON_SECRET');
  const got = req.headers.get('x-antzy-cron') || '';
  if (!secret || !safeEqual(got, secret)) return fail('Forbidden', 403);
  const job = new URL(req.url).pathname.split('/').pop();
  try {
    if (job === 'publish') return json(await runPublish(undefined, 20));
    if (job === 'insights') return json(await runInsights());
    if (job === 'trending') return json(await runTrending());
    if (job === 'cleanup') return json(await runCleanup());
    return fail('Unknown job', 404);
  } catch (e) { console.error(job, e); return fail((e as Error).message, 500); }
});
