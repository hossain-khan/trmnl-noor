# Architecture — Noor: Quran & Hadith (TRMNL 3P Plugin)

**Noor: Quran & Hadith** is a self-contained **TRMNL Third Party (OAuth2) plugin** running on **Cloudflare Workers** (`https://noor.trmnl.us`, Worker name `trmnl-noor-plugin`).

It combines:
- A **TRMNL 3P lifecycle server** (Hono + TypeScript + `jose` + Workers KV)
- A **visual web configurator** (`hono/jsx` with live HarfBuzz calligraphy & Quran/Hadith preview)
- A **localized Noor data & calligraphy engine** (`src/core/noor/` — zero dependency on `api.trmnl.us`)
- **TRMNL Framework 3.4 Liquid views** (`src/views/*.liquid`) across all 4 required layouts

---

## High-Level System Diagram

```mermaid
flowchart LR
    U[User Browser] -->|Install / Configure| T[TRMNL Platform]
    T -->|GET /install?code=...| W[Cloudflare Worker: noor.trmnl.us]
    W -->|POST /oauth/token| T
    T -->|POST /webhook/installed| W
    T -->|GET /manage?uuid&jwt| W
    U <-->|GET/POST /settings| W
    T -->|POST /markup| W
    W -->|in-process| E[src/core/noor/daily.ts]
    E -->|Tier 1/2/3| Q[AlQuran Cloud -> fawazahmed0 -> fallback-ayat.json]
    E -->|Tier 1/2/3| H[hadith-api jsDelivr -> GitHub -> fallback-hadith.json]
    W -->|Installations + Daily Cache| KV[(Workers KV: PLUGIN_KV)]
    W -->|JSON: 4 layouts + merge_variables| T
    T -->|GET /api/calligraphy?...svg| W
    U -->|GET /api/calligraphy?...svg| W
    W -->|HarfBuzz WASM + bundled TTFs| C[src/core/noor/calligraphy.ts]
    C <-->|30d immutable| EC[(Edge Cache: caches.default)]
```

---

## Directory Layout

```text
trmnl-noor/
├── wrangler.toml                 # Worker config, PLUGIN_KV binding, .liquid/.ttf rules, [assets]
├── package.json                  # Dependencies (hono, jose, harfbuzzjs) & scripts
├── src/
│   ├── adapters/cloudflare/
│   │   ├── worker.ts             # Cloudflare Worker fetch entrypoint & env -> AppConfig mapping
│   │   └── kv-store.ts           # Workers KV implementation of PluginStore
│   ├── core/
│   │   ├── app.ts                # Hono routes, CSP/CSRF headers, 3P lifecycle, /api/calligraphy
│   │   ├── data.ts               # Option catalogs, validators, DeviceProfile, buildCalligraphyUrls()
│   │   ├── render.ts             # Composes 4 .liquid views + builds merge_variables payload
│   │   ├── store.ts              # PluginStore interface + MemoryPluginStore (for tests)
│   │   ├── trmnl/                # TRMNL 3P protocol helpers (form, jwt, session, token, types)
│   │   └── noor/                 # Localized Noor API engine (ported from trmnl-proxy-gateway)
│   │       ├── daily.ts          # In-process daily/random resolver with KV caching
│   │       ├── quran.ts          # 3-tier failover Quran fetcher + edition mapping
│   │       ├── hadith.ts         # 3-tier failover Hadith fetcher + citation cleanup
│   │       ├── calligraphy.ts    # HarfBuzz WASM RTL shaper, wrapper & glyph-bounds trimmer
│   │       ├── length.ts         # Screen-aware passage length tiering (short / medium / long)
│   │       ├── date.ts           # Timezone-aware local calendar dates & pickDaily()
│   │       ├── cache.ts          # Cloudflare Edge Cache (caches.default) helpers
│   │       ├── fetch.ts          # Timeout/retry upstream fetch helper
│   │       ├── data/             # Curated allowlists & verified offline fallback datasets
│   │       └── fonts/            # Bundled Amiri-Bold.ttf & NotoNaskhArabic-VF.ttf
│   ├── ui/
│   │   ├── Layout.tsx            # Shared HTML shell, light/dark warm e-ink paper theme
│   │   ├── pages.tsx             # /, /settings (live preview), /docs, /support, error page
│   │   └── DebugInspector.tsx    # Collapsible inspector (disabled via SHOW_DEBUG_INSPECTOR=false)
│   ├── views/                    # Pure TRMNL Framework 3.4 Liquid templates (no trmnl.* globals)
│   │   ├── shared.liquid         # 4 Islamic geometric frame SVG templates, divider, error, title bar
│   │   ├── full.liquid           # Full screen (800×480 OG / 1040×780 X / 2560×1440 Frame)
│   │   ├── half_horizontal.liquid
│   │   ├── half_vertical.liquid
│   │   └── quadrant.liquid
│   └── types/                    # *.liquid, *.ttf, harfbuzzjs WASM module declarations
├── assets/
│   ├── icon.svg / icon.png       # 512×512 marketplace icon
│   ├── public/                   # Static files served by Worker [assets] binding
│   └── demo/sample-data.json     # Balanced real matching Al-Baqarah 2:153 fixture
├── scripts/
│   ├── check-markup.ts           # Enforces Framework 3.4 & 3P Liquid constraints
│   ├── verify-noor-data.py       # Verifies src/core/noor/data/*.json verbatim vs official APIs
│   ├── generate-layout-tests-md.cjs
│   ├── generate-layout-audit-report.py
│   ├── register-print.ts         # Prints the 6 TRMNL 3P registration URLs
│   └── simulate-trmnl.ts         # Local lifecycle smoke simulator
├── tests/
│   ├── unit/                     # Vitest unit tests (data, render, calligraphy, date, protocol)
│   ├── flows/                    # Full E2E 3P lifecycle test
│   ├── plugin_spec.rb            # 261-example headless Firefox visual test suite (8×4×2×4)
│   ├── LAYOUT_TESTS.md           # Generated screenshot gallery (256 PNGs)
│   └── images/                   # Rendered scenario PNGs
└── docs/layout-audit/            # Persistent audit JSON & generated HTML report
```

---

## HTTP Routes

| Route | Method | Auth | Purpose |
|---|---|---|---|
| `/` | `GET` | Public | Landing page with live HarfBuzz hero preview & 4-frame showcase |
| `/docs` | `GET` | Public | User-facing Setup Guide (Knowledge Base URL registered in TRMNL) |
| `/support` | `GET` | Public | Troubleshooting & contact page |
| `/health` | `GET` | Public | Health check (`{"ok":true}`) |
| `/api/daily` | `GET` | Public (CORS `*`) | Read-only daily/random scripture JSON for the GitHub Pages interactive studio |
| `/api/qr` | `GET` | Public (allowlisted) | Real 1-bit SVG QR code strictly for `https://quran.com` / `https://sunnah.com` (30d immutable) |
| `/api/calligraphy` | `GET` | Public (allowlisted) | HarfBuzz-shaped 1-bit SVG Arabic calligraphy (30d immutable edge cache) |
| `/install` | `GET` | TRMNL OAuth `code` | Exchanges `code` for `access_token`, stores record, redirects to callback URL |
| `/webhook/installed` | `POST` | Bearer `access_token` | Binds `user.uuid`, `plugin_setting_id`, and timezone to the installation |
| `/manage` | `GET` | RS256 JWT (`jose`) | Verifies TRMNL JWKS JWT (`sub === uuid`, `aud === TRMNL_CLIENT_ID`), sets signed HttpOnly cookie, redirects to `/settings` |
| `/settings` | `GET` / `POST` | Session cookie + CSRF | Visual configurator with live HarfBuzz preview; supports `Save & Force Refresh on TRMNL` |
| `/markup` | `POST` | Bearer `access_token` | Returns `{ markup, markup_half_horizontal, markup_half_vertical, markup_quadrant, merge_variables }` |
| `/webhook/uninstalled` | `POST` | Bearer `access_token` | Idempotently deletes installation & debug data from KV |

---

## Data Flow & Caching

### 1. Daily / Random Passage Resolution (`src/core/noor/daily.ts`)
- Called **in-process** by `POST /markup` (and `GET/POST /settings` for live previews) — zero internal HTTP hops.
- Local calendar date is resolved from `trmnl[user][utc_offset]` (or the stored installation offset) so daily rotation aligns to the user's midnight.
- `resolveAllowedTiers()` filters candidate lengths (`short` / `medium` / `long`) based on `verse_length` (`auto` / `concise` / `any`), device width, translation, and transliteration toggles.
- **KV cache (`cache:daily:*`):** `curated` and `sequential` responses are cached for **3 hours** per local date, preference tuple, width bucket, and tier bucket. `random` bypasses the cache.

### 2. Three-Tier Upstream Failover
- **Quran (`quran.ts`):** *AlQuran Cloud* → *fawazahmed0/quran-api* → `src/core/noor/data/fallback-ayat.json`.
- **Hadith (`hadith.ts`):** *fawazahmed0/hadith-api* (jsDelivr) → raw GitHub → `src/core/noor/data/fallback-hadith.json`.
  - `cleanHadithText()` strips trailing citation/grade footnotes since `grade` and `reference` are dedicated fields.

### 3. Role of `src/core/noor/data/*.json`
| File | Entries | Role |
|---|---|---|
| `curated-ayat.json` | 64 | Allowlist of curated Quran `surah:ayah` refs + `length_tier` tags for selection & `/api/calligraphy` security |
| `curated-hadith.json` | 39 | Allowlist of curated Hadith `collection:number` refs + `length_tier` tags |
| `fallback-ayat.json` | 12 | Verbatim Tier-3 offline Quran verses (verified against `api.alquran.cloud`) |
| `fallback-hadith.json` | 10 | Verbatim Tier-3 offline Hadiths (verified against `fawazahmed0/hadith-api`); `FALLBACK_HADITH[0]` also backs `SAMPLE_HADITH_PREVIEW_PAYLOAD` |

Run `python3 scripts/verify-noor-data.py` anytime to verify all 4 files match the official APIs verbatim.

### 4. HarfBuzz WASM SVG Calligraphy (`src/core/noor/calligraphy.ts`)
- Bundles `harfbuzzjs/hb.wasm` (pre-compiled `WebAssembly.Module` on Cloudflare Workers) plus:
  - **`Amiri-Bold.ttf`** (`404 KB`) for `uthmani`
  - **`NotoNaskhArabic-VF.ttf`** (`300 KB`, `wght: 700`) for `indopak`
- Performs full RTL shaping, contextual joining, ligatures, GPOS diacritic positioning, RTL word wrapping (`width` clamped `240–2400`), and exact glyph-bounds SVG `viewBox` trimming (`trim=true` default).
- Output is cached at the Cloudflare edge (`caches.default`) with `Cache-Control: public, max-age=2592000, immutable`.
- `buildCalligraphyUrls()` in `src/core/data.ts` rewrites `width=` and `size=` per device tier (`og` / `x` / `frame`), orientation (`landscape` / `portrait`), view (`full` / `hh` / `hv` / `quad`), and short passages (`<= 35` chars).

---

## TRMNL 3P Liquid Rules (`src/views/*.liquid`)

In TRMNL Third Party plugins, **only `merge_variables`** is available in Liquid — `trmnl.device.*`, `trmnl.user.*`, `trmnl.plugin_settings.*`, and `custom_fields_values` are forbidden. All device detection, preference resolution, date formatting, and calligraphy URL generation happen in TypeScript (`src/core/data.ts` + `src/core/render.ts`).

`scripts/check-markup.ts` enforces:
- No `<style>` blocks or inline `style="..."` attributes (except `.progress-bar .fill` width)
- No emojis
- No `trmnl.*` or `custom_fields_values` globals
- No `<div class="view">` wrapper (views start directly with `<div class="layout ...">`)

---

## Visual Configurator (`src/ui/pages.tsx`)

- Served from the same origin as `/api/calligraphy` (strict CSP `img-src 'self' data:`).
- Uses warm e-ink paper palette with automatic light/dark mode (`filter: invert(1)` on calligraphy SVGs in dark mode).
- `GET/POST /settings` resolve live Quran and Hadith passages via `resolveDailyPassage()` so the preview reflects real content immediately.
- Client-side nonce-protected script toggles between:
  - All 4 Islamic geometric frames (`andalusian`, `arch`, `geometric_band`, `minimal`)
  - **Quran** ↔ **Hadith** (including grade pill badge and `Read on Sunnah.com`)
  - **Uthmani (Amiri)** ↔ **IndoPak (Noto Naskh)** real HarfBuzz SVGs (with live sample thumbnails inside both radio cards)
  - Transliteration, Arabic-only translation mode, and QR code visibility

---

## Persistence Schema (`PLUGIN_KV` / `TRMNL_NOOR_PLUGIN`)

| Key Prefix | Value | TTL |
|---|---|---|
| `install:token:<accessToken>` | `JSON(PluginInstallation)` | Persistent (deleted on uninstall) |
| `install:uuid:<userUuid>` | `JSON(PluginInstallation)` | Persistent (deleted on uninstall) |
| `cache:daily:<key>` | `JSON(NoorDailyPayload)` | 3 hours |
| `debug:last_markup:<id>` | `JSON(LastMarkupCapture)` | 24 hours (only when `SHOW_DEBUG_INSPECTOR=true`) |

Secrets (configured in Cloudflare Worker **Settings → Variables and Secrets**, never committed):
- `TRMNL_CLIENT_ID` — used as JWT `aud` in `/manage`
- `TRMNL_CLIENT_SECRET` — reserved OAuth credential
- `SESSION_SECRET` — random 32+ char HMAC signing secret for `/settings` session cookies

---

## Security Controls

- **RS256 JWT verification** against TRMNL's JWKS on `GET /manage` (`sub === uuid`, `aud === TRMNL_CLIENT_ID`, `exp`).
- **Signed HttpOnly session cookies** (`SameSite=Lax`, `Secure` on HTTPS, `Cache-Control: no-store`).
- **CSRF protection** (`hono/csrf`) on `/settings`.
- **Strict CSP** with per-request script nonces, `img-src 'self' data:`, `frame-ancestors 'none'`, and `form-action` restricted to `'self'` + TRMNL origin.
- **Allowlist enforcement** on `GET /api/calligraphy` (only curated `surah:ayah` and `collection:number` references accepted).
- **Masked bearer tokens** and `SHOW_DEBUG_INSPECTOR = "false"` in production.

---

## CI & Verification Pipeline

GitHub Actions (`.github/workflows/trmnl.yml`) runs two jobs on every PR and push to `main`:

1. **`server` (`Typecheck, Markup Check, Vitest & Workerd Smoke`)**
   - `npm ci`
   - `npm run validate` (`tsc --noEmit` + `scripts/check-markup.ts` + `vitest run`)
   - `python3 scripts/generate-layout-audit-report.py` (validates 100% audit coverage of `tests/images/`)
   - `npx wrangler deploy --dry-run` (verifies bundle, `hb.wasm`, `.ttf` rules, `[assets]`, and bindings)
   - Local `workerd` smoke test booting `npx wrangler dev --local` and asserting `/health`, `/`, `/docs`, `/api-docs` (`404`), and real HarfBuzz SVG output at `/api/calligraphy` for both `uthmani` and `indopak`.
2. **`visual` (`Visual Tests (trmnlp)`)**
   - Runs `trmnl/trmnlp:latest` headless Firefox suite (`tests/plugin_spec.rb`, 261 examples across 8 matching real-data variations × 4 devices × 2 orientations × 4 views = **256 renderings**) and uploads `trmnlp-report`.

Local dataset verification:
```bash
python3 scripts/verify-noor-data.py
```
