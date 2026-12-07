#!/usr/bin/env python3
"""Builds the legal pages: privacy/, terms/, data-deletion/ (stable URLs for Meta, TikTok and Google app reviews).
Edit the facts below (contact email, company number, address) and re-run: python3 scripts/build-legal.py"""
import os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def ph(label):  # clearly marked placeholder, shown highlighted on the page
    return f'<span class="ph">[{html.escape(label)}]</span>'

# ---- facts: replace placeholders with real values when known ----
CONTACT = ph('CONTACT EMAIL — TO BE ADDED')
COMPANY = 'T.S. Low Sdn. Bhd.'
COMPANY_NO = ph('COMPANY REGISTRATION NO. — TO BE ADDED')
ADDRESS = ph('REGISTERED ADDRESS — TO BE ADDED')
EFFECTIVE = '3 December 2026'
EFFECTIVE_MS = '3 Disember 2026'
APP = 'https://ajxtsl-cmyk.github.io/reels-coach/'

def page(slug, title, body, desc):
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Antzy</title><meta name="description" content="{desc}">
<link rel="icon" href="../icons/icon-192.png"><link rel="stylesheet" href="../css/legal.css"></head>
<body><div class="wrap">
<header class="lg"><a class="logo" href="../"><span class="dot" aria-hidden="true"></span>Antzy</a><a href="../">Open the app</a></header>
{body}
<footer class="lg"><a href="../privacy/">Privacy Policy</a><a href="../terms/">Terms of Service</a><a href="../data-deletion/">Data deletion</a><a href="../">Antzy app</a>
<p>Antzy is operated by {COMPANY} ({COMPANY_NO}), Malaysia. Contact: {CONTACT}</p></footer>
</div></body></html>
'''

PRIVACY = f'''
<h1>Privacy Policy</h1>
<p class="meta">Effective {EFFECTIVE} · <a href="#bm">Bahasa Malaysia</a></p>
<div class="box">In short: Antzy keeps your account, your brand details, the videos you upload and the stats of posts you publish through it, so it can post what <b>you approve</b> and show how it did.
Logins to your social accounts are stored encrypted. We do not sell or rent your data, we do not show ads, and you can delete everything from the app at any time.</div>

<h2>1. Who we are</h2>
<p>Antzy (the web app at <a href="../">this website’s home page</a>, also at <a href="{APP}">{APP}</a>) is operated by {COMPANY} (company no. {COMPANY_NO}), {ADDRESS}, Malaysia (“we”, “us”). The person responsible is Jax Low.
We are the data user of your personal data under Malaysia’s Personal Data Protection Act 2010 (PDPA), as amended. Contact: {CONTACT}.</p>

<h2>2. What Antzy does</h2>
<p>Antzy helps small businesses plan, approve, publish and review short videos on Instagram, Facebook, TikTok and YouTube. You upload a video once, write or draft captions per network, approve, and Antzy posts it at the time you choose. Nothing is posted without your approval. Antzy also offers coaching tools and a “Top 5 trending” list of public videos.</p>

<h2>3. The data we collect</h2>
<table>
<tr><th>Kind</th><th>What</th><th>Where it comes from</th></tr>
<tr><td>Account</td><td>Email address, password (stored only as a secure hash by our login provider), display name, language</td><td>You</td></tr>
<tr><td>Brand profile</td><td>Brand name, handle, what you sell, audience, contact details and website you choose to add, languages, niche, preferred posting times, your advice settings</td><td>You</td></tr>
<tr><td>Content</td><td>Videos you upload, captions, titles, hashtags, per-network options (for example privacy or audience settings), schedules, post status and error messages</td><td>You</td></tr>
<tr><td>Connected accounts</td><td>Account name, account ID, account type, follower count, the permissions you granted, and access/refresh tokens. Tokens are encrypted (AES-256-GCM) with a key kept separately from the database, used only on our servers, and never sent to your browser.</td><td>Instagram, Facebook, TikTok, YouTube, when you connect them</td></tr>
<tr><td>Post performance</td><td>For posts published through Antzy only: views, reach, likes, number of comments, shares, saves, skip rate, average watch time, video length. We do not read the text of comments or messages.</td><td>The networks’ official APIs</td></tr>
<tr><td>Billing</td><td>Plan, subscription status, Stripe customer and subscription IDs, invoice records. Card details are entered on Stripe’s page and never reach us.</td><td>You and Stripe</td></tr>
<tr><td>Device storage</td><td>Your browser keeps your login session, language choice and (if you try the sample mode) sample data in local storage. We use no advertising or analytics trackers.</td><td>Your browser</td></tr>
<tr><td>Technical logs</td><td>Our hosting providers keep standard server logs (such as IP address and time of request) for security and operation.</td><td>Automatically</td></tr>
</table>

<h2>4. How we use it</h2>
<ul><li>To run Antzy for you: store your videos and captions, publish the posts you approve to the accounts you connected, at the time you choose, and tell you if something did not post.</li>
<li>To show your results and give advice (for example which videos to remake), using stats of your own posts.</li>
<li>To draft captions in Bahasa Malaysia, English and Chinese.</li>
<li>To bill your plan, provide support, keep the service secure, and meet legal obligations.</li></ul>
<p>We <b>do not sell, rent or trade</b> your personal data or data obtained from the networks. We do not use it for advertising, do not give it to data brokers, and do not use your videos or captions to train AI models.</p>

<h2>5. Social network data (Meta, TikTok, Google/YouTube)</h2>
<p>When you connect an account you sign in on that network’s own page and choose what to allow. Antzy uses each network’s official API only to:</p>
<ul><li><b>Instagram</b> (Instagram API with Facebook Login for Business) — read the name, ID and follower count of the Instagram professional account your business shares with Antzy, publish the reels you approve, and read insights for those reels (including like and comment counts). Antzy does not request permission to read or manage comments.</li>
<li><b>Facebook</b> (Facebook Login for Business) — list the Pages your business shares with Antzy so the right Page is used, publish the reels you approve to it, and read their insights.</li>
<li><b>TikTok</b> (Login Kit, Content Posting API) — read your basic profile and posting settings, post the videos you approve with the privacy and interaction settings you choose, and read their view, like, comment and share counts.</li>
<li><b>YouTube</b> (YouTube Data API, YouTube Analytics API) — see section 6.</li></ul>
<p>Disconnecting a network in Antzy (More → Connections) deletes its saved tokens at once. If a network tells us access was revoked or the login stopped working, the saved tokens are deleted within 7 days. You can also remove Antzy’s access on the network itself: Instagram/Facebook <i>Meta Business Suite → Settings → Business integrations</i>, TikTok <i>Settings → Security → Manage app permissions</i>, Google <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</p>

<h2>6. Google and YouTube</h2>
<p>Antzy uses <b>YouTube API Services</b>. By connecting YouTube you also agree to the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>, and Google’s handling of data is described in the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>
<p>With your permission Antzy uses these Google scopes: <code>youtube.upload</code> (upload the videos you approve, with the title, description, visibility and “made for kids” setting you choose), <code>youtube.readonly</code> (your channel name and ID, and the status and statistics of videos Antzy uploaded) and <code>yt-analytics.readonly</code> (views and watch time for those videos).</p>
<div class="box"><b>Limited Use disclosure.</b> Antzy’s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.
Google user data is used only to provide the features you see in Antzy; it is not used for advertising, not sold, not transferred to others except as needed to run Antzy (our hosting provider), for security, or to comply with law, and it is not read by people unless you ask us to (for support), it is needed for security, or the law requires it. It is not used to train AI models.</div>
<p>Stats from YouTube are refreshed regularly while your channel stays connected and are deleted with your account or when you delete the post in Antzy.</p>

<h2>7. Top 5 trending</h2>
<p>The Top 5 lists show only <b>public information</b> about public videos: title, channel or account name, view count, publish date, length, a link, and a thumbnail image loaded from the network’s own servers. YouTube data comes from the YouTube Data API; Instagram and TikTok data come from a licensed data provider when one is set up, otherwise the list shows clearly labelled sample entries. Antzy never downloads, stores or re-posts other people’s videos. “Remix this” only helps you plan your own original video.</p>

<h2>8. Caption drafting</h2>
<p>Caption drafts are made from Antzy’s own templates. If we switch on an AI writing service, the topic, opening line, call to action, brand name and languages you entered are sent to that service to draft text; your videos are not sent. We will list that provider in section 9 before it is used.</p>

<h2>9. Who processes data for us</h2>
<table><tr><th>Provider</th><th>Purpose</th><th>Location</th></tr>
<tr><td>Supabase</td><td>Database, login, video storage, server functions</td><td>Singapore</td></tr>
<tr><td>GitHub (GitHub Pages)</td><td>Hosts the Antzy website files</td><td>United States / global</td></tr>
<tr><td>Stripe</td><td>Payments and invoices (when paid plans are on)</td><td>Global</td></tr>
<tr><td>Google Fonts</td><td>Delivers the fonts; your browser’s IP address is sent to Google</td><td>Global</td></tr>
<tr><td>Meta, TikTok, Google/YouTube</td><td>Where your approved posts are published, and the source of their stats</td><td>Global</td></tr></table>
<p>Your data may therefore be processed outside Malaysia. We use providers that protect personal data to a standard comparable to the PDPA, as allowed under section 129 of the PDPA. We may also disclose data if Malaysian law or a court order requires it.</p>

<h2>10. How long we keep data</h2>
<ul><li><b>Videos</b>: deleted automatically 30 days after every network for that video has been posted, skipped or failed, or straight away when you delete the post or your account.</li>
<li><b>Social tokens</b>: until you disconnect (deleted immediately) or within 7 days after access stops working.</li>
<li><b>Account, brand, captions and stats</b>: while your account is open; deleted when you delete your account.</li>
<li><b>Payment records</b>: Stripe and we keep what tax and accounting law requires (in Malaysia, generally 7 years).</li>
<li>Deleted data may remain in our hosting provider’s backups for a short time until they are overwritten.</li></ul>

<h2>11. Your rights (PDPA)</h2>
<p>You can ask to access or correct your personal data, withdraw consent, limit how it is processed, or receive a copy of it. Most of this you can do yourself in the app (More → Settings, More → Account and billing). Otherwise email {CONTACT}; we reply within 21 days. Withdrawing consent may mean we can no longer provide Antzy to you. To delete your data, see <a href="../data-deletion/">Data deletion</a>.</p>

<h2>12. Security</h2>
<p>Connections use HTTPS. Each account can only read its own records (database row-level security), uploaded videos sit in private storage, social tokens are encrypted, and posting is blocked until you approve. If a data breach is likely to cause you significant harm, we will notify you and the Personal Data Protection Commissioner as the PDPA requires.</p>

<h2>13. Children</h2>
<p>Antzy is a business tool for people aged 18 or over. We do not knowingly collect data from children.</p>

<h2>14. Changes</h2>
<p>If we change this policy we will update the date above and, for important changes, tell you in the app or by email before they apply.</p>
<p>If the English and Bahasa Malaysia versions differ, the English version applies.</p>

<hr id="bm">
<h1>Dasar Privasi (Bahasa Malaysia)</h1>
<p class="meta">Berkuat kuasa {EFFECTIVE_MS}</p>
<div class="box">Ringkasnya: Antzy menyimpan akaun anda, butiran jenama, video yang anda muat naik dan statistik pos yang anda terbitkan melaluinya, supaya ia boleh mengepos apa yang <b>anda luluskan</b> dan menunjukkan prestasinya. Log masuk akaun media sosial anda disimpan secara tersulit. Kami tidak menjual atau menyewakan data anda, tidak memaparkan iklan, dan anda boleh memadam semuanya dalam aplikasi pada bila-bila masa.</div>
<h2>1. Siapa kami</h2>
<p>Antzy dikendalikan oleh {COMPANY} (no. syarikat {COMPANY_NO}), {ADDRESS}, Malaysia. Orang yang bertanggungjawab ialah Jax Low. Kami ialah pengguna data bagi data peribadi anda di bawah Akta Perlindungan Data Peribadi 2010 (APDP). Hubungi: {CONTACT}.</p>
<h2>2. Data yang kami kumpul</h2>
<ul><li><b>Akaun</b>: e-mel, kata laluan (disimpan sebagai cincangan selamat sahaja), nama paparan, bahasa.</li>
<li><b>Profil jenama</b>: nama jenama, nama pengguna, apa yang anda jual, khalayak, butiran hubungan dan laman web yang anda masukkan, bahasa, niche, masa mengepos, tetapan nasihat.</li>
<li><b>Kandungan</b>: video yang anda muat naik, kapsyen, tajuk, hashtag, pilihan setiap rangkaian, jadual, status pos.</li>
<li><b>Akaun yang disambung</b>: nama dan ID akaun, jenis akaun, bilangan pengikut, kebenaran yang diberi, serta token akses yang disulitkan (AES-256-GCM) dan tidak pernah dihantar ke pelayar anda.</li>
<li><b>Prestasi pos</b> (hanya pos yang diterbitkan melalui Antzy): tontonan, capaian, suka, bilangan komen, kongsi, simpan, kadar langkau, purata masa tontonan. Kami tidak membaca teks komen atau mesej.</li>
<li><b>Bil</b>: pelan, status langganan, ID pelanggan Stripe, rekod invois. Butiran kad dimasukkan di halaman Stripe dan tidak sampai kepada kami.</li>
<li><b>Storan peranti</b>: sesi log masuk, pilihan bahasa dan data sampel dalam pelayar anda. Tiada penjejak iklan atau analitik.</li></ul>
<h2>3. Cara kami menggunakannya</h2>
<p>Untuk menjalankan Antzy: menyimpan video dan kapsyen, mengepos apa yang anda luluskan ke akaun yang anda sambung pada masa yang anda pilih, menunjukkan keputusan dan nasihat, mendraf kapsyen dalam BM, Inggeris dan Cina, mengebil pelan, memberi sokongan, menjaga keselamatan dan mematuhi undang-undang. Kami <b>tidak menjual, menyewa atau memperdagangkan</b> data anda, tidak menggunakannya untuk iklan, dan tidak menggunakan video atau kapsyen anda untuk melatih model AI.</p>
<h2>4. Data rangkaian sosial dan Google</h2>
<p>Antzy menggunakan API rasmi Instagram, Facebook, TikTok dan YouTube hanya untuk membaca profil asas akaun anda, menerbitkan pos yang anda luluskan dan membaca statistik pos tersebut. Antzy menggunakan YouTube API Services; dengan menyambung YouTube anda juga bersetuju dengan <a href="https://www.youtube.com/t/terms">Terma Perkhidmatan YouTube</a>, dan <a href="https://policies.google.com/privacy">Dasar Privasi Google</a> terpakai.
Penggunaan dan pemindahan maklumat yang diterima daripada Google API oleh Antzy kepada mana-mana aplikasi lain akan mematuhi <a href="https://developers.google.com/terms/api-services-user-data-policy">Dasar Data Pengguna Perkhidmatan Google API</a>, termasuk keperluan Penggunaan Terhad (Limited Use).</p>
<p>Memutuskan sambungan dalam Antzy memadam token serta-merta; jika akses ditarik balik di rangkaian, token dipadam dalam masa 7 hari. Anda juga boleh menarik balik akses di <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a> atau tetapan aplikasi Instagram, Facebook dan TikTok.</p>
<h2>5. Top 5 trending</h2>
<p>Hanya maklumat awam ditunjukkan: tajuk, nama saluran, bilangan tontonan, tarikh, panjang, pautan dan imej kecil dari pelayan rangkaian itu sendiri. Antzy tidak memuat turun, menyimpan atau mengepos semula video orang lain.</p>
<h2>6. Pemproses dan pemindahan ke luar negara</h2>
<p>Supabase (pangkalan data, log masuk, storan video; Singapura), GitHub Pages (laman web), Stripe (pembayaran), Google Fonts (fon), dan Meta, TikTok, Google/YouTube (tempat pos anda diterbitkan). Data anda mungkin diproses di luar Malaysia oleh penyedia yang melindungi data peribadi setara dengan APDP (seksyen 129 APDP).</p>
<h2>7. Tempoh simpanan</h2>
<p>Video dipadam 30 hari selepas semua rangkaian selesai (dipos, dilangkau atau gagal), atau serta-merta apabila anda memadam pos atau akaun. Data akaun, jenama, kapsyen dan statistik disimpan selagi akaun dibuka. Rekod pembayaran disimpan seperti yang dikehendaki undang-undang cukai (lazimnya 7 tahun).</p>
<h2>8. Hak anda</h2>
<p>Anda boleh meminta akses, pembetulan, menarik balik persetujuan, mengehadkan pemprosesan atau mendapatkan salinan data anda. Kebanyakannya boleh dibuat dalam aplikasi; selainnya e-mel {CONTACT}. Kami membalas dalam masa 21 hari. Untuk memadam data anda, lihat <a href="../data-deletion/">Pemadaman data</a>.</p>
<h2>9. Keselamatan, kanak-kanak dan perubahan</h2>
<p>Sambungan menggunakan HTTPS, setiap akaun hanya boleh membaca rekodnya sendiri, video disimpan secara peribadi, token disulitkan, dan tiada apa dipos tanpa kelulusan anda. Jika berlaku pelanggaran data yang mungkin memudaratkan anda, kami akan memaklumkan anda dan Pesuruhjaya Perlindungan Data Peribadi. Antzy untuk pengguna berumur 18 tahun ke atas. Perubahan dasar akan dimaklumkan dalam aplikasi atau melalui e-mel.</p>
<p>Jika terdapat perbezaan antara versi Bahasa Inggeris dan Bahasa Malaysia, versi Bahasa Inggeris terpakai.</p>
'''

TERMS = f'''
<h1>Terms of Service</h1>
<p class="meta">Effective {EFFECTIVE}</p>
<p>These terms are an agreement between you and {COMPANY} (company no. {COMPANY_NO}), Malaysia (“we”), for the use of the Antzy web app (<a href="../">home page</a>; also at <a href="{APP}">{APP}</a>). By creating an account or using Antzy you agree to them and to our <a href="../privacy/">Privacy Policy</a>.</p>

<h2>1. The service</h2>
<p>Antzy helps you plan, approve, publish and review short videos on Instagram, Facebook, TikTok and YouTube, with coaching tools and a list of public trending videos. Features may change as we improve the service, and some networks may be unavailable while their app reviews are pending.</p>

<h2>2. Your account</h2>
<ul><li>You must be 18 or older and able to enter into a contract, or use Antzy on behalf of a business that authorises you.</li>
<li>One account covers one brand. Keep your password safe; you are responsible for activity in your account.</li>
<li>Give accurate information and keep your email address current.</li></ul>

<h2>3. Connected accounts and publishing</h2>
<ul><li>You may only connect social accounts you own or are authorised to manage.</li>
<li><b>Antzy posts only what you approve</b>, to the accounts you choose, at the time you set. You are responsible for checking each post (video, caption, settings) before approving it.</li>
<li>Your use of each network remains subject to its own terms, including the <a href="https://help.instagram.com/581066165581870">Instagram Terms of Use</a>, <a href="https://www.facebook.com/terms.php">Meta Terms of Service</a>, <a href="https://www.tiktok.com/legal/terms-of-service">TikTok Terms of Service</a> and the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>. Antzy uses YouTube API Services.</li>
<li>Networks set their own limits and rules (for example daily posting limits, privacy restrictions before an app is approved, or rejected uploads). Antzy shows when a post was held or failed and why, but cannot guarantee that a network accepts, keeps or ranks a post.</li></ul>

<h2>4. Your content</h2>
<ul><li>You keep all rights to the videos, captions and other content you upload. You give us a limited licence to store, process and send that content only to provide Antzy to you (for example to upload it to the networks you approved).</li>
<li>You confirm you have the rights to everything you post, including music, footage and people shown, and that your content follows the law and each network’s rules (including disclosure of paid or branded content).</li>
<li>Top 5 trending shows public information and links only. Use it for ideas; do not copy or re-upload other creators’ videos. “Remix this” is for making your own original version.</li></ul>

<h2>5. Acceptable use</h2>
<p>Do not use Antzy to post unlawful, infringing, deceptive, hateful or harmful content, to spam, to impersonate others, to break any network’s rules, to probe or disrupt our systems, or to access other users’ data. We may suspend posting or an account that does, and will tell you why unless the law prevents it.</p>

<h2>6. Plans and payment</h2>
<ul><li>Some features need a paid plan. Prices are shown in Malaysian ringgit (RM) before you pay and may include a free trial. Payments are processed by Stripe.</li>
<li>Subscriptions renew automatically each period until cancelled. You can cancel at any time in More → Account and billing; your plan stays active until the end of the period already paid. Except where the law requires otherwise, payments are not refunded for partial periods.</li>
<li>We will give at least 30 days’ notice of a price change, and it applies from your next renewal.</li></ul>

<h2>7. Ending the service</h2>
<p>You can delete your account at any time (see <a href="../data-deletion/">Data deletion</a>). We may end or suspend accounts that break these terms. If we stop offering Antzy we will give reasonable notice so you can export your information.</p>

<h2>8. Disclaimers and liability</h2>
<p>Antzy’s advice, scores and trending lists are guidance, not a promise of views, sales or growth. To the extent the law allows, Antzy is provided “as is”, and we are not liable for indirect or consequential loss, lost profits, or for the actions or outages of the social networks. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these terms limits rights you have under the Consumer Protection Act 1999 or other laws that cannot be excluded.</p>

<h2>9. Changes</h2>
<p>We may update these terms. We will show the new date here and tell you about important changes in the app or by email before they apply. Continuing to use Antzy after that means you accept them.</p>

<h2>10. Law and contact</h2>
<p>These terms are governed by the laws of Malaysia, and the courts of Malaysia have jurisdiction. Questions: {CONTACT}.</p>
'''

DELETION = f'''
<h1>Data deletion instructions</h1>
<p class="meta">Effective {EFFECTIVE} · <a href="#bm">Bahasa Malaysia</a></p>
<p>You can delete your Antzy account and all data linked to it at any time, either yourself in the app or by asking us. This page is also the data deletion instructions URL for our Meta (Instagram and Facebook), TikTok and Google apps.</p>

<h2>Option 1 — delete it yourself in the app (immediate)</h2>
<ol><li>Open <a href="../">Antzy</a> and sign in.</li>
<li>Go to <b>More → Account and billing</b>.</li>
<li>Tap <b>Delete my account</b> and type <code>DELETE</code> to confirm.</li></ol>
<p>This immediately deletes your uploaded videos, your account, brand profile, captions, schedules, post records, statistics, notifications, remake list and the saved (encrypted) logins of every connected network. If you have a paid plan, cancel it first in the same screen so you are not billed again.</p>

<h2>Option 2 — email us</h2>
<p>Email {CONTACT} from the address you signed up with, with the subject <b>“Delete my Antzy data”</b>. We may ask you to confirm the request from that address. We delete the data within 21 days and email you when it is done.</p>

<h2>Remove only one network</h2>
<p>In Antzy go to <b>More → Connections</b> and tap <b>Disconnect</b>. The saved login for that network is deleted at once; posts already published on the network stay there.</p>
<p>You can also remove Antzy’s access on the network itself; Antzy then deletes the saved login within 7 days:</p>
<ul><li><b>Instagram and Facebook</b>: Meta Business Suite → Settings → Business integrations (or Facebook Settings &amp; privacy → Settings → Business integrations) → Antzy → Remove. Older Instagram connections: Instagram Settings → Website permissions → Apps and websites → Antzy → Remove.</li>
<li><b>TikTok</b>: Settings and privacy → Security → Manage app permissions → Antzy → Remove access.</li>
<li><b>Google / YouTube</b>: <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a> → Antzy → Remove access.</li></ul>

<h2>What is not deleted</h2>
<ul><li>Videos already published to Instagram, Facebook, TikTok or YouTube belong to your accounts there. Delete them on each network if you want them gone.</li>
<li>Payment records that tax law requires (kept by Stripe and us, generally 7 years in Malaysia).</li>
<li>Copies in our hosting provider’s backups, which are overwritten after a short time.</li></ul>

<hr id="bm">
<h1>Arahan pemadaman data</h1>
<p><b>Dalam aplikasi (serta-merta):</b> buka <a href="../">Antzy</a> → <b>Lagi → Akaun dan bil</b> → <b>Padam akaun saya</b> → taip <code>DELETE</code>. Semua video, akaun, profil jenama, kapsyen, jadual, statistik dan log masuk rangkaian yang disimpan akan dipadam. Batalkan pelan berbayar dahulu.</p>
<p><b>Melalui e-mel:</b> hantar e-mel ke {CONTACT} dari alamat pendaftaran anda dengan subjek “Delete my Antzy data”. Kami memadam data dalam masa 21 hari dan memaklumkan anda.</p>
<p><b>Satu rangkaian sahaja:</b> Lagi → Sambungan → Putuskan. Anda juga boleh membuang akses Antzy dalam tetapan Instagram, Facebook, TikTok atau di <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>; Antzy memadam log masuk yang disimpan dalam masa 7 hari.</p>
<p>Video yang sudah diterbitkan di rangkaian sosial kekal di akaun anda di sana, dan rekod pembayaran disimpan seperti yang dikehendaki undang-undang cukai.</p>
'''

for slug, title, body, desc in [
    ('privacy', 'Privacy Policy', PRIVACY, 'How Antzy collects, uses, protects and deletes your data.'),
    ('terms', 'Terms of Service', TERMS, 'The terms for using Antzy.'),
    ('data-deletion', 'Data deletion instructions', DELETION, 'How to delete your Antzy account and data.')]:
    os.makedirs(os.path.join(ROOT, slug), exist_ok=True)
    with open(os.path.join(ROOT, slug, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page(slug, title, body, desc))
print('legal pages built')
