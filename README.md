<p align="center">
  <img src="assets/icon.svg" alt="Noor: Quran & Hadith icon" width="96" height="96">
</p>

<h1 align="center">Noor: Quran &amp; Hadith</h1>

<p align="center">
  Daily Quran Ayah &amp; Sahih Hadith plugin for <a href="https://trmnl.com">TRMNL</a> e-ink displays — featuring server-shaped HarfBuzz 1-bit SVG calligraphy, 7 translation languages, selectable Islamic geometric frames, and built-in QR links to Quran.com &amp; Sunnah.com.
</p>

---

## Previews

| Full (`800×480` OG / `1872×1404` X) | Half Vertical (`400×480`) |
| :---: | :---: |
| ![Full View](assets/demo/preview-full.png) | ![Half Vertical View](assets/demo/preview-half-vertical.png) |

| Half Horizontal (`800×240`) | Quadrant (`400×240`) |
| :---: | :---: |
| ![Half Horizontal View](assets/demo/preview-half-horizontal.png) | ![Quadrant View](assets/demo/preview-quadrant.png) |

See the complete cross-device visual test matrix (6 scenarios × 4 devices × 2 orientations × 4 views = **192 renderings**) in [`tests/LAYOUT_TESTS.md`](tests/LAYOUT_TESTS.md) and the interactive audit report in [`docs/layout-audit/layout-audit-report.html`](docs/layout-audit/layout-audit-report.html).

---

## Features

- **Quran & Sahih Hadith Modes:** Display a daily Quran Ayah, a daily Sahih Hadith (*40 Hadith Nawawi*, *Sahih al-Bukhari*, *Sahih Muslim*), or alternate automatically.
- **HarfBuzz 1-Bit Vector Calligraphy (SVG):** Crisp, deterministic Arabic script rendered server-side via HarfBuzz WASM with full RTL contextual joining, ligatures, and *tashkeel* anchoring — zero external web fonts, zero `<style>` blocks, and automatic dark-mode inversion (`image--adaptive`).
- **Uthmani & IndoPak Scripts:** Choose classical **Uthmani (Amiri)** or South Asian **IndoPak (Noto Naskh)** calligraphy.
- **7 Translation Languages + Arabic-Only Mode:** English (*Saheeh International*, *The Clear Quran*), Bangla (*Taisirul Quran*), Urdu (*Jalandhry*), French (*Hamidullah*), Indonesian (*Kemenag*), Turkish (*Diyanet*), or pure **Arabic Only**.
- **Optional Latin Transliteration:** Helpful pronunciation guide beneath Quran verses.
- **4 Selectable 1-Bit Islamic Geometric Frames:**
  - `andalusian` — 8-point Rub el Hizb corner medallions + hairline rule
  - `arch` — Minimalist pointed *Mihrab* arch header
  - `geometric_band` — Moroccan *Zellij* diamond-lattice border strip
  - `minimal` — Clean typographic rule for maximum reading space
- **Flexible Rotation & Length Adaptation:** Choose **Curated Collection (Daily)**, **Sequential Journey (Daily)**, or **Random on Every Refresh**, plus **Auto (Fit Screen)** / **Concise Only** / **All Lengths** passage sizing so scripture is never truncated with `...`.
- **Built-In QR Code:** Scannable QR code on the Full view linking directly to `quran.com` (audio & tafsir) or `sunnah.com`.
- **Pure TRMNL Framework 3.4:** Zero `<style>` blocks, zero inline styles, zero emojis; scales across TRMNL OG (1-bit/2-bit/BWRY), TRMNL X, Kindle, and TRMNL Frame (`2560×1440`, `color-6a`) in both landscape and portrait orientations.

---

## Plugin Settings

Configured in [`src/settings.yml`](src/settings.yml) (TRMNL Plugin ID: `573675`, recommended refresh interval: **6h / 360 min** or **12h / 720 min** for daily rotation aligned to your local midnight):

| Field (`keyname`) | Type | Default | Options |
| :--- | :--- | :--- | :--- |
| `content_type` | `select` | `quran` | `quran` (Daily Quran Ayah), `hadith` (Daily Sahih Hadith), `both` (Alternate Daily) |
| `translation` | `select` | `en.sahih` | `en.sahih`, `en.clearquran`, `bn.bengali`, `ur.jalandhry`, `fr.hamidullah`, `id.indonesian`, `tr.diyanet`, `none` (Arabic Only) |
| `show_transliteration` | `boolean` | `false` | Display Latin transliteration beneath the Arabic verse (Quran mode) |
| `script` | `select` | `uthmani` | `uthmani` (Amiri), `indopak` (Noto Naskh) |
| `frame_style` | `select` | `andalusian` | `andalusian`, `arch`, `geometric_band`, `minimal` |
| `selection_mode` | `select` | `curated` | `curated` (Daily), `sequential` (Daily), `random` (Every Refresh) |
| `verse_length` | `select` | `auto` | `auto` (Fit Screen), `concise` (Concise Only), `any` (All Lengths) |
| `show_qr` | `boolean` | `true` | Display scannable QR code to Quran.com or Sunnah.com on Full view |

---

## Backend API & Data Sources

Powered by [`hossain-khan/trmnl-proxy-gateway`](https://github.com/hossain-khan/trmnl-proxy-gateway) on Cloudflare Workers:

- **Daily / Random Passage:** `GET https://api.trmnl.us/noor/v1/daily` (3-tier failover: *AlQuran Cloud* → *fawazahmed0/quran-api* → local fallback for Quran; *fawazahmed0/hadith-api* jsDelivr → raw GitHub → local fallback for Hadith).
- **1-Bit Vector Calligraphy:** `GET https://api.trmnl.us/noor/v1/calligraphy` (HarfBuzz WASM glyph shaping with 30-day immutable edge caching, dynamically sized per view and orientation).
- **OpenAPI Docs:** [`https://api.trmnl.us/docs`](https://api.trmnl.us/docs)

---

## Local Development & Verification

This repository uses [`trmnlp`](https://github.com/usetrmnl/trmnlp) via [`./bin/trmnlp`](bin/trmnlp) (local Ruby gem or Docker):

```bash
# Live preview server (http://localhost:4567)
npm run serve

# Static linter (36 official TRMNL checks)
npm run lint

# Headless Firefox RSpec suite (281 examples across OG, BWRY, X, Kindle, Frame)
npm test

# Build local PNG previews into _build/
npm run build

# Regenerate visual gallery & validate 192-render layout audit
npm run layout:report
npm run layout:sheets
npm run layout:audit

# Push to TRMNL
npm run push
```

---

## Project Structure

```text
trmnl-noor/
├── .trmnlp.yml                   # Local dev config & mock variables
├── bin/trmnlp                    # TRMNL CLI wrapper
├── src/
│   ├── settings.yml              # TRMNL plugin config & custom fields
│   ├── shared.liquid             # Shared helpers, 1-bit SVG ornaments, per-view calligraphy URLs
│   ├── full.liquid               # Full view (800×480 OG / 1872×1404 X / 2560×1440 Frame)
│   ├── half_horizontal.liquid    # Half horizontal view (800×240)
│   ├── half_vertical.liquid      # Half vertical view (400×480)
│   └── quadrant.liquid           # Quadrant view (400×240)
├── assets/
│   ├── icon.svg / icon.png       # 512×512 marketplace icon
│   └── demo/                     # Sample payload & preview screenshots
├── tests/
│   ├── plugin_spec.rb            # RSpec publishable recipe & 6-scenario variation tests
│   ├── LAYOUT_TESTS.md           # Generated screenshot gallery
│   └── images/                   # 192 rendered scenario PNGs
└── docs/layout-audit/            # Visual audit JSON & generated HTML report
```

---

## License

MIT © [Hossain Khan](LICENSE)
