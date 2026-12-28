# GWHeretic

A [VitePress](https://vitepress.dev) site presenting the book
*Global Warming Heresy — and the Religion of Environmentalism* by
John Rickey: free chapter previews with Kokoro-TTS narration and
paragraph-level highlight sync, plus a Stripe/Supabase checkout.
(The repo keeps the "Heretic" name; the book is "Heresy".)

## Commands

```bash
npm install
npm run docs:dev          # local dev server
npm run docs:build        # static build -> docs/.vitepress/dist
npm run generate-audio    # Kokoro TTS pipeline -> docs/public/audio/
npm run check-audio-sync  # validate sync maps vs built pages
```

## Narration pipeline

`script/kokoro-pipeline.js` walks `docs/**/*.md`, extracts narratable
prose nodes (headings, paragraphs, leaf list items), sends them to a
Kokoro-FastAPI `/v1/audio/speech` endpoint, and writes:

- `docs/public/audio/<page>.mp3` — narrated audio
- `docs/public/audio/sync-maps/<page>.json` — per-paragraph timing,
  aligned to real silence gaps in the mp3
- `docs/public/audio/sync-maps/<page>.hash` — `vN:<textHash>` sidecar so
  unchanged pages skip regeneration

Environment variables:

| var | default | purpose |
|---|---|---|
| `KOKORO_BASE_URL` | `http://localhost:8880/v1` | primary TTS endpoint |
| `KOKORO_API_KEY` | (none) | Bearer token, sent only if set |
| `KOKORO_VOICE` | `af_bella` | Kokoro voice id |
| `KOKORO_FALLBACK_URL` | (none) | optional failover endpoint |
| `KOKORO_FALLBACK_KEY` | (none) | failover Bearer token |
| `KOKORO_FALLBACK_MAXCHARS` | `1500` | failover input cap (bisects on ` ... ` seams) |

Page frontmatter knobs:

- `audio: /audio/<name>.mp3` — disambiguates output name (the pipeline
  adds it automatically after first generation)
- `audio_math: true` — opt a page into LaTeX→speech translation
- `redirect: /path` — marks a stub page; skipped for narration

Generated audio is gitignored — the deploy workflow regenerates it and
ships it via `dist/`.

## Book content

The manuscript draft never enters the repo — only generated previews
do. `script/import-docx.py` splits the `.docx` at Heading 1 boundaries:

- Prologue + Introduction → `docs/prologue.md`, `docs/introduction.md`
  (published in full — the free sample)
- Chapters 1–9 → `docs/chapters/chapter-NN-<slug>.md`, truncated to the
  first ~380 words (≤45% of short chapters) + a Preview banner linking
  to /buy

```bash
python script/import-docx.py "path/to/draft.docx"
```

It prints the `readingOrder` manifest — paste it into
`docs/.vitepress/config.mjs` after importing (the build fails loudly if
a page is missing from readingOrder).

## Bookstore (Stripe + Supabase)

Adapted from the Mynah commerce build, simplified to one-time guest
checkout (no subscriptions, no user accounts):

- `supabase/migrations/001_bookstore.sql` — `products`, `prices`
  (Stripe catalog mirror), `orders` (one row per completed checkout —
  fulfillment list + ebook entitlement)
- `supabase/functions/create-checkout` — public endpoint: POST a
  `lookup_key` (`gwh_hardcover`/`gwh_paperback`/`gwh_ebook`) + return
  URLs, get back a Stripe Checkout URL
- `supabase/functions/stripe-webhooks` — mirrors products/prices and
  records `checkout.session.completed` into `orders`

Setup:

```bash
supabase functions deploy create-checkout --no-verify-jwt
supabase functions deploy stripe-webhooks --no-verify-jwt
supabase secrets set STRIPE_SECRET_KEY=sk_... STRIPE_WEBHOOK_SIGNING_SECRET=whsec_...
```

Then in the Stripe dashboard: create the three one-time prices with the
matching lookup keys, and point a webhook endpoint at
`https://<project-ref>.supabase.co/functions/v1/stripe-webhooks`.

The site side lives in `docs/.vitepress/bookstore.config.mjs` — set
`checkoutFunctionUrl` to the deployed function URL, or per-format
`paymentLink` URLs for a zero-backend Stripe Payment Link setup.

## Site structure

- `docs/` — markdown content; `docs/chapters/` for the book
- `docs/.vitepress/config.mjs` — `readingOrder` drives both the navbar
  and the prev/next footer chain (the config fails the build if a page
  isn't listed or a link is duplicated)
- `docs/.vitepress/components/StickyAudioPlayer.vue` — the Listen chip
- `docs/.vitepress/lib/sync-elements.mjs` — shared DOM selector, used by
  the player and `script/check-audio-sync.mjs`
