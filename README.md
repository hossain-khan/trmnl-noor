<p align="center">
  <img src="assets/icon.png" alt="Noor: Quran & Hadith icon" width="96" height="96">
</p>

<h1 align="center">Noor: Quran &amp; Hadith</h1>

<p align="center">
  Daily Quran Ayah &amp; Sahih Hadith <strong>TRMNL Third Party (OAuth2) plugin</strong> on Cloudflare Workers (<a href="https://noor.trmnl.us">noor.trmnl.us</a>) — featuring a live visual configurator, server-shaped HarfBuzz 1-bit Arabic SVG calligraphy, 7 translation languages, 4 Islamic geometric frames, and built-in QR links to Quran.com &amp; Sunnah.com.
</p>

---

## Previews

| Full (`800×480` OG / `1040×780` X) | Half Vertical (`400×480`) |
| :---: | :---: |
| ![Full View](assets/demo/preview-full.png) | ![Half Vertical View](assets/demo/preview-half-vertical.png) |

| Half Horizontal (`800×240`) | Quadrant (`400×240`) |
| :---: | :---: |
| ![Half Horizontal View](assets/demo/preview-half-horizontal.png) | ![Quadrant View](assets/demo/preview-quadrant.png) |

See the full cross-device visual test matrix (8 matching real-data variations × 4 devices × 2 orientations × 4 views = **256 renderings**) in [`tests/LAYOUT_TESTS.md`](tests/LAYOUT_TESTS.md) and the interactive audit report in [`docs/layout-audit/layout-audit-report.html`](docs/layout-audit/layout-audit-report.html).

---

## Features

- **Quran & Sahih Hadith Modes:** Daily Quran Ayah, daily Sahih Hadith (*40 Hadith Nawawi*, *Sahih al-Bukhari*, *Sahih Muslim*), or alternate daily aligned to your local timezone.
- **Visual Configurator (`/settings`):** Live preview of frames, Quran/Hadith switching, grade badges, and real **Uthmani (Amiri)** vs. **IndoPak (Noto Naskh)** HarfBuzz SVG calligraphy with sample thumbnails.
- **7 Translation Languages + Arabic-Only Mode:** English (*Saheeh International*, *The Clear Quran*), Bangla (*Taisirul Quran*), Urdu (*Jalandhry*), French (*Hamidullah*), Indonesian (*Kemenag*), Turkish (*Diyanet*), or pure **Arabic Only**, plus optional Latin transliteration for Quran verses.
- **4 Islamic Geometric Frames:** *Andalusian Rub el Hizb*, *Mihrab & Fanoos Lantern*, *Square Kufic Fretwork*, and *Manuscript Cartouche*.
- **Flexible Rotation & Sizing:** Choose *Curated Collection (Daily)*, *Sequential Journey (Daily)*, or *Random on Every Refresh*, and *Auto (Fit Screen)* / *Concise Only* / *All Lengths*.
- **Built-In QR Code:** Scannable QR link on Full view to `quran.com` or `sunnah.com`.
- **Cross-Device TRMNL Support:** Pure Framework 3.4 views scaling across TRMNL OG (1-bit/2-bit/BWRY), TRMNL X, Kindle, and TRMNL Frame (`2560×1440`, `color-6a`) in both landscape and portrait.

---

## Configuration Options

Configured visually after installing on TRMNL (recommended refresh interval: **6 hours** or **12 hours** for local-midnight daily rotation):

- **Content Mode:** `quran`, `hadith`, or `both` (alternate daily)
- **Arabic Script Style:** `uthmani` (*Amiri Bold*) or `indopak` (*Noto Naskh Arabic*)
- **Geometric Frame Style:** `andalusian`, `arch`, `geometric_band`, or `minimal`
- **Translation Language:** `en.sahih`, `en.clearquran`, `bn.bengali`, `ur.jalandhry`, `fr.hamidullah`, `id.indonesian`, `tr.diyanet`, or `none`
- **Rotation Mode:** `curated`, `sequential`, or `random`
- **Passage Length:** `auto`, `concise`, or `any`
- **Display Elements:** Show Transliteration (Quran mode), Show Source QR Code

---

## Architecture & Technical Details

See **[`ARCHITECTURE.md`](ARCHITECTURE.md)** for the full system diagram, directory layout, HTTP routes, localized Noor engine (`src/core/noor/`), 3-tier upstream failover, HarfBuzz WASM SVG calligraphy pipeline, KV/Edge caching, security controls, and CI workflow.

---

## Local Development

```bash
# Install dependencies
npm install

# Run local Cloudflare Worker (copy .dev.vars.example -> .dev.vars first)
npm run dev

# Validate TypeScript, 3P Liquid markup & Vitest suite
npm run validate

# Verify Worker bundle without deploying
npx wrangler deploy --dry-run

# Verify src/core/noor/data/*.json verbatim against official APIs
python3 scripts/verify-noor-data.py

# Run headless Firefox visual test matrix & audit report
npm run test:visual
npm run layout:report
npm run layout:audit
```

---

## Sources & Attribution

Noor builds on open, community-maintained Islamic APIs, typefaces, and rendering libraries:

- **Quran Text & Translations:** [AlQuran Cloud API](https://alquran.cloud/api) (primary) and [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api) via jsDelivr CDN (failover, including *The Clear Quran* and transliteration).
- **Hadith Collections:** [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) via jsDelivr CDN & GitHub (*40 Hadith Nawawi*, *Sahih al-Bukhari*, *Sahih Muslim*).
- **Reading & Tafsir Links:** [Quran.com](https://quran.com) and [Sunnah.com](https://sunnah.com) (QR code destinations).
- **Arabic Typefaces:** [Amiri](https://github.com/aliftype/amiri) (Uthmani script, SIL Open Font License 1.1) and [Noto Naskh Arabic](https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic) (IndoPak script, SIL Open Font License 1.1).
- **Rendering & Tooling:** [HarfBuzz](https://harfbuzz.github.io/) via [`harfbuzzjs`](https://github.com/harfbuzz/harfbuzzjs) (server-side Arabic shaping to 1-bit SVG) and [`qrcode-generator`](https://github.com/kazuhikoarase/qrcode-generator) (1-bit SVG QR codes).

---

## License

MIT © [Hossain Khan](LICENSE)
