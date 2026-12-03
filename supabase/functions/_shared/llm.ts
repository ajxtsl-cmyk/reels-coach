// Caption drafter interface. Uses an OpenAI-compatible chat endpoint when ANTZY_LLM_API_KEY is set, else the template drafter.
// The key stays on the server. Output is always a first draft the user approves.
import { cfg } from './env.ts';
import { draftCaptions } from './captions.js';
export interface DraftInput { brand: Record<string, any>; topic?: string; topicByLang?: Record<string, string>; hook?: string; cta?: string; ask?: string; langs: string[]; mix?: boolean; networks?: string[]; seed?: number }
export async function draft(input: DraftInput) {
  const base = draftCaptions(input);
  const key = await cfg('ANTZY_LLM_API_KEY');
  if (!key) return base;
  try {
    const url = (await cfg('ANTZY_LLM_BASE_URL')) || 'https://api.openai.com/v1';
    const model = (await cfg('ANTZY_LLM_MODEL')) || 'gpt-4o-mini';
    const sys = 'You write short social video captions for a Malaysian brand. For each requested language (ms = Bahasa Malaysia, en = English, zh = Simplified Chinese) return a hook line of 8 words or fewer with a number or specific detail, one or two short story lines, one ask (save, send or follow), and up to five specific hashtags. Never invent testimonials, prices or claims not given. Reply as JSON: {"byLang":{"<lang>":{"hook":"","story":"","ask":"","hashtags":[""]}},"title":""}';
    const r = await fetch(url + '/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, response_format: { type: 'json_object' }, temperature: 0.7, messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify({ brand: input.brand, topic: input.topic, topicByLang: input.topicByLang, hook: input.hook, cta: input.cta, langs: input.langs }) }] }) });
    if (!r.ok) return base;
    const j = JSON.parse((await r.json()).choices[0].message.content);
    const byLang: Record<string, any> = {};
    for (const l of input.langs) {
      const x = j.byLang?.[l]; if (!x) { byLang[l] = (base.byLang as Record<string, any>)[l]; continue; }
      const tags = (x.hashtags || []).slice(0, 5).map((t: string) => t.startsWith('#') ? t : '#' + t);
      byLang[l] = { hook: x.hook, story: x.story, ask: input.cta || x.ask, hashtags: tags, caption: [x.hook, x.story, input.cta || x.ask].filter(Boolean).join('\n') + (tags.length ? '\n\n' + tags.join(' ') : '') };
    }
    const main = byLang[input.langs[0]];
    return { ...base, byLang, caption: input.mix ? input.langs.map(l => byLang[l].caption).join('\n\n') : main.caption, title: String(j.title || main.hook).replace(/[<>]/g, '').slice(0, 100), drafter: 'llm' };
  } catch { return base; }
}
