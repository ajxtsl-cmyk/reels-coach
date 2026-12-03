// Generated from video-kit.md by scripts/parse-video-kit.py. First test data: 5 brands.
export const KITS = [
 {
  "name": "BuatNow",
  "intro": "BuatNow videos sell time saved to job owners and \"Wang Ada.\" to workers. Hooks and CTAs are in BM with English; look stays your standard format.",
  "hooks": [
   {
    "code": "H1",
    "aud": "A1",
    "for": "Job owner",
    "local": "Paip bocor pukul 10 malam. Siapa awak nak call?",
    "lang": "BM",
    "en": "Pipe bursts at 10pm. Who do you call?"
   },
   {
    "code": "H2",
    "aud": "A1",
    "for": "Worker",
    "local": "Ada skill, tapi hujung minggu kosong?",
    "lang": "BM",
    "en": "Got a skill but an empty weekend?"
   },
   {
    "code": "H3",
    "aud": "A2",
    "for": "Job owner",
    "local": "Dah call 5 kontraktor, sorang pun tak angkat.",
    "lang": "BM",
    "en": "Called 5 contractors, nobody picked up."
   },
   {
    "code": "H4",
    "aud": "A2",
    "for": "Worker",
    "local": "Penat tunggu kerja masuk? Biar kerja cari awak.",
    "lang": "BM",
    "en": "Tired of waiting for jobs? Let jobs find you."
   },
   {
    "code": "H5",
    "aud": "A1",
    "for": "SME",
    "local": "Resit bersepah dalam laci? Hujung bulan mesti pening.",
    "lang": "BM",
    "en": "Receipts stuffed in a drawer? Month-end will hurt."
   },
   {
    "code": "H6",
    "aud": "A2",
    "for": "SME",
    "local": "Staf snap resit. Awak tak payah key in lagi.",
    "lang": "BM",
    "en": "Staff snap the receipt. You stop keying in."
   },
   {
    "code": "H7",
    "aud": "A3",
    "for": "Both",
    "local": "Pos kerja percuma. Daftar sebagai pekerja pun percuma.",
    "lang": "BM",
    "en": "Posting a job is free. Registering as a worker is free too."
   },
   {
    "code": "H8",
    "aud": "A3",
    "for": "Job owner",
    "local": "Satu WhatsApp, kerja awak sampai ke semua pekerja yang ada skill itu.",
    "lang": "BM",
    "en": "One WhatsApp and your job reaches every worker with that skill."
   },
   {
    "code": "H9",
    "aud": "A1",
    "for": "Job owner",
    "local": "Sofa baru beli. Macam mana nak bawa balik?",
    "lang": "BM",
    "en": "Just bought a sofa. How do you get it home?"
   },
   {
    "code": "H10",
    "aud": "A3",
    "for": "Worker",
    "local": "Buat kerja. Dapat wang. Wang Ada.",
    "lang": "BM",
    "en": "Do the job. Get paid. Wang Ada."
   }
  ],
  "content": [
   {
    "code": "M1",
    "type": "Demo",
    "aud": [
     "A2",
     "A3"
    ],
    "title": "Post a job by WhatsApp",
    "scenes": [
     "WhatsApp or Telegram your job and your price to BuatNow.",
     "BuatNow sends it to every registered worker with that skill.",
     "A worker replies yes.",
     "You pay a 50% deposit to BuatNow, and the worker receives 30% up front.",
     "The job gets done.",
     "You pay the balance with a 3% admin fee."
    ]
   },
   {
    "code": "M2",
    "type": "Teaching",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "Six jobs you can hand over",
    "scenes": [
     "BuatHome: repairs and work around the house.",
     "BuatClean: cleaning.",
     "BuatCar: workshops and car care.",
     "BuatChef: cooking.",
     "BuatQuick: last-minute, highly technical jobs.",
     "BuatDelivery: sofas, big items, Shopee and Lazada purchases by lorry."
    ]
   },
   {
    "code": "M3",
    "type": "Faceless demo",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "Business tools for SMEs",
    "scenes": [
     "A shop counter with a pile of paper receipts.",
     "BuatExpenses: staff photograph each receipt themselves.",
     "BuatKeeping: photograph POS sales, Touch 'n Go and bank statements.",
     "BuatFleet: for businesses that run vehicles.",
     "Your accountant gets the books as a month-end pack.",
     "Packages: Free, Basic RM 69 a month, Pro RM 119 a month."
    ]
   }
  ],
  "ctas": [
   {
    "code": "C1",
    "use": [
     "M1",
     "M2"
    ],
    "local": "WhatsApp 016-707 2657 atau buka buatnow.com hari ini. Percuma, dan satu mesej sahaja sudah cukup. Kerja awak terus dihantar kepada pekerja yang ada skill itu.",
    "en": "WhatsApp 016-707 2657 or open buatnow.com today. It is free and one message is enough. Your job goes straight to workers with that skill."
   },
   {
    "code": "C2",
    "use": [
     "M3"
    ],
    "local": "Mula dengan pakej Percuma di buatnow.com hari ini. Snap resit pertama awak dan tengok sendiri. Nak bantuan untuk staf, WhatsApp 016-707 2657 dan kami balas.",
    "en": "Start on the Free package at buatnow.com today. Snap your first receipt and see for yourself. For help getting staff started, WhatsApp 016-707 2657 and we reply."
   }
  ],
  "combos": [
   {
    "n": "001",
    "hook": "H3",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "002",
    "hook": "H4",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "003",
    "hook": "H8",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "004",
    "hook": "H7",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "005",
    "hook": "H10",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "006",
    "hook": "H1",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "007",
    "hook": "H9",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "008",
    "hook": "H2",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "009",
    "hook": "H3",
    "content": "M2",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "010",
    "hook": "H5",
    "content": "M3",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "011",
    "hook": "H6",
    "content": "M3",
    "cta": "C2",
    "aud": "A2"
   },
   {
    "n": "012",
    "hook": "H7",
    "content": "M3",
    "cta": "C2",
    "aud": "A3"
   }
  ]
 },
 {
  "name": "HECG",
  "intro": "HECG videos sell one idea: check the numbers, then check the timing. They stay faceless, 60 seconds, in your 8-angle gold poster format, so the hook is angle 1/8, content is 2/8 to 7/8 and the CTA is 8/8. Say the name as four letters, H.E.C.G.",
  "hooks": [
   {
    "code": "H1",
    "aud": "A1",
    "for": null,
    "local": "同样的决定，早三个月和晚三个月，结果可以差很远。",
    "lang": "中文",
    "en": "The same decision, three months early or three months late, can end very differently."
   },
   {
    "code": "H2",
    "aud": "A1",
    "for": null,
    "local": "你查过银行肯借多少，可是你查过现在是不是出手的时机吗？",
    "lang": "中文",
    "en": "You checked how much the bank will lend. Did you check whether now is the time?"
   },
   {
    "code": "H3",
    "aud": "A2",
    "for": null,
    "local": "想买房，却不知道自己负担得起多少？",
    "lang": "中文",
    "en": "Want to buy a home but not sure what you can afford?"
   },
   {
    "code": "H4",
    "aud": "A2",
    "for": null,
    "local": "贷款被拒，可能不是收入的问题，是 DSR。",
    "lang": "中文",
    "en": "Loan rejected? It may not be your income. It may be your DSR."
   },
   {
    "code": "H5",
    "aud": "A2",
    "for": null,
    "local": "签约、开张、搬家，你怎么选日子？",
    "lang": "中文",
    "en": "Signing, opening, moving. How do you pick the day?"
   },
   {
    "code": "H6",
    "aud": "A1",
    "for": null,
    "local": "很多人只问“好不好”，很少人问“什么时候”。",
    "lang": "中文",
    "en": "Most people ask \"is it good?\" Few ask \"when?\""
   },
   {
    "code": "H7",
    "aud": "A3",
    "for": null,
    "local": "H.E.C.G 财富解码器免费用：先算 DSR，再看时机。",
    "lang": "中文",
    "en": "The H.E.C.G Wealth Decoder is free: DSR first, timing second."
   },
   {
    "code": "H8",
    "aud": "A3",
    "for": null,
    "local": "精英会员一年 RM68.80，名额只有 1,000 个。",
    "lang": "中文",
    "en": "Elite membership is RM68.80 a year, capped at 1,000 members."
   },
   {
    "code": "H9",
    "aud": "A2",
    "for": null,
    "local": "八字、风水、紫微、奇门，不知道该找哪一位师傅？",
    "lang": "中文",
    "en": "BaZi, feng shui, ZWDS, QMDJ. Not sure which master to see?"
   },
   {
    "code": "H10",
    "aud": "A3",
    "for": null,
    "local": "钱的决定，先看数字，再看时机。赢在时机。",
    "lang": "中文",
    "en": "Money decisions: numbers first, timing second. Win In Time."
   }
  ],
  "content": [
   {
    "code": "M1",
    "type": "Demo",
    "aud": [
     "A2",
     "A3"
    ],
    "title": "The Wealth Decision Decoder",
    "scenes": [
     "Open the Decoder at hecg.my.",
     "Enter income and monthly commitments to see your DSR.",
     "Enter your birth date for the BaZi timing check.",
     "Read the combined verdict.",
     "See your Life Gua directions and the 7-day signing outlook.",
     "Open the Services tab to reach the right discipline on WhatsApp."
    ]
   },
   {
    "code": "M2",
    "type": "Teaching",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "Three questions before a big money decision",
    "scenes": [
     "A big decision is on the table: property, loan or business.",
     "Question one: can I afford it? That is DSR.",
     "Question two: is this my period? That is the luck pillar and the year.",
     "Question three: which day do I sign? That is date selection.",
     "H.E.C.G matches you to a specialist master and handles the finance side in-house.",
     "Your chart details stay confidential and are not passed to agents."
    ]
   },
   {
    "code": "M3",
    "type": "Faceless",
    "aud": [
     "A3"
    ],
    "title": "Membership tiers",
    "scenes": [
     "Three tiers, each with a fixed number of seats.",
     "Elite: RM68.80 a year, 1,000 members.",
     "Premier: RM688.00 a year, 500 members.",
     "Exclusive: RM6,888.00 a year, 300 members.",
     "When a tier is full, it closes.",
     "Not ready yet? Start with the free tools."
    ]
   }
  ],
  "ctas": [
   {
    "code": "C1",
    "use": [
     "M1",
     "M2"
    ],
    "local": "现在打开 hecg.my，免费用财富解码器。输入收入和生日就可以，先知道自己的数字和时机再做决定。结果出来后，WhatsApp 016-707 2657 问下一步。",
    "en": "Open hecg.my now and use the Wealth Decoder free. Enter your income and birth date, and know your numbers and timing before you decide. Then WhatsApp 016-707 2657 for the next step."
   },
   {
    "code": "C2",
    "use": [
     "M3"
    ],
    "local": "今天就 WhatsApp 016-707 2657，写“会员”两个字。名额有限，一条信息就够。我们会回复三个等级的内容和付款方式。",
    "en": "WhatsApp 016-707 2657 today with the word \"Member\". Seats are limited and one message is enough. We reply with what each tier includes and how to pay."
   }
  ],
  "combos": [
   {
    "n": "001",
    "hook": "H3",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "002",
    "hook": "H4",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "003",
    "hook": "H7",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "004",
    "hook": "H10",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "005",
    "hook": "H1",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "006",
    "hook": "H2",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "007",
    "hook": "H6",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "008",
    "hook": "H5",
    "content": "M2",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "009",
    "hook": "H9",
    "content": "M2",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "010",
    "hook": "H8",
    "content": "M3",
    "cta": "C2",
    "aud": "A3"
   },
   {
    "n": "011",
    "hook": "H10",
    "content": "M3",
    "cta": "C2",
    "aud": "A3"
   },
   {
    "n": "012",
    "hook": "H7",
    "content": "M3",
    "cta": "C2",
    "aud": "A3"
   }
  ]
 },
 {
  "name": "万境 REALM",
  "intro": "REALM videos sell one personal destiny book that reads both BaZi and ZWDS, with love as the way in. The HECG name never appears, and George (BaZi) and Charmaine (ZWDS) front the content.",
  "hooks": [
   {
    "code": "H1",
    "aud": "A1",
    "for": null,
    "local": "你总是遇到同一种人，可能不是巧合。",
    "lang": "中文",
    "en": "You keep meeting the same kind of person. It may not be coincidence."
   },
   {
    "code": "H2",
    "aud": "A1",
    "for": null,
    "local": "你知道自己的星座，但你看过自己的八字吗？",
    "lang": "中文",
    "en": "You know your star sign. Have you seen your BaZi?"
   },
   {
    "code": "H3",
    "aud": "A2",
    "for": null,
    "local": "感情里，反复卡在同一个地方？",
    "lang": "中文",
    "en": "Stuck at the same point in every relationship?"
   },
   {
    "code": "H4",
    "aud": "A2",
    "for": null,
    "local": "想知道自己适合怎样的伴侣，却不知道从哪里看起？",
    "lang": "中文",
    "en": "Want to know what partner suits you, but not where to look?"
   },
   {
    "code": "H5",
    "aud": "A2",
    "for": null,
    "local": "算过命，却只听到一句“你会幸福的”？",
    "lang": "中文",
    "en": "Had a reading and only heard \"you will be happy\"?"
   },
   {
    "code": "H6",
    "aud": "A1",
    "for": null,
    "local": "八字看格局，紫微看十二宫。两个一起看，是两个角度。",
    "lang": "中文",
    "en": "BaZi reads the structure, ZWDS reads the twelve palaces. Together you get two angles."
   },
   {
    "code": "H7",
    "aud": "A3",
    "for": null,
    "local": "一本命书，八字加紫微，只写给你一个人。",
    "lang": "中文",
    "en": "One destiny book, BaZi plus ZWDS, written for you alone."
   },
   {
    "code": "H8",
    "aud": "A3",
    "for": null,
    "local": "万境 REALM 命书，RM238。",
    "lang": "中文",
    "en": "The 万境 REALM destiny book, RM238."
   },
   {
    "code": "H9",
    "aud": "A1",
    "for": null,
    "local": "你的出生时间，藏着你怎么爱人。",
    "lang": "中文",
    "en": "Your birth time holds how you love."
   },
   {
    "code": "H10",
    "aud": "A3",
    "for": null,
    "local": "读懂命，也读懂爱。",
    "lang": "中文",
    "en": "Understand your destiny, and understand love."
   }
  ],
  "content": [
   {
    "code": "M1",
    "type": "Demo",
    "aud": [
     "A2",
     "A3"
    ],
    "title": "How your destiny book is made",
    "scenes": [
     "Enter your birth date and time on the site.",
     "George reads your BaZi.",
     "Charmaine reads your ZWDS.",
     "The two readings become one book.",
     "The book is about you, not a general forecast for your sign.",
     "Pay RM238 and the receipt arrives by email."
    ]
   },
   {
    "code": "M2",
    "type": "Teaching",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "BaZi and ZWDS in 30 seconds",
    "scenes": [
     "Two systems, one set of birth data.",
     "BaZi: four pillars, eight characters.",
     "ZWDS: twelve palaces.",
     "ZWDS looks at relationships through the Spouse Palace (夫妻宫).",
     "BaZi looks at them through the day pillar and the spouse star.",
     "Read both and you see the same question from two sides."
    ]
   },
   {
    "code": "M3",
    "type": "Story",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "The pattern (illustrative, not a customer testimonial)",
    "scenes": [
     "Three relationships, the same ending.",
     "She called it bad luck.",
     "A chart does not decide for you. It shows your patterns.",
     "A destiny book lays out how you love and what you need.",
     "Once you see the pattern, you can choose differently.",
     "读懂命，也读懂爱。"
    ]
   }
  ],
  "ctas": [
   {
    "code": "C1",
    "use": [
     "M1"
    ],
    "local": "现在到 \\[REALM 网址\\]，输入你的出生日期和时间，就这两样。命书 RM238，让你看清自己的感情模式。付款后，收据会寄到你的电邮。",
    "en": "Go to \\[REALM site\\] now and enter your birth date and time, just those two. The book is RM238 and shows you your own relationship pattern. After payment, the receipt comes to your email."
   },
   {
    "code": "C2",
    "use": [
     "M2",
     "M3"
    ],
    "local": "今天就点主页的链接，填上出生资料。一个表格就完成，先读懂自己，再谈感情。下单后会收到电邮收据。",
    "en": "Tap the link in the profile today and fill in your birth details. One form does it, so you understand yourself first and love second. You get an email receipt after ordering."
   }
  ],
  "combos": [
   {
    "n": "001",
    "hook": "H3",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "002",
    "hook": "H4",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "003",
    "hook": "H5",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "004",
    "hook": "H7",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "005",
    "hook": "H8",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "006",
    "hook": "H10",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "007",
    "hook": "H2",
    "content": "M2",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "008",
    "hook": "H6",
    "content": "M2",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "009",
    "hook": "H9",
    "content": "M2",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "010",
    "hook": "H4",
    "content": "M2",
    "cta": "C2",
    "aud": "A2"
   },
   {
    "n": "011",
    "hook": "H1",
    "content": "M3",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "012",
    "hook": "H3",
    "content": "M3",
    "cta": "C2",
    "aud": "A2"
   }
  ]
 },
 {
  "name": "IVRA.life",
  "intro": "IVRA.life videos sell free tools with no subscription, and a referral reward that is one level only and paid only on real purchases. No video promises income or shows earnings figures.",
  "hooks": [
   {
    "code": "H1",
    "aud": "A1",
    "for": null,
    "local": "How many subscriptions are you paying for tools you open twice a year?",
    "lang": "EN",
    "en": "How many subscriptions are you paying for tools you open twice a year?"
   },
   {
    "code": "H2",
    "aud": "A1",
    "for": null,
    "local": "Free trial first, monthly charge after. Sound familiar?",
    "lang": "EN",
    "en": "Free trial first, monthly charge after. Sound familiar?"
   },
   {
    "code": "H3",
    "aud": "A2",
    "for": null,
    "local": "Tired of \"free\" tools that lock the useful part behind a paywall?",
    "lang": "EN",
    "en": "Tired of \"free\" tools that lock the useful part behind a paywall?"
   },
   {
    "code": "H4",
    "aud": "A2",
    "for": null,
    "local": "You recommend things to friends every week. When did anyone thank you for it?",
    "lang": "EN",
    "en": "You recommend things to friends every week. When did anyone thank you for it?"
   },
   {
    "code": "H5",
    "aud": "A3",
    "for": null,
    "local": "IVRA.life tools are free. There is no subscription.",
    "lang": "EN",
    "en": "IVRA.life tools are free. There is no subscription."
   },
   {
    "code": "H6",
    "aud": "A3",
    "for": null,
    "local": "One level. Real purchases only. That is the whole referral rule.",
    "lang": "EN",
    "en": "One level. Real purchases only. That is the whole referral rule."
   },
   {
    "code": "H7",
    "aud": "A1",
    "for": null,
    "local": "Most referral programmes reward sign-ups. This one rewards only real purchases.",
    "lang": "EN",
    "en": "Most referral programmes reward sign-ups. This one rewards only real purchases."
   },
   {
    "code": "H8",
    "aud": "A2",
    "for": null,
    "local": "Want to share something useful without turning into a salesperson?",
    "lang": "EN",
    "en": "Want to share something useful without turning into a salesperson?"
   },
   {
    "code": "H9",
    "aud": "A3",
    "for": null,
    "local": "No subscription. No levels to climb.",
    "lang": "EN",
    "en": "No subscription. No levels to climb."
   },
   {
    "code": "H10",
    "aud": "A1",
    "for": null,
    "local": "What if the tools were free and the thank-you was built in?",
    "lang": "EN",
    "en": "What if the tools were free and the thank-you was built in?"
   }
  ],
  "content": [
   {
    "code": "M1",
    "type": "Demo",
    "aud": [
     "A2",
     "A3"
    ],
    "title": "One free tool, start to finish",
    "scenes": [
     "Open ivra.life.",
     "Pick one tool (name it on screen).",
     "Use it, with no payment screen in the way.",
     "Show the result.",
     "Copy your referral link.",
     "You are rewarded only when a friend you referred actually buys."
    ]
   },
   {
    "code": "M2",
    "type": "Teaching",
    "aud": [
     "A1",
     "A2",
     "A3"
    ],
    "title": "How the referral reward works",
    "scenes": [
     "You use the tools free.",
     "You share your link.",
     "Your friend uses the tools free too.",
     "If your friend makes a real purchase, you earn a reward.",
     "One level only: nothing comes from your friend's friends.",
     "No purchase, no reward, so nobody needs to recruit."
    ]
   },
   {
    "code": "M3",
    "type": "Faceless",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "Subscription fatigue",
    "scenes": [
     "A phone screen full of app subscriptions.",
     "Small monthly charges add up.",
     "Most of those tools are opened a few times a year.",
     "IVRA.life: the tools are free.",
     "No subscription, so nothing to cancel.",
     "Share it only if you find it useful."
    ]
   }
  ],
  "ctas": [
   {
    "code": "C1",
    "use": [
     "M1",
     "M3"
    ],
    "local": "Open ivra.life today and try one tool. It is free with no subscription, so there is nothing to cancel later. If it helps, your referral link is there to share.",
    "en": "Open ivra.life today and try one tool. It is free with no subscription, so there is nothing to cancel later. If it helps, your referral link is there to share."
   },
   {
    "code": "C2",
    "use": [
     "M2"
    ],
    "local": "Get your referral link at ivra.life today and send it to one friend who would use the tools. It takes one message. You are rewarded only when they make a real purchase.",
    "en": "Get your referral link at ivra.life today and send it to one friend who would use the tools. It takes one message. You are rewarded only when they make a real purchase."
   }
  ],
  "combos": [
   {
    "n": "001",
    "hook": "H3",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "002",
    "hook": "H5",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "003",
    "hook": "H9",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "004",
    "hook": "H1",
    "content": "M3",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "005",
    "hook": "H2",
    "content": "M3",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "006",
    "hook": "H10",
    "content": "M3",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "007",
    "hook": "H3",
    "content": "M3",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "008",
    "hook": "H4",
    "content": "M2",
    "cta": "C2",
    "aud": "A2"
   },
   {
    "n": "009",
    "hook": "H8",
    "content": "M2",
    "cta": "C2",
    "aud": "A2"
   },
   {
    "n": "010",
    "hook": "H7",
    "content": "M2",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "011",
    "hook": "H6",
    "content": "M2",
    "cta": "C2",
    "aud": "A3"
   },
   {
    "n": "012",
    "hook": "H9",
    "content": "M2",
    "cta": "C2",
    "aud": "A3"
   }
  ]
 },
 {
  "name": "IVRA.NU (nu.ivra.life)",
  "intro": "IVRA.NU videos sell websites built with AI and promoted on social media without paid ads, to business owners and masters who are good at their craft but hard to find online.",
  "hooks": [
   {
    "code": "H1",
    "aud": "A1",
    "for": null,
    "local": "Your customers look you up at 11pm. What do they find?",
    "lang": "EN",
    "en": "Your customers look you up at 11pm. What do they find?"
   },
   {
    "code": "H2",
    "aud": "A1",
    "for": null,
    "local": "A Facebook page is not a website.",
    "lang": "EN",
    "en": "A Facebook page is not a website."
   },
   {
    "code": "H3",
    "aud": "A2",
    "for": null,
    "local": "Still waiting on your web designer?",
    "lang": "EN",
    "en": "Still waiting on your web designer?"
   },
   {
    "code": "H4",
    "aud": "A2",
    "for": null,
    "local": "Your website is years out of date because changing it is a hassle.",
    "lang": "EN",
    "en": "Your website is years out of date because changing it is a hassle."
   },
   {
    "code": "H5",
    "aud": "A2",
    "for": null,
    "local": "Paying for ads every month just to stay visible?",
    "lang": "EN",
    "en": "Paying for ads every month just to stay visible?"
   },
   {
    "code": "H6",
    "aud": "A3",
    "for": null,
    "local": "See your homepage before you decide anything.",
    "lang": "EN",
    "en": "See your homepage before you decide anything."
   },
   {
    "code": "H7",
    "aud": "A3",
    "for": null,
    "local": "Need a change on your site? Send us a WhatsApp.",
    "lang": "EN",
    "en": "Need a change on your site? Send us a WhatsApp."
   },
   {
    "code": "H8",
    "aud": "A3",
    "for": null,
    "local": "Every enquiry on your site lands in your WhatsApp.",
    "lang": "EN",
    "en": "Every enquiry on your site lands in your WhatsApp."
   },
   {
    "code": "H9",
    "aud": "A1",
    "for": null,
    "local": "Good at your craft, invisible online?",
    "lang": "EN",
    "en": "Good at your craft, invisible online?"
   },
   {
    "code": "H10",
    "aud": "A3",
    "for": null,
    "local": "Built with AI. Promoted without paid ads. IVRA.NU.",
    "lang": "EN",
    "en": "Built with AI. Promoted without paid ads. IVRA.NU."
   }
  ],
  "content": [
   {
    "code": "M1",
    "type": "Demo",
    "aud": [
     "A2",
     "A3"
    ],
    "title": "A client site in six taps",
    "scenes": [
     "The homepage loads.",
     "A visitor fills in the enquiry form.",
     "The enquiry arrives on the owner's WhatsApp.",
     "Visitors use the tools built into the site.",
     "The owner WhatsApps IVRA.NU to ask for a change.",
     "The owner watches the video user manual for the site."
    ]
   },
   {
    "code": "M2",
    "type": "Teaching",
    "aud": [
     "A1",
     "A2"
    ],
    "title": "Three jobs a small business website must do",
    "scenes": [
     "Most small business sites fail at three basic jobs.",
     "Job one: say what you do on the first screen.",
     "Job two: make an enquiry one tap, straight to WhatsApp.",
     "Job three: stay current, so updates must be easy.",
     "Then get found, through social content instead of ad spend.",
     "That is the standard IVRA.NU build."
    ]
   },
   {
    "code": "M3",
    "type": "Story",
    "aud": [
     "A1",
     "A2",
     "A3"
    ],
    "title": "We built our own first",
    "scenes": [
     "buatnow.com.",
     "hecg.my.",
     "ivra.life.",
     "All three built with AI by a small team.",
     "The HECG Instagram account grew with no advertising.",
     "Now the same method builds sites for clients."
    ]
   }
  ],
  "ctas": [
   {
    "code": "C1",
    "use": [
     "M1",
     "M2",
     "M3"
    ],
    "local": "Go to nu.ivra.life today and fill in the enquiry form. It is one short form and it reaches us on WhatsApp. We reply to talk through what your site needs.",
    "en": "Go to nu.ivra.life today and fill in the enquiry form. It is one short form and it reaches us on WhatsApp. We reply to talk through what your site needs."
   },
   {
    "code": "C2",
    "use": [
     "M1",
     "M3"
    ],
    "local": "Message us through nu.ivra.life this week with one line about your business. No brief is needed. We come back with a sample homepage for you to look at.",
    "en": "Message us through nu.ivra.life this week with one line about your business. No brief is needed. We come back with a sample homepage for you to look at."
   }
  ],
  "combos": [
   {
    "n": "001",
    "hook": "H4",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "002",
    "hook": "H3",
    "content": "M1",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "003",
    "hook": "H7",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "004",
    "hook": "H8",
    "content": "M1",
    "cta": "C1",
    "aud": "A3"
   },
   {
    "n": "005",
    "hook": "H6",
    "content": "M1",
    "cta": "C2",
    "aud": "A3"
   },
   {
    "n": "006",
    "hook": "H1",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "007",
    "hook": "H2",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "008",
    "hook": "H9",
    "content": "M2",
    "cta": "C1",
    "aud": "A1"
   },
   {
    "n": "009",
    "hook": "H5",
    "content": "M2",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "010",
    "hook": "H5",
    "content": "M3",
    "cta": "C1",
    "aud": "A2"
   },
   {
    "n": "011",
    "hook": "H9",
    "content": "M3",
    "cta": "C2",
    "aud": "A1"
   },
   {
    "n": "012",
    "hook": "H10",
    "content": "M3",
    "cta": "C2",
    "aud": "A3"
   }
  ]
 }
];
