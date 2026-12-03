/* Reels Coach – content data.
   Source: "The Viral Reels Playbook — 2026 Edition", Buzzfy Research (© 2026 Buzzfy).
   Everything below is a short summary in our own words with the playbook's numbers; for personal use. */
window.RC = window.RC || {};

RC.SOURCE = 'The Viral Reels Playbook — 2026 Edition · Buzzfy Research, 2026';

/* ---------- Presets (editable in Settings) ---------- */
RC.PRESETS = {
  hecg: {
    label: 'HECG', brand: 'HECG', handle: '@hecg.elisa.my', site: 'hecg.my', tagline: '赢在时机',
    niche: 'Chinese metaphysics tools for timing wealth, business and other key decisions',
    slots: { topic: 'timing a business decision', audience: 'business owners', problem: 'picking dates by guesswork',
             result: '', number: '3', thing: 'this timing chart', moment: 'the deal was signed on the wrong day' }
  },
  buatnow: {
    label: 'BuatNow', brand: 'BuatNow', handle: '', site: 'buatnow.com', tagline: '',
    niche: 'SME platform: POS, accounts and e-Invoice, expense claims, payroll, fleet and hiring',
    slots: { topic: 'running payroll and claims', audience: 'small business owners', problem: 'doing payroll in spreadsheets',
             result: '', number: '3', thing: 'this payslip screen', moment: 'payday arrived and the numbers were wrong' }
  },
  realm: {
    label: 'REALM', brand: 'REALM', handle: '', site: '', tagline: '',
    niche: 'Personalised BaZi / ZWDS books',
    slots: { topic: 'reading your own chart', audience: 'first-time readers', problem: 'guessing what your chart means',
             result: '', number: '3', thing: 'this page of the book', moment: 'she opened her chart for the first time' }
  },
  custom: {
    label: 'Custom', brand: 'My brand', handle: '', site: '', tagline: '', niche: '',
    slots: { topic: '', audience: '', problem: '', result: '', number: '3', thing: '', moment: '' }
  }
};

RC.SLOTS = [
  { k: 'topic',    label: 'Topic / what you do',   hint: 'e.g. timing a business decision' },
  { k: 'audience', label: 'Who it is for (plural)', hint: 'e.g. business owners' },
  { k: 'problem',  label: 'Their problem (…ing)',   hint: 'e.g. picking dates by guesswork' },
  { k: 'result',   label: 'A real, specific result', hint: 'a number or outcome you can back up' },
  { k: 'number',   label: 'A number',               hint: 'e.g. 3' },
  { k: 'thing',    label: 'The thing on screen',    hint: 'e.g. this timing chart' },
  { k: 'moment',   label: 'A peak moment',          hint: 'e.g. the deal was signed on the wrong day' }
];

/* ---------- Hook Lab: 8 families (lines are our own templates inspired by each family) ---------- */
RC.FAMILIES = [
  { id: 1, name: 'Peak first', stat: 'Opening on the best moment kept 5–10 more viewers in 100 for stories, fails and comedy.',
    best: 'Stories, fails, pranks, reveals, comedy. Not for aesthetic or step-by-step reels.',
    lines: [
      '{moment}. Here’s the hour before.',
      'Three seconds before this, everything looked fine. Then {moment}.',
      'Nobody said a word when {moment}.',
      'This is the moment {moment}. Let me rewind.',
      'Day 1 vs day {number}: {moment}.',
      'I didn’t see it coming when {moment}.'
    ] },
  { id: 2, name: 'The specific result', stat: 'Exact numbers, names and results scored highest in the playbook’s hook model.',
    best: 'Transformations, experiments, money, anything with a before and after.',
    lines: [
      '{result}. Here’s exactly how.',
      '{number} changes. One result: {result}.',
      'I tried {topic} for {number} weeks. {result}.',
      'This is what {topic} did for me: {result}.',
      '{number} minutes on {topic}, and {result}.',
      'From stuck to {result}, with one change to {topic}.'
    ] },
  { id: 3, name: 'The open question', stat: 'Openings that gave the whole point away at once were skipped more.',
    best: 'Insider knowledge from your job. Pay it off before the end.',
    lines: [
      'Nobody tells {audience} this about {topic}.',
      'The part of {topic} nobody sees.',
      'I almost didn’t post this about {topic}.',
      'The first thing I check before {topic}.',
      'The real reason you keep {problem}.',
      'Every insider knows this about {topic}. Most {audience} don’t.'
    ] },
  { id: 4, name: 'Needs the picture', stat: 'A line that only makes sense if people keep watching keeps thumbs still.',
    best: 'Anything visual: products, crafts, places, screens, charts.',
    lines: [
      'Watch what {thing} does next.',
      'Look closely at {thing}.',
      'Wait for the last second of this.',
      'Keep your eyes on the corner of {thing}.',
      'Nobody believed {thing} could do this. So I filmed it.',
      'Same {topic}, two ways. Spot the difference.'
    ] },
  { id: 5, name: 'This is why / here’s how', stat: '“This is why / here’s how” openings ran about 1.3× the creator’s normal (small sample).',
    best: 'Explainers and fixes for a problem people already know they have.',
    lines: [
      'This is why {problem} backfires.',
      'Here’s how {audience} stop {problem}.',
      'Here’s what’s really going on with {topic}.',
      'This is how I handle {topic} in {number} steps.',
      'Here’s the fix for {problem}.',
      'This is why the quick way to handle {topic} goes wrong.'
    ] },
  { id: 6, name: 'POV & identity', stat: '“POV” captions ran 1.29× normal; identity reels get shared as “this is me / this is you”.',
    best: 'Relatable moments, jobs, life stages. Built to be sent.',
    lines: [
      'POV: you keep {problem}.',
      'POV: you’re one of the {audience} and it’s decision day.',
      'This one’s for {audience}.',
      'Things only {audience} understand about {topic}.',
      'You’re not bad at {topic}. You’re missing one thing.',
      'Send this to the friend who keeps {problem}.'
    ] },
  { id: 7, name: 'Numbered & useful', stat: 'A number in the first line ran 1.11× normal; lists and tutorials are the most-saved formats.',
    best: 'Tips, rankings, mistakes, checks. The most-saved formats.',
    lines: [
      '{number} things I’d tell other {audience} about {topic}.',
      '{number} mistakes {audience} make with {topic}.',
      'Save this: {number} checks before {topic}.',
      '{number} questions to ask before {topic}.',
      'Ranking {number} ways to handle {topic}.',
      '{number} things I’d stop doing in {topic}.'
    ] },
  { id: 8, name: 'Reply & dialogue', stat: 'Start inside a conversation, or answer a comment on screen. Someone else asks the question for you.',
    best: 'Answering comments, sequels, skits, anything with two voices.',
    lines: [
      'Replying to {user}: “no way that works.” Watch.',
      'Replying to {user}: “{topic} can’t be that simple.” Fine.',
      'Replying to {user}: “part 2?” Here it is.',
      '“So what are you actually thinking?” (start mid-conversation)',
      '“Do you want the good news or the bad news first?”',
      'Replying to {user}: “why does {topic} even matter?”'
    ] }
];
RC.USER_PH = '@username';

/* ---------- Opening checker word lists ---------- */
RC.GREETINGS = ['hey guys','hi guys','hello guys','hi everyone','hello everyone','hey everyone','hey there','hi there','hello there','welcome back','welcome to','hi i’m','hi i\'m','hello i’m','hello i\'m','my name is','so today','today i','in this video','in today','hai semua','hi semua','hello semua','hai korang','selamat datang','大家好','各位好','哈喽','哈囉','你好','欢迎','歡迎','今天我','今天要'];
RC.PROMO = ['buy now','shop now','book now','sign up','register now','link in bio','dm me','whatsapp','limited time','limited offer','% off','discount','promo','sale','use code','free trial','daftar','beli sekarang','优惠','折扣','立即','限时','報名','报名'];

/* ---------- Formats (breakout chance vs the creator's own normal) ---------- */
RC.FORMATS = [
  { k: 'story',   name: 'Story',          x: 1.20, good: true,  recipe: 'Peak → setup → turn → payoff. One person, one problem, one change. Under a minute is plenty.' },
  { k: 'raw',     name: 'Raw footage',    x: 1.11, good: true,  recipe: 'Real, unpolished, as it happened. Add one line of on-screen text that says why it matters.' },
  { k: 'tut',     name: 'Tutorial',       x: 1.08, good: true,  recipe: 'Result first → steps → result again. Keep the natural build; number the steps and end on a recap frame.' },
  { k: 'list',    name: 'List',           x: 1.07, good: true,  recipe: 'Number in the first line → items → best one last. Save the strongest item for the end.' },
  { k: 'ba',      name: 'Before / after', x: 1.01, good: true,  recipe: 'Show the change itself. Under 1K followers this was the best format (1.25×).' },
  { k: 'show',    name: 'Showcase',       x: 0.97, good: false, recipe: 'Wrap the same footage in a story: someone wants something, something gets in the way, your footage is how it turns out.' },
  { k: 'talk',    name: 'Talking head',   x: 0.91, good: false, recipe: 'Burn captions in (4.6× median views in the playbook’s test), open on the point, and give it a story or a list spine.' },
  { k: 'montage', name: 'Montage',        x: 0.75, good: false, recipe: 'Turn it into a list (“3 things nobody told me about…”) or a before/after instead.' }
];

/* ---------- Draft scorer: criteria in the playbook's “where to spend effort” order ---------- */
RC.DRAFT_CRITERIA = [
  { k: 'open',   title: 'Opening line is short, specific, no hello', why: 'Skip rate under 30% vs a typical 57%: about 1 in 3 break out instead of 1 in 50.', fix: 'Delete everything before the first interesting word, move the result or twist to the front, cut to 8 words or fewer. Use the Hook Lab.' },
  { k: 'text1',  title: 'Words on screen from the very first frame', why: 'Reels with any on-screen text were 1.18× as likely to break out.', fix: 'Add a claim or promise at the top (“$12 vs $120”, “Wait for the last one”), not just a label. Keep it above the middle, clear of the buttons.' },
  { k: 'send',   title: 'I can name who would send this, and why', why: 'Breakouts get 1 share per 8 likes; typical reels 1 per 55.', fix: 'Make it more “this is so you”, more “you need this”, or more “you won’t believe this”, and name who it is for.' },
  { k: 'cap',    title: 'If I talk, captions are burned in', why: 'Same video, shown to strangers: 4.6× the median views with captions.', fix: 'Burn in bold, one colour, 2–4 words at a time, just above the middle. (Mark “not talking” if it does not apply.)', na: 'Not talking' },
  { k: 'story',  title: 'Something happens (story, change, list, result)', why: 'Story 1.20× vs montage 0.75× the creator’s normal.', fix: 'Wrap the footage in want → obstacle → turn. Or turn the montage into a list or a before/after.' },
  { k: 'cut',    title: 'Cut tight: pauses gone, starts mid-action, built to loop', why: 'Trimming 30–40% lost the fewest viewers (0.8 vs 5.4 points for untrimmed).', fix: 'Cut pauses and the walk into frame, save the payoff for the last second, watch it muted and at 1.5×.' },
  { k: 'caption',title: 'Real caption: hook line, story, one ask', why: 'A long caption 1.12× vs a blank one 0.78×.', fix: 'Line 1 = hook again with a number, lines 2–4 = the story behind it, line 5 = one ask (save, send or follow).' },
  { k: 'week',   title: 'Weekend slot, or not stacked within 6 hours of another post', why: 'Sat–Sun posts ran 1.10× normal; posts within 6 hours of the last ran 0.92×.', fix: 'Keep your weekend slots and give each reel its own day.', na: 'Not applicable' },
  { k: 'tags',   title: '1–5 specific hashtags', why: '1–5 hashtags 1.04× vs 6 or more 0.91×.', fix: 'Pick up to five specific tags (#trailrunningtips beats #fitness).' }
];
RC.SEND_REASONS = [
  { k: 'you',  name: '“This is so you”',          d: 'A relatable moment aimed at a specific person.' },
  { k: 'need', name: '“You need this”',           d: 'A tip, hack or warning people save and forward.' },
  { k: 'wow',  name: '“You won’t believe this”',  d: 'A surprise, fail or before/after to react to together.' }
];

/* ---------- Skip-rate bands (breakout chance) ---------- */
RC.SKIP_BANDS = [
  { lo: 0,  hi: 20, p: 51 }, { lo: 20, hi: 25, p: 44 }, { lo: 25, hi: 30, p: 32 }, { lo: 30, hi: 35, p: 20 },
  { lo: 35, hi: 40, p: 12 }, { lo: 40, hi: 45, p: 7 },  { lo: 45, hi: 50, p: 4 },  { lo: 50, hi: 55, p: 3 },
  { lo: 55, hi: 60, p: 2 }, { lo: 60, hi: 100, p: 1 }
];

/* ---------- 60-second check (pre-post checklist) ---------- */
RC.CHECKLIST = [
  { t: 'The first words are the most interesting thing I say', d: 'No hello, no name, no “so today”. Eight words or fewer.' },
  { t: 'Something is on screen in the first frame', d: 'Text, action or the payoff. Never a blank intro.' },
  { t: 'If I talk, it’s captioned', d: 'Burned in, bold, one colour, clear of the buttons.' },
  { t: 'Something happens', d: 'A story, a change, a list, a result. Not just a pretty clip.' },
  { t: 'It’s as short as it can be', d: 'Cut the pauses. Start mid-action. Would a third shorter work?' },
  { t: 'There’s a reason to rewatch', d: 'A last-second payoff, or an ending that runs back into the start.' },
  { t: 'Someone would send this to a specific person', d: 'Who? If I can’t name them, what would make it sendable?' },
  { t: 'The caption has a hook, a story and one ask', d: 'Save, send or follow. Plus 1–5 specific hashtags.' },
  { t: 'It’s not a straight repost', d: 'If it’s an old idea, the opening, captions or cut are new.' }
];

/* ---------- Fix-it order ---------- */
RC.FIXIT = [
  { q: 'Skip rate above your normal, or above 45%?', a: 'It’s the opening. Rewrite the first line, open on the peak moment, and get words on screen in frame one.', tool: '#hooks' },
  { q: 'Good skip rate, but under 5 shares per 100 likes?', a: 'It’s the payoff. Who would send this, and to whom? Make it more useful, more “this is so you”, or more surprising.', tool: '#check/draft' },
  { q: 'Talking, but no captions?', a: 'Add them. It’s the biggest single change the playbook measured.', tool: '' },
  { q: 'A montage or a showcase?', a: 'Wrap the same footage in a story: want, obstacle, turn.', tool: '#check/draft' },
  { q: 'Blank caption, or a wall of hashtags?', a: 'Use the five-line caption and 1–5 specific hashtags.', tool: '' },
  { q: 'Everything looks right?', a: 'Reach can be held back for reasons that have nothing to do with the reel. Post the next one; don’t rework your plan because of one post.', tool: '' }
];

/* ---------- Effort ladder ---------- */
RC.EFFORT = [
  ['Win the opening', 'Skip rate under 30% vs a typical 57%: 1 in 3 break out instead of 1 in 50'],
  ['Make it worth sending', 'Breakouts get 7× the shares per like of the same creator’s normal reels'],
  ['Caption your talking', '4.6× median views, same video with vs without burned-in captions'],
  ['Follow up a hit, fast', 'The next post after a breakout is 1.8× as likely to break out'],
  ['Tell a story, not a montage', '1.20× vs 0.75× the creator’s normal'],
  ['Write a real caption', 'A long caption vs a blank one: 1.12× vs 0.78×'],
  ['Post on the weekend', 'Sat–Sun vs weekdays: 1.10× vs 0.96×'],
  ['Keep hashtags to 1–5', '1.04× vs 0.91× for 6 or more']
];

/* ---------- Hot streak ---------- */
RC.STREAK_LIFT = [['Next post', 1.81, 1], ['2nd after', 1.63, 2], ['3rd after', 1.52, 3], ['5th after', 1.35, 5], ['10th after', 1.13, 10]];
RC.STREAK_STEPS = [
  { k: 'seq',   t: 'Post the sequel, not something new', d: 'Part 2, the other side of the story, or an answer to the top comment, ideally as a reply-to-comment reel.' },
  { k: 'f1',    t: 'First follow-up within 24 hours', d: '', due: 24 },
  { k: 'f2',    t: 'Second follow-up within 48 hours', d: 'Two posts inside the window beat one perfect post after it.', due: 48 },
  { k: 'ask',   t: 'Ask for the follow on the follow-ups', d: '“Follow for part 3.” New viewers are on your profile right now; follow asks ran 1.12× normal.' },
  { k: 'vein',  t: 'Next two weeks: make 3–5 more in the same vein', d: 'Change one thing at a time: the topic or the format, never both.', count: 5 },
  { k: 'calm',  t: 'Remember: one quiet post changes nothing', d: 'Don’t rework your plan because a follow-up didn’t land.' }
];
RC.SEQUEL_IDEAS = [
  'Part 2: pick up exactly where the hit ended.',
  'The other side of the story: the same moment from the other person.',
  'Answer the top comment with a reply-to-comment reel.',
  'Same format, new topic (change one thing, not both).',
  'Same topic, new format (change one thing, not both).'
];
RC.CONSISTENCY = [['7 or more', 7.7], ['5–7', 7.0], ['3–5', 6.0], ['2–3', 5.5], ['1–2', 4.8], ['Under 1', 3.9]];

/* ---------- Second life ---------- */
RC.REMAKE_CHANGES = [
  { k: 'open', t: 'New opening', d: 'Start on the peak moment, or rewrite the first line from the Hook Lab.' },
  { k: 'cap',  t: 'Captions burned in', d: 'If there’s talking and none yet — the change with the biggest measured effect.' },
  { k: 'cut',  t: 'Tighter cut (trim 20–40%)', d: '' },
  { k: 'reply',t: 'Reply to a comment on the original', d: 'Post the remake as the reply.' }
];
RC.LIFE_STAGES = [
  { k: 'cand',  name: 'Candidate' }, { k: 'remade', name: 'Remade' }, { k: 'trial', name: 'Trial posted' },
  { k: 'won',   name: 'Beat usual reach' }, { k: 'feed', name: 'Shared to feed' }, { k: 'v2', name: 'Version 2 made' }
];

/* ---------- 30-day plan ---------- */
RC.PLAN = [
  { week: 1, name: 'Find your winners', tasks: [
    'Score your last 50 reels with the scorecard.',
    'List every reel at 3×+ and every reel under 35% skip.',
    'Name the two formats they have in common. Those are yours now.' ] },
  { week: 2, name: 'Remake and test', tasks: [
    'Remake your top three with a new opening, captions and a tighter cut.',
    'Post them as Trial Reels. Keep the ones that beat your usual reach.',
    'Post one new reel a day in your two formats, using the swipe file.' ] },
  { week: 3, name: 'Chase the streak', tasks: [
    'Anything at 3×: follow-up within 48 hours.',
    'Answer your best comments with reply reels.',
    'Keep weekend slots. Don’t stack posts on the same afternoon.' ] },
  { week: 4, name: 'Double down', tasks: [
    'Rescore everything. Which hooks, formats and topics hit?',
    'Make a second version of every re-post that won.',
    'Plan next month around your top three ideas, not new ones.' ] }
];

/* ---------- Ten rules ---------- */
RC.RULES = [
  ['Win the first three seconds.', 'Reels where 30% or fewer swipe away break out 1 time in 3. The typical reel loses 57%.'],
  ['Make it worth sending.', 'Breakouts get 1 share per 8 likes; typical reels 1 per 55.'],
  ['Open on the payoff, not “hey guys”.', 'Greetings were the weakest opening measured. Short, specific first lines win.'],
  ['Tell a story.', 'Stories are the format most likely to break out: 1.2× the creator’s normal.'],
  ['Caption your talking.', 'Same video to strangers: the captioned copy got 4.6× the views.'],
  ['Earn the rewatch.', 'Reels watched past their full length break out 1 time in 4.'],
  ['Write a caption, keep hashtags to five.', 'Blank captions did worst; 6 or more hashtags did slightly worse than 1–5.'],
  ['When something hits, post more like it, fast.', 'The post right after a breakout is 1.8× as likely to break out too.'],
  ['Bring your hits back.', '9 in 10 re-posts that reached 100K were reels that had already hit once.'],
  ['Don’t wait for followers.', 'Most breakouts get more views than the account has followers.']
];

/* ---------- Chapters (summaries in our own words) ---------- */
RC.CHAPTERS = [
  { n: '00', title: 'How the data was made', big: '1 in 17', bigl: 'reels in the data broke out', tool: '',
    pts: [
      'A breakout = a reel with at least 5× the views of the creator’s normal (the middle of their last two years). Normal 800 → breakout 4,000+; normal 20,000 → 100,000+.',
      'Data: 531,037 reels from 7,416 creators, from Instagram’s own insights (Sept 2026).',
      '75% of creators had at least one breakout in 22 months; 54% had a reel at 10× their normal.',
      'The playbook learns only from winners: a low number can come from reasons that have nothing to do with the content, but a high number proves the reel was good.'
    ] },
  { n: '01', title: 'The first three seconds', big: '57% → 38%', bigl: 'skip rate: typical reel vs the same creators’ breakouts', tool: '#hooks',
    pts: [
      'Skip rate = the share of viewers who swipe away before the reel starts (Reel → View insights). Lower is better; aim for under 40%.',
      'Breakout chance by skip rate: under 20% → 51%; 30–35% → 20%; 40–45% → 7%; a typical 57% → about 1 in 50.',
      'Winning openings skip the hello (greetings were 17% less likely to break out), stay short (4 words or fewer beat normal; 25+ words fell 11% below), are specific, leave a question open, need the picture, and don’t sell.',
      'On-screen text from the first frame: 1.18× as likely to break out.',
      'Stories, fails, comedy and comparisons gained from opening on the peak moment (+3 to +9.8 points of skip rate saved). Aesthetic, mood and step-by-step reels did better with their natural opening.',
      'Rewrite in 30 seconds: delete everything before the first interesting word, move the result/number/twist to the front, cut to 8 words or fewer and leave the “how” unanswered.'
    ] },
  { n: '02', title: 'Built to be sent', big: '1 : 8', bigl: 'shares to likes on breakouts (vs 1 : 55 normally)', tool: '#check/num',
    pts: [
      'Shares are how reels reach strangers. Breakouts had 7× more shares per like, and 7 saves per 100 likes against under 2 on normal reels.',
      'Breakouts get slightly fewer likes per viewer, so the like count misleads. Track shares ÷ likes × 100. If you normally sit around 2 and one hits 10, study that one.',
      'Hold them and give them something to send: a reel under 35% skip with 8+ shares per 1,000 reached broke out 46% of the time.',
      'Caption asks: “Save this” 1.16×, “Follow for…” 1.12×, “Send / share / tag someone” 1.10×, no ask 1.00×. “Comment below” and “link in bio” added nothing.',
      'Three reasons people send: “this is so you”, “you need this”, “you won’t believe this”. Name who it’s for.',
      'Saves keep a reel alive. Tutorials (15.8 saves per 100 likes) and lists (12.2) are saved most. Number the steps, end on a recap frame, put details in the caption.'
    ] },
  { n: '03', title: 'Formats that travel', big: '1.20×', bigl: 'stories: the format most likely to break out', tool: '#check/draft',
    pts: [
      'Breakout chance vs your own normal: Story 1.20×, Raw footage 1.11×, Tutorial 1.08×, List 1.07×, Before/after 1.01×, Showcase 0.97×, Talking head 0.91×, Montage 0.75×.',
      'Showcases and montages are 44% of what gets posted; stories only 11%, so a story competes with fewer reels.',
      'You can keep showing your work: wrap it in the smallest story that works (someone wants something, something gets in the way, your footage is how it turns out).',
      'Story is first or second at every follower size and peaks for accounts with 1–5K followers. Under 1K, before/afters also did well; over 100K, raw footage was best.'
    ] },
  { n: '04', title: 'Length, loops and pace', big: '1 in 4', bigl: 'reels watched past full length became breakouts', tool: '#check/checklist',
    pts: [
      'Any length from 6 seconds to 2 minutes landed within about 5% of normal. 6–15s had a slight edge (1.04–1.05×), so did 90–120s (1.05×); under 6s had the least (0.91×).',
      'What matters is watch-through: average watch above 1.5× the length → 33% broke out; under 20% → 5%.',
      'Tighter is better: cutting 30–40% lost only 0.8 extra points of viewers, untouched reels lost 5.4.',
      'Make it loop: cut pauses and start mid-action, end on a line or image that leads into the first frame, save the payoff for the final second, watch it muted and at 1.5×.'
    ] },
  { n: '05', title: 'Words on the screen', big: '4.6×', bigl: 'median views with captions burned in', tool: '',
    pts: [
      'Cleanest test in the book: 557 reels posted twice to strangers, one copy captioned. Median views 1,041 vs 225; the captioned copy won in 404 of 553 pairs; skip rate 33% vs 44%.',
      'Caption style: burn them in, one colour, bold and plain, 2–4 words at a time, never on top of other text, from frame one, in the safe zone just above the middle.',
      'Not talking? Still use words: any on-screen text was 1.18×. Make it a claim or a promise, not a label. Voiceover was 1.07×.',
      'Reply to a comment with a reel: the comment-card version had median views of 862 vs 282 and won 69 of 114 pairs. Pick comments that doubt, dare or ask; answer by showing; keep the card near the top.'
    ] },
  { n: '06', title: 'The caption underneath', big: '1–5', bigl: 'hashtags did best', tool: '#check/draft',
    pts: [
      'Hashtags: 1–5 → 1.04×, none → 0.97×, 6+ → 0.91×. Length: long story 1.12×, a line or paragraph about 1.0×, blank 0.78×.',
      'Winning caption traits: “POV” 1.29×, @mention/collab 1.13×, a number 1.11×, a question 1.06×, emoji 1.06×.',
      'Five-line template: line 1 = the hook again with a number; lines 2–4 = the story behind it; line 5 = one ask (save, send or follow). Tag who’s in it, then 1–5 specific hashtags.'
    ] },
  { n: '07', title: 'Hot streaks', big: '1.8×', bigl: 'the post right after a breakout', tool: '#grow/streak',
    pts: [
      'Hits cluster: next post 1.81×, 2nd after 1.63×, 3rd 1.52×, 5th 1.35×, 10th 1.13×. The lift fades over about ten posts.',
      '48-hour protocol: keep 1–2 reels finished and waiting; when a reel hits 3× your normal, post the sequel (not something new), first follow-up inside 24 hours, second inside 48, ask for the follow on both; then make 3–5 more in the same vein, changing one thing at a time.',
      'Consistency: share of reels that broke out was 7.7% for 7+ posts a week vs 3.9% for under 1.',
      'Don’t post within 6 hours of the last one (0.92×). Weekend posts ran 1.10× normal.'
    ] },
  { n: '08', title: 'The second life', big: '35%', bigl: 'of re-posted 5×+ breakouts beat the creator’s usual reach', tool: '#grow/life',
    pts: [
      'Re-posted as Trial Reels (shown only to non-followers): original 5×+ → 35% beat usual reach; 2–5× → 15%; 1–2× → 7%. By original skip rate: under 30% → 37%; 30–40% → 26%; 40–50% → 16%.',
      'Re-posts that passed 100K almost all (9 in 10) came from reels that had already broken out.',
      'A winning re-post can win again: a new version beat usual reach 34% of the time vs 18% for first re-posts.',
      'Don’t straight re-upload — Instagram limits reach on repeats. Change at least two real things: opening, captions, cut, or reply to a comment.',
      'Process: find reels at 3×+ or skip rate under 35% → remake → post as a Trial Reel → if it beats your usual reach, share to your feed and make one more version.'
    ] },
  { n: '09', title: 'Small accounts go viral too', big: '64%', bigl: 'of breakouts got more views than the account had followers', tool: '',
    pts: [
      'A typical reel gets views from about 0.17× your follower count; a breakout gets about 1.85×.',
      'Creators with at least one breakout: under 1K followers 65%, 1–5K 74%, 5–10K 77%, 10–50K 81%, 50K+ 88%.',
      'Small accounts did best on strangers: Trial Reels beat their usual reach 21% of the time vs 13% for accounts over 100K.',
      'You don’t need an audience first. You need one reel strangers want to send.'
    ] }
];

/* ---------- Case files (our own short summaries) ---------- */
RC.CASES = [
  { n: 1, t: 'The seating chart you dig for', kind: 'Showcase turned experience', f: '304', v: '4.3M', x: '24,591×', len: '28s', skip: '22%', sh: 31,
    what: 'A wedding seating chart made of sand; guests brush it away to find their table.',
    why: 'A new object, a guest’s reaction instead of a pitch, and a small mystery you stay to see revealed.',
    steal: 'Film the first time someone touches your idea and let their reaction be the hook.' },
  { n: 2, t: 'The toothache joke', kind: '9-second story', f: '54K', v: '12.9M', x: '6,981×', len: '9s', skip: '', sh: 31,
    what: 'A two-line joke staged in a dental chair; it loops straight back to the question.',
    why: 'Setup by second 2, punchline by second 5, nothing before or after. Watched 110% of its length.',
    steal: 'Stage a classic two-line joke in your workplace and cut the moment it lands.' },
  { n: 3, t: 'Same food, four ways', kind: 'Rated list, no talking', f: '6.2K', v: '3.5M', x: '9,484×', len: '11s', skip: '', sh: 24,
    what: 'Foods cooked several ways, each rated Excellent, Good or Avoid on screen.',
    why: 'You pause to read the ratings (watch 123% of length). The reasoning sits in the caption; 7 saves per 10 likes.',
    steal: 'Show the same thing done 3–4 ways, rate each in one word, put the why in the caption.' },
  { n: 4, t: 'The stain everyone has', kind: 'Problem-first tutorial', f: '1.1K', v: '1.4M', x: '3,386×', len: '38s', skip: '', sh: 103,
    what: 'Opens on a familiar problem; the usual fix fails; then the real fix.',
    why: 'It opens with the viewer’s own problem in their words, and the caption names who to send it to.',
    steal: '“You know when [everyday problem]? The usual fix doesn’t work. Try this.” Then ask them to send it to someone specific.' },
  { n: 5, t: 'The client who wants everything', kind: 'Profession comedy', f: '11K', v: '4.0M', x: '2,779×', len: '48s', skip: '20%', sh: 12,
    what: 'A designer plays both sides of a meeting full of contradicting requests.',
    why: 'Dialogue from the first second puts you in a scene; an insider joke a whole profession sends around.',
    steal: 'Act out the request you hear most, playing both roles, start mid-sentence, end before anyone explains the joke.' },
  { n: 6, t: 'The fact that stops the scroll', kind: 'One sentence, business account', f: '10K', v: '1.9M', x: '2,983×', len: '8s', skip: '', sh: 19,
    what: 'One surprising, specific fact from a home-loan professional; that’s the whole reel.',
    why: 'A specific number and a surprising claim in five seconds; the offer waits in the caption.',
    steal: 'One surprising, specific fact from your field in one sentence. Put the offer in the caption.' },
  { n: 7, t: '“If someone has these five traits…”', kind: 'Identity list, 77 seconds', f: '26K', v: '1.7M', x: '5,859×', len: '77s', skip: '', sh: 22,
    what: 'Five traits of a good person, one per beat, numbered on screen.',
    why: 'Shared as a description of yourself or someone you love. A number is a promise that carried people through 77 seconds. Made in Portuguese: nothing here is English-only.',
    steal: '“According to [field], if someone has these [5] traits, they’re [flattering identity].” Number each one on screen.' },
  { n: 8, t: 'The rooster’s bad news', kind: 'Pet with a voice', f: '28K', v: '4.7M', x: '5,188×', len: '14s', skip: '', sh: 220,
    what: 'A backyard rooster “talks” through a well-known joke format and lands a pun.',
    why: 'A joke format everyone already knows in an unexpected voice; shares were more than twice the likes.',
    steal: 'Give your pet, product or object a voice, use a joke format people know, land the punchline in the last two seconds.' }
];
RC.CASE_COMMON = [
  'All eight had words on screen.',
  'None opened with a greeting: each started inside the moment.',
  'Every one held its opening: skip rates between 20% and 32%, vs 57% typical.',
  'Every one got sent: at least 12 shares per 100 likes (typical is about 2).',
  'Length didn’t decide it: under 8 seconds to 77.'
];
