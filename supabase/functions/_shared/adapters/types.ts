// One interface for every network: connect, publish, fetch insights. Add a fifth network by adding one file + a registry line.
export type Network = 'instagram' | 'facebook' | 'tiktok' | 'youtube';
export interface Account { id: string; name: string; kind?: string; followers?: number | null }
export interface ConnectResult {
  accessToken: string; refreshToken?: string | null; expiresAt?: string | null;
  account: Account; scopes?: string[]; meta?: Record<string, unknown>; trialReelsEligible?: boolean | null;
}
export interface PostRow {
  id: string; owner_id: string; network: Network; caption: string; title: string | null; hashtags: string[];
  options: Record<string, any>; idempotency_key: string; publish_state: Record<string, any>; dry_run?: boolean; created_at: string;
}
export interface VideoRef { url: string; sizeBytes?: number | null; durationSec?: number | null; mime?: string | null; bytes: () => Promise<Uint8Array> }
export interface PublishInput { post: PostRow; video: VideoRef | null; token: string; meta: Record<string, any>; resume: Record<string, any> }
export interface PublishResult { state: 'posted' | 'processing'; networkPostId?: string; url?: string | null; resume?: Record<string, any>; checkAfterSec?: number; note?: string }
export interface Stats { views?: number | null; reach?: number | null; likes?: number | null; comments?: number | null; shares?: number | null; saves?: number | null; skipRate?: number | null; avgWatchSec?: number | null; lengthSec?: number | null }
export interface NetworkAdapter {
  network: Network;
  /** env/Vault names this adapter needs for live use */
  requiredConfig: string[];
  /** optional: when an adapter accepts more than one set of settings, report what is missing for the recommended one */
  missingConfig?(): Promise<string[]>;
  authUrl(p: { state: string; redirectUri: string; codeChallenge: string }): Promise<string>;
  exchange(p: { code: string; redirectUri: string; codeVerifier: string }): Promise<ConnectResult>;
  refresh?(p: { refreshToken: string | null; accessToken: string; meta: Record<string, any> }): Promise<Partial<ConnectResult>>;
  publish(i: PublishInput): Promise<PublishResult>;
  insights(p: { networkPostId: string; token: string; meta: Record<string, any>; post: PostRow }): Promise<Stats>;
}
/** The network revoked or expired the login: mark the connection "needs reconnect", keep the post. */
export class AuthError extends Error { constructor(m: string) { super(m); this.name = 'AuthError'; } }
/** A daily or rate limit was reached: hold the post and tell the user. */
export class LimitError extends Error { constructor(m: string) { super(m); this.name = 'LimitError'; } }
/** Server is missing a developer key or app setting. */
export class SetupError extends Error { constructor(m: string) { super(m); this.name = 'SetupError'; } }
