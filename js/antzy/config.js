// Public configuration only. The publishable key is meant for browsers; row level security protects every table.
export const SUPABASE_URL = 'https://witiqhvwneakocpvbqyo.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_o4xeJQDqDYY_tYA7W3R3Ag_A8yS1U7B';
export const API = SUPABASE_URL + '/functions/v1/api';
export const SHARED = '../../supabase/functions/_shared/'; // shared rules used by the app and the server
export const MAX_UPLOAD_MB = 50; // Supabase free plan limit per file
