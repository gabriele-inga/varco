# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are owners/decision-makers at small and medium Italian businesses (PMI) — general SMEs across sectors (site's own case studies span restaurant, real estate, manufacturing, fashion, and professional services), not a single vertical. They typically already have some digital presence (a site, social accounts, maybe ad spend) that isn't producing results, and are evaluating whether to book a free 30-minute audit call with Varco.

## Product Purpose

Varco is an Italian digital-transformation agency. It replaces a business's disconnected digital tools (website, social, ads, email, automations, AI voice/chat) with one coordinated system, built from an audit and a custom roadmap rather than fixed packages. Success for a visitor is booking the free audit call; success for the client relationship is a system that keeps producing measurable results month over month, with a single accountable point of contact.

## Positioning

The claim a competing agency could not truthfully copy: Varco doesn't sell isolated services (a website, an ad campaign) — it diagnoses via a mandatory audit first, then builds one integrated system across web, marketing, and AI automation, with a single named lead per project and shared (not cherry-picked) performance numbers. The stated enemy is "more tools," not "no digital presence."

## Operating Context

- Client engagement starts with a free audit of the client's existing site, social, and tools — never a quote before that audit.
- Delivery model: one named referente/lead per project who both signs the quote and answers questions during the work.
- Reporting is recurring and shows both wins and misses, not only favorable metrics.
- Services offered (see `servizi/`): web design, web app, SEO, site optimization, social media marketing, ad campaigns, email marketing, automazione email, chatbot, AI voice agent (agente vocale), video AI.
- Primary conversion action across the site: "Prenota audit gratuito" (book a free audit), secondary: WhatsApp contact.
- Contact channels: phone (+39 388 864 8509), email ([EMAIL]), Instagram/Facebook/LinkedIn.
- Site is deployed as a static package (see `README.txt`) intended for any static host; the canonical domain is a placeholder (`https://[DOMINIO]`).

## Capabilities and Constraints

- Stack: static HTML5 + CSS3 (custom properties, grid/flexbox) + vanilla JS, no framework, no build step. Fonts loaded via Google Fonts `<link>` (Inter + Arimo, per current `index.html`; `README.txt` references Inter + JetBrains Mono — treat as undecided until the design system is reconciled).
- Contact form (`contatti.html`) posts to the site's own Vercel function `api/contatto.js`, which validates server-side (required fields, length limits, honeypot, same-origin check, per-IP rate limit) and delivers the request to a Telegram bot via `sendMessage`. Formspree is no longer used. The bot token and destination chat are read from `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` (Vercel environment variables, never in the repo). The form keeps per-field validation, a busy state, and input preserved on failure; without JavaScript it submits natively and gets an HTML confirmation page. What is still unverified is a **real end-to-end send to the actual bot** — it has only been tested against a simulated Telegram API. The function exists on Vercel only: on the Apache mirror there is no PHP equivalent yet, so the form would not send there.
- The placeholder "Prenota una call" / Calendly link has been removed from `contatti.html`. Calendly survives only as a tech pill on the `agente-vocale` page.
- No analytics (GA4/Meta Pixel) wired in yet; adding any requires updating the cookie policy and adding a real consent banner first. Absent analytics is why no banner is needed today.
- Deployment target is decided: **PHP hosting with Apache**. The chatbot proxy (`api/chat.php`) needs PHP + cURL, so a purely static host would serve the config file — API key included — as plain text. See README.txt.
- The API key is read from `VARCO_API_KEY`, or from `varco-config.php` above the web root, before the legacy `api/config.php`. `api/chat.php` accepts same-origin requests only.
- Domain and contact email are still placeholders, so every page carries `noindex, nofollow` and `robots.txt` is on `Disallow`. `tools/go-live.mjs` reverses all of it in one command once the real values exist; `tools/check.mjs` fails while any placeholder remains.

## Brand Commitments

- Name: Varco. Logo at `assets/logo/` (light and dark variants), favicon at `assets/favicon.*`.
- Voice: direct, Italian, no unsupported claims — every claim ties to a number or a described method ("un numero o un 'come'").
- This is a real agency launching a real production site (not a portfolio/demo exercise) — placeholder content listed under Evidence on Hand is expected to be replaced with real data before public go-live, not treated as permanent fictional content.

## Evidence on Hand

- **Case studies (`casi-studio/`)**: Osteria Bramante, Bianchi & Partners, Rossi Manifattura, Ferraro Immobiliare, Verde Moda — these are demonstrative examples with fictional names/numbers, explicitly flagged in `README.txt` for replacement with real client cases (or relabeling as "typical scenario examples") before public launch.
- **Team (`chi-siamo.html`)**: Robert Marciuc (Founder & Lead Developer), Elena Conti (Strategist & Project Lead), Davide Salvi (AI & Automazioni) — `README.txt` flags these as example names/roles to be confirmed or replaced with the real team.
- **Partner logos** shown in the proof strip: Bacco, Extrosa — treat as real client/partner names unless told otherwise; only two logos exist today.
- **Legal identity is unresolved, and it is a contradiction rather than a missing field.** `legal/privacy.html` states there is no VAT number and that projects are delivered free as case studies, while the rest of the site sells eleven services and promises a written quote after the audit. The footer carries no company identification at all (D.Lgs 70/2003 art. 7). `[NOME E COGNOME DEL TITOLARE]`, `[INDIRIZZO]` and `[CODICE FISCALE]` are still placeholders in `legal/privacy.html` and `legal/termini.html`. The owner is deciding this with an accountant; README.txt documents both routes in full. Do not resolve it by editing copy on either side without that decision.
- Future work must not invent additional testimonials, client names, benchmarks, pricing, or team members beyond what's listed here without new evidence.

## Product Principles

1. Diagnose before prescribing — every engagement starts with a free audit of what the client already has, never a quote in advance of it.
2. One system, not more tools — the pitch is integration across channels, not another point solution.
3. One accountable owner per project, end to end.
4. Numbers are shared in full, including the ones that don't flatter the work.
5. No claim without a number or a named method behind it.

## Accessibility & Inclusion

No formal standard (e.g. WCAG level) has been confirmed. `README.txt` notes existing attention to semantic markup, visible focus states, `prefers-reduced-motion` support, and verified text/background contrast — treat as a baseline to preserve, not a certified compliance level.
