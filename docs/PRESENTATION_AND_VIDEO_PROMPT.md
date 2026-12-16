# Kuaf Hisobchi AI — Prompts for the presentation and the video

Copy each block into the tool you use (Gamma / Canva AI / ChatGPT / Claude for slides; Runway / Veo / Sora / Kling / Pika for the AI video clip; CapCut for editing).

---

## 1. PRESENTATION PROMPT (paste the whole block)

```
Create a 12-slide pitch deck for a hackathon in Uzbekistan. Language: Uzbek (Latin script). Keep technical terms in English where natural (AES-256, Argon2id, HMAC, 2FA, AI).

PRODUCT: "Kuaf Hisobchi AI" — a web app + Telegram bot + Telegram Mini App that shows an organisation where every so'm came from, which budget it was allocated to, which expense it paid for, and how much is left. Built for the hackathon track "Tashkilot moliyaviy oqimlarini boshqarish va nazorat qilish" (organisation financial flow management).

JUDGING CRITERIA (design the deck to hit them): creativity & novelty 25%, technical quality / works smoothly 30%, ease of use 20%, presentation 25%.

DESIGN:
- Clean, modern fintech style. White background, deep teal primary #0f766e, dark text #0f172a, accent mint #5eead4, warning amber #f59e0b, danger rose #e11d48.
- Font: Inter (or Manrope). Big numbers, very little text per slide (max 3 bullets, max 8 words each).
- Visual motif: thin flowing lines that split from one stream into several branches (money flowing from one bank account into many budgets), like a Sankey diagram.
- Use icons (lucide/outline style), no stock photos of people shaking hands, no clipart.
- Every slide has a small footer: "Kuaf Hisobchi AI".

SLIDES:

1. TITLE — "Kuaf Hisobchi AI". Subtitle: "Pulingiz qayerdan kelib, qayerga ketayotganini ko'ring." Visual: one teal line splitting into 7 branches. Small text: team names, hackathon name, 2026.

2. MUAMMO (problem) — A real scenario from the task: one month income 700 mln (asosiy faoliyat) + 50 mln (qo'shimcha xizmatlar) + 20 mln (ijara) = 770 mln so'm, all in ONE bank account. Next day 25 mln is spent on an event. Show 4 questions the director can't answer quickly: "Qaysi manbadan to'landi?", "Qaysi budjetdan?", "Qancha qoldi?", "Qaysi faoliyat foydali?". Big visual: 770 mln in one box with question marks.

3. NIMA UCHUN BU MUHIM (impact) — Without visibility: budget overruns, duplicate payments, decisions made blind, no forecast. 3 icons with one line each.

4. YECHIM (solution) — One sentence: "Bitta bank hisobi — ichida virtual budjetlar (fondlar). Har bir tushum qoidaga ko'ra avtomatik taqsimlanadi, har bir xarajat aniq budjet va manbaga bog'lanadi." Diagram: Manba → Taqsimot qoidasi (%) → Budjet → Xarajat → Qoldiq.

5. QANDAY ISHLAYDI (how it works, 4 steps) —
   1) Daromad keladi (qo'lda yoki bank ko'chirmasidan import) →
   2) Qoidalar bo'yicha avtomatik taqsimlanadi (masalan Asosiy faoliyat: 55% Ish haqi, 10% O'quv, 10% Zaxira…) →
   3) Xarajat so'rovi → direktor tasdiqlaydi (sayt yoki Telegramda bir tugma) →
   4) Tizim ko'rsatadi: qaysi manba qancha to'ladi va qancha qoldi.

6. JONLI DEMO: 25 MLN SAVOLIGA JAVOB — Show the "Qaysi pul to'ladi?" result for the 25 mln event: Budjet: Tadbirlar. Asosiy faoliyat 15.8 mln (63%), Qo'shimcha xizmatlar 6.9 mln (28%), Ijara 2.3 mln (9%). Qoldiq: 64.9 mln → 39.9 mln. Oylik reja: 110% (ogohlantirish). Visual: donut chart + before/after balance. (Placeholder for a screenshot.)

7. AI — "HISOBCHI AI" (powered by Claude) — 6 tiles:
   - Savol-javob: "25 mln qaysi budjetdan ketdi?" deb o'zbekcha/ruscha so'rang — real raqamlar bilan javob beradi
   - Chek/faktura skaneri: rasm yuboring → summa, kontragent, budjet avtomatik to'ladi
   - Bank ko'chirmasini avtomatik tasniflash (manba/budjet, ishonch %)
   - Anomaliya nazorati: takroriy to'lov, odatdan 3× katta xarajat, budjet tugashi
   - "Agar sarflasak…?" simulyator + AI maslahat
   - Oylik hisobot va keyingi oy uchun budjet taklifi
   Callout: "AI demo paytida o'zi takroriy to'lovni topdi: Nur Servis MChJ ga 9 800 000 so'm ikki marta."

8. TELEGRAM — Bot + Mini App: bo'lim rahbari chek rasmini yuboradi → AI to'ldiradi → direktorga keladi → [✅ Tasdiqlash] [❌ Rad etish] [🤖 AI fikri]. Budjet 85% dan oshsa ogohlantirish. Phone mockup visual.

9. XAVFSIZLIK (most important technical slide) — title "Ma'lumotlar himoyasi — har qatlamda". 8 tiles with icons:
   - Parollar: Argon2id hash (GPU bilan buzib bo'lmaydi), ochiq parol hech qayerda saqlanmaydi
   - 2FA: TOTP (Google Authenticator), direktor uchun
   - Shifrlash: kontragent va xodim ismlari bazada AES-256-GCM bilan shifrlangan — baza o'g'irlansa ham o'qib bo'lmaydi
   - Hash-zanjir: har bir moliyaviy yozuv oldingisiga HMAC-SHA256 bilan bog'langan (blokcheyn g'oyasi). Bitta raqam o'zgartirilsa — tizim darhol aniqlaydi
   - Audit jurnali: kim, qachon, nima qildi — u ham zanjirlangan, o'chirib bo'lmaydi
   - Rollar (RBAC): direktor / buxgalter / bo'lim rahbari faqat o'z budjetini ko'radi
   - AI maxfiyligi: ismlar, karta va hisob raqamlari AI ga yuborilishidan OLDIN yashiriladi ([KONTRAGENT_1]); AI faqat o'qiy oladi, hech narsani o'zgartira olmaydi; har bir o'zgarishni inson tasdiqlaydi
   - Telegram: Mini App imzosi HMAC bilan tekshiriladi, webhook maxfiy token bilan himoyalangan, brute-force himoyasi (5 urinish / 15 daqiqa), SQL-injection mumkin emas (parametrlangan so'rovlar), xavfsizlik headerlari (CSP, HSTS)

10. "BUZIB KO'RING" JONLI DEMO (tamper demo) — Left: database row edited directly with SQL (amount −10 mln). Right: app shows red "DIQQAT! Yozuv o'zgartirilgan — #NN qator". Caption: "Hatto ma'lumotlar bazasi administratori ham izsiz o'zgartira olmaydi."

11. SERVER VA ARXITEKTURA — Diagram: Browser / Telegram → HTTPS → Next.js server (Railway) → PostgreSQL (encrypted fields) ; Server → Claude API (only masked data). Text: "Docker'da qadoqlangan: bitta buyruq bilan tashkilotning o'z serveriga yoki O'zbekistondagi data-markazga ko'chiriladi — ma'lumot qayerda saqlanishini mijoz tanlaydi (2026 yil martdagi qonun o'zgarishiga mos)." Stack chips: Next.js, TypeScript, PostgreSQL, Claude AI, grammY (Telegram), Docker.

12. NATIJA VA KELAJAK — Results: 3 til (UZ/RU/EN), web + Telegram + Mini App, 6 ta AI funksiya, 8 qatlam himoya. Roadmap: bank API integratsiyasi (avtomatik ko'chirma), 1C eksport, ko'p filialli tashkilotlar, prognoz modeli. Final line big: "Har bir so'm — nazoratda." + QR code placeholder to the live demo link + bot @kuaf_hisobchi_bot.

Speaker notes: write 2-3 sentences of Uzbek speaker notes for every slide, confident and simple, total speaking time 5 minutes.
```

---

## 2. DEMO VIDEO SCRIPT (screen recording + voiceover, 2:30–3:00)

Record the screen (OBS / QuickTime, 1920×1080) and the phone (Telegram), then edit in CapCut. Voiceover in Uzbek. Calm background music, low volume.

| # | Time | What's on screen | Voiceover (Uzbek) |
|---|------|------------------|-------------------|
| 1 | 0:00–0:10 | AI intro clip (block 3 below) → logo "Kuaf Hisobchi AI" | "Tashkilotga oyiga 770 million so'm keladi. Hammasi bitta hisobga. Savol: bu pul qayerga ketyapti?" |
| 2 | 0:10–0:25 | Login page → enter → 2FA code | "Kuaf Hisobchi AI ga kiramiz. Parol Argon2id bilan himoyalangan, direktor uchun ikki bosqichli tasdiq." |
| 3 | 0:25–0:50 | Dashboard: 4 KPI cards, then slow zoom on the Sankey money-flow diagram | "Bosh sahifada butun pul oqimi: qaysi manbadan qancha keldi, qaysi budjetga taqsimlandi, nimaga sarflandi va qancha qoldi. Qizil va sariq belgilar — reja oshib ketgan budjetlar." |
| 4 | 0:50–1:15 | Phone: Telegram bot → send a receipt photo → AI fills the request → "So'rov yuborish" | "Bo'lim rahbari faqat chek rasmini Telegramga yuboradi. AI summani, kontragentni va to'g'ri budjetni o'zi aniqlaydi." |
| 5 | 1:15–1:35 | Director's Telegram: card with flags → "🤖 AI fikri" → "✅ Tasdiqlash" | "Direktorga darhol xabar keladi. AI ogohlantiradi: bu xarajat oylik rejadan 10% oshadi. Bir tugma — tasdiqlandi." |
| 6 | 1:35–1:55 | Web: Xarajatlar → "Qaysi pul to'ladi?" → trace modal with donut | "Endi asosiy savol: 25 million qaysi puldan to'landi? Tadbirlar budjetidan: 63% asosiy faoliyatdan, 28% qo'shimcha xizmatlardan, 9% ijaradan. Qoldiq 39.9 million." |
| 7 | 1:55–2:15 | AI yordamchi: type "Nur Servis ga dekabrda qancha to'landi, shubhali narsa bormi?" → answer appears | "AI yordamchiga o'zbek tilida savol beramiz. U real raqamlarni topadi va takroriy to'lovni o'zi aniqladi. Ismlar AI ga yashirin holda yuboriladi." |
| 8 | 2:15–2:40 | Split screen: terminal `pnpm demo:tamper` → web Xavfsizlik → "Hozir tekshirish" → red alert | "Kimdir ma'lumotlar bazasida bitta raqamni o'zgartirsa nima bo'ladi? Har bir yozuv HMAC hash-zanjir bilan bog'langan. Tizim darhol aniq qatorni ko'rsatadi." |
| 9 | 2:40–2:55 | Reports: AI monthly report + budget proposal | "Oy oxirida AI hisobot yozadi va keyingi oy uchun budjet taklif qiladi." |
| 10 | 2:55–3:05 | Logo + tagline + bot username + QR | "Kuaf Hisobchi AI — har bir so'm nazoratda." |

Editing tips: zoom in (Ken Burns) on every important number, add short subtitles in Uzbek, mouse-click highlight, 0.2 s whoosh transitions, no more than 6 seconds on a static screen.

---

## 3. AI VIDEO CLIP PROMPT (intro, 8–10 seconds; Runway / Veo / Sora / Kling)

```
Cinematic 8-second motion graphic, 16:9, clean white and deep teal (#0f766e) palette with soft mint (#5eead4) glow.
Scene: a single bright stream of liquid light flows from the left, labeled softly "770 000 000 so'm". Halfway across the frame it splits smoothly into seven elegant branches, like an irrigation canal network seen from above, each branch flowing into a glowing rounded card (labels: "Ish haqi", "Tadbirlar", "O'quv jarayoni", "Rivojlantirish va IT", "Marketing", "Xo'jalik", "Zaxira fondi").
Tiny particles travel along each branch like coins of light. One branch briefly pulses amber as a warning, then a subtle shield icon with a chain-link pattern appears over the whole network, symbolizing security.
Camera: slow top-down dolly forward, shallow depth of field, gentle parallax.
Ending: the lines converge into a minimal logo — a rounded teal square with three white flowing lines — and the text "Kuaf Hisobchi AI" fades in, crisp sans-serif (Inter).
Style: premium fintech commercial, Apple-like minimalism, soft global illumination, no people, no realistic money bills, no clutter, 4K, smooth 24fps.
```

Short version (for tools with a character limit):
```
Top-down cinematic motion graphic: one glowing teal stream of light splits into seven branches flowing into glowing cards, particles like light coins, a subtle shield with chain-link pattern appears, ends on a minimal teal logo with text "Kuaf Hisobchi AI". White and #0f766e palette, premium fintech, minimalist, 4K, no people.
```

---

## 4. ONE-LINE PITCH (for the opening and Q&A)

"Kuaf Hisobchi AI bitta bank hisobidagi pulni manba → budjet → xarajat zanjirida ko'rsatadi, AI bilan savollarga javob beradi va har bir yozuvni hash-zanjir bilan himoya qiladi — hatto administrator ham izsiz o'zgartira olmaydi."

## 5. Likely judge questions — short answers

- **"Bu oddiy buxgalteriyadan nimasi bilan farq qiladi?"** — Biz kirim-chiqimni yozmaymiz, boshqaruvni ko'rsatamiz: har bir xarajat qaysi manba va budjet hisobidan, qancha qoldi, reja ijrosi, prognoz.
- **"AI xato qilsa-chi?"** — AI raqam o'ylab topmaydi: barcha raqamlar bazadan tool orqali olinadi. AI faqat o'qiydi; yozish, tasdiqlash faqat inson tomonidan.
- **"Ma'lumotlar AI kompaniyasiga ketmaydimi?"** — Ismlar, karta, hisob raqamlari yuborishdan oldin yashiriladi; server tomonda qayta tiklanadi. API kalit faqat serverda.
- **"Server qayerda?"** — Demo bulutda (Railway). Mahsulot Docker'da: O'zbekistondagi data-markazga bitta buyruq bilan o'rnatiladi.
- **"Bazani o'g'irlashsa?"** — Parollar Argon2id hash, ismlar AES-256-GCM shifrlangan; kalitlar bazada emas, serverning muhit o'zgaruvchilarida.
- **"Bir xil pul ikki marta sarflanmaydimi?"** — Har bir xarajat budjet qoldig'idan tekshiriladi, takroriy to'lov va qoldiq yetishmasligi avtomatik belgilanadi.
