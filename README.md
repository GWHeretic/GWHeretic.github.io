# GWHeretic

A [VitePress](https://vitepress.dev) site presenting the published book
*Global Warming Heretic* as a narrated reading — every page carries
Kokoro-TTS audio with paragraph-level highlight sync.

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

## Site structure

- `docs/` — markdown content; `docs/chapters/` for the book
- `docs/.vitepress/config.mjs` — `readingOrder` drives both the navbar
  and the prev/next footer chain (the config fails the build if a page
  isn't listed or a link is duplicated)
- `docs/.vitepress/components/StickyAudioPlayer.vue` — the Listen chip
- `docs/.vitepress/lib/sync-elements.mjs` — shared DOM selector, used by
  the player and `script/check-audio-sync.mjs`
