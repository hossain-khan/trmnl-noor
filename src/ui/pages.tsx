import { raw } from "hono/html";
import {
  CONTENT_TYPES,
  FRAME_STYLES,
  SAMPLE_HADITH_PREVIEW_PAYLOAD,
  SAMPLE_PREVIEW_PAYLOAD,
  SCRIPTS,
  SELECTION_MODES,
  TRANSLATIONS,
  VERSE_LENGTHS,
} from "../core/data.js";
import type {
  FrameStyle,
  NoorDailyPayload,
  UserPreferences,
} from "../core/trmnl/types.js";
import { DebugInspector, type SettingsDebugContext } from "./DebugInspector.js";
import { Layout } from "./Layout.js";

function frameTopSvg(style: FrameStyle, badgeLabel = "DAILY AYAH"): string {
  if (style === "arch") {
    return `<svg class="eink-frame-svg" viewBox="0 0 760 60" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <line x1="4" y1="48" x2="286" y2="48"/>
      <line x1="474" y1="48" x2="756" y2="48"/>
      <path d="M286,48 C312,48 342,20 380,4 C418,20 448,48 474,48" stroke-width="2.2"/>
      <path d="M306,48 C328,48 352,26 380,13 C408,26 432,48 454,48" stroke-width="1.2"/>
      <line x1="380" y1="13" x2="380" y2="23" stroke-width="1.8"/>
      <path d="M380,22 L391,33 L386,47 L374,47 L369,33 Z M380,28 L375,34 L377,42 L383,42 L385,34 Z" fill="currentColor" fill-rule="evenodd" stroke="none"/>
      <polygon points="376,49 384,49 380,56" fill="currentColor" stroke="none"/>
    </svg>`;
  }
  if (style === "geometric_band") {
    return `<svg class="eink-frame-svg" viewBox="0 0 760 34" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">
      <line x1="4" y1="4" x2="756" y2="4"/>
      <line x1="4" y1="30" x2="756" y2="30"/>
      <path d="M4,24 L12,24 L12,10 L36,10 L36,24 L20,24 L20,16 L28,16 M44,24 L52,24 L52,10 L76,10 L76,24 L60,24 L60,16 L68,16 M84,24 L92,24 L92,10 L116,10 L116,24 L100,24 L100,16 L108,16 M124,24 L132,24 L132,10 L156,10 L156,24 L140,24 L140,16 L148,16 M164,24 L172,24 L172,10 L196,10 L196,24 L180,24 L180,16 L188,16 M204,24 L212,24 L212,10 L236,10 L236,24 L220,24 L220,16 L228,16 M244,24 L252,24 L252,10 L276,10 L276,24 L260,24 L260,16 L268,16 M284,24 L292,24 L292,10 L316,10 L316,24 L300,24 L300,16 L308,16 M324,24 L332,24 L332,10 L356,10 L356,24 L340,24 L340,16 L348,16 M364,24 L372,24 L372,10 L396,10 L396,24 L380,24 L380,16 L388,16 M404,24 L412,24 L412,10 L436,10 L436,24 L420,24 L420,16 L428,16 M444,24 L452,24 L452,10 L476,10 L476,24 L460,24 L460,16 L468,16 M484,24 L492,24 L492,10 L516,10 L516,24 L500,24 L500,16 L508,16 M524,24 L532,24 L532,10 L556,10 L556,24 L540,24 L540,16 L548,16 M564,24 L572,24 L572,10 L596,10 L596,24 L580,24 L580,16 L588,16 M604,24 L612,24 L612,10 L636,10 L636,24 L620,24 L620,16 L628,16 M644,24 L652,24 L652,10 L676,10 L676,24 L660,24 L660,16 L668,16 M684,24 L692,24 L692,10 L716,10 L716,24 L700,24 L700,16 L708,16 M724,24 L732,24 L732,10 L756,10 L756,24 L740,24 L740,16 L748,16"/>
    </svg>`;
  }
  if (style === "minimal") {
    return `<svg class="eink-frame-svg" viewBox="0 0 760 40" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <polygon points="4,20 18,13 26,20 18,27" fill="currentColor" stroke="none"/>
      <line x1="26" y1="20" x2="262" y2="20"/>
      <path d="M262,20 C278,20 286,5 304,5 L456,5 C474,5 482,20 498,20 C482,20 474,35 456,35 L304,35 C286,35 278,20 262,20 Z" stroke-width="2"/>
      <text x="380" y="25" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="2">${badgeLabel}</text>
      <line x1="498" y1="20" x2="734" y2="20"/>
      <polygon points="756,20 742,13 734,20 742,27" fill="currentColor" stroke="none"/>
    </svg>`;
  }
  return `<svg class="eink-frame-svg" viewBox="0 0 760 46" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <g transform="translate(24,23)">
      <rect x="-13" y="-13" width="26" height="26"/>
      <rect x="-13" y="-13" width="26" height="26" transform="rotate(45)"/>
      <rect x="-7" y="-7" width="14" height="14" transform="rotate(22.5)" stroke-width="1.3"/>
      <circle r="3.5" fill="currentColor" stroke="none"/>
    </g>
    <line x1="50" y1="19" x2="268" y2="19" stroke-width="1.6"/>
    <line x1="50" y1="27" x2="268" y2="27" stroke-width="1.2" stroke-dasharray="4 3"/>
    <path d="M268,23 Q278,8 296,8 L464,8 Q482,8 492,23 Q482,38 464,38 L296,38 Q278,38 268,23 Z" stroke-width="2"/>
    <path d="M276,23 Q284,12 298,12 L462,12 Q476,12 484,23 Q476,34 462,34 L298,34 Q284,34 276,23 Z" stroke-width="1"/>
    <text x="380" y="28" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="2">${badgeLabel}</text>
    <line x1="492" y1="19" x2="710" y2="19" stroke-width="1.6"/>
    <line x1="492" y1="27" x2="710" y2="27" stroke-width="1.2" stroke-dasharray="4 3"/>
    <g transform="translate(736,23)">
      <rect x="-13" y="-13" width="26" height="26"/>
      <rect x="-13" y="-13" width="26" height="26" transform="rotate(45)"/>
      <rect x="-7" y="-7" width="14" height="14" transform="rotate(22.5)" stroke-width="1.3"/>
      <circle r="3.5" fill="currentColor" stroke="none"/>
    </g>
  </svg>`;
}

function dividerSvg(style: FrameStyle): string {
  if (style === "geometric_band") {
    return `<svg class="eink-divider-svg" viewBox="0 0 760 16" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <line x1="4" y1="5" x2="756" y2="5"/>
      <line x1="4" y1="11" x2="756" y2="11" stroke-width="1"/>
    </svg>`;
  }
  if (style === "minimal") {
    return `<svg class="eink-divider-svg" viewBox="0 0 760 16" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
      <line x1="4" y1="8" x2="756" y2="8"/>
    </svg>`;
  }
  if (style === "arch") {
    return `<svg class="eink-divider-svg" viewBox="0 0 760 18" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <line x1="4" y1="9" x2="358" y2="9"/>
      <polygon points="380,2 386,9 380,16 374,9" fill="currentColor" stroke="none"/>
      <line x1="402" y1="9" x2="756" y2="9"/>
    </svg>`;
  }
  return `<svg class="eink-divider-svg" viewBox="0 0 760 24" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <line x1="4" y1="12" x2="350" y2="12"/>
    <g transform="translate(380,12)">
      <rect x="-7" y="-7" width="14" height="14"/>
      <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)"/>
      <circle r="2.2" fill="currentColor" stroke="none"/>
    </g>
    <line x1="410" y1="12" x2="756" y2="12"/>
  </svg>`;
}

const FRAME_SVGS_JSON = JSON.stringify(
  Object.fromEntries(
    FRAME_STYLES.map(({ id }) => [
      id,
      { top: frameTopSvg(id, "DAILY AYAH"), divider: dividerSvg(id) },
    ]),
  ),
);

function qrImageUrl(sourceUrl: string | null | undefined): string {
  if (!sourceUrl) return "";
  return `/api/qr?url=${encodeURIComponent(sourceUrl)}`;
}

function withScript(url: string, script: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url, "https://noor.local");
    parsed.searchParams.set("script", script);
    return parsed.origin === "https://noor.local"
      ? `${parsed.pathname}${parsed.search}`
      : parsed.toString();
  } catch {
    return url;
  }
}

const SETTINGS_SCRIPT = `
  const form = document.getElementById("noor-settings-form");
  const preview = document.getElementById("noor-live-preview");
  const topSlot = document.getElementById("preview-frame-top");
  const dividerSlot = document.getElementById("preview-frame-divider");
  const gradeBadgeEl = document.getElementById("preview-grade-badge");
  const calligraphyEl = document.getElementById("preview-calligraphy");
  const translitEl = document.getElementById("preview-translit");
  const translationEl = document.getElementById("preview-translation");
  const refEnEl = document.getElementById("preview-ref-en");
  const refArEl = document.getElementById("preview-ref-ar");
  const qrEl = document.getElementById("preview-qr");
  const qrImgEl = document.getElementById("preview-qr-img");
  const qrLabelEl = document.getElementById("preview-qr-label");
  const modeLabelEl = document.getElementById("preview-mode-label");
  const frames = JSON.parse(preview.dataset.frames || "{}");
  const samples = JSON.parse(preview.dataset.samples || "{}");

  function setScriptUrl(rawUrl, script) {
    if (!rawUrl) return "";
    try {
      const u = new URL(rawUrl, window.location.origin);
      u.searchParams.set("script", script);
      return u.pathname + u.search;
    } catch {
      return rawUrl;
    }
  }

  function syncPreview() {
    const frameInput = form.querySelector('[name="frame_style"]:checked');
    const modeInput = form.querySelector('[name="content_type"]:checked');
    const scriptInput = form.querySelector('[name="script"]:checked');
    const translationSelect = form.elements.translation;
    const showTranslit = form.elements.show_transliteration.checked;
    const showQr = form.elements.show_qr.checked;

    const frameId = frameInput ? frameInput.value : "andalusian";
    const modeId = modeInput ? modeInput.value : "quran";
    const scriptId = scriptInput ? scriptInput.value : "uthmani";
    const active = modeId === "hadith" ? samples.hadith : samples.quran;
    const badge = modeId === "hadith" ? "DAILY HADITH" : "DAILY AYAH";

    if (frames[frameId]) {
      topSlot.innerHTML = frames[frameId].top.replace("DAILY AYAH", badge);
      dividerSlot.innerHTML = frames[frameId].divider;
    }
    if (gradeBadgeEl) {
      if (active && active.grade) {
        gradeBadgeEl.textContent = active.grade.toUpperCase();
        gradeBadgeEl.hidden = false;
      } else {
        gradeBadgeEl.hidden = true;
      }
    }
    if (calligraphyEl && active) {
      const nextSrc = setScriptUrl(active.arabic_image_url, scriptId);
      if (calligraphyEl.getAttribute("src") !== nextSrc) {
        calligraphyEl.setAttribute("src", nextSrc);
      }
      calligraphyEl.setAttribute("alt", active.reference || "Arabic calligraphy");
    }
    if (modeLabelEl) modeLabelEl.textContent = badge;
    if (translitEl && active) {
      translitEl.textContent = active.transliteration || "";
      translitEl.hidden = !showTranslit || modeId === "hadith" || !active.transliteration;
    }
    if (translationEl && active) {
      translationEl.textContent = active.translation || "";
      translationEl.hidden = translationSelect && translationSelect.value === "none";
    }
    if (refEnEl && active) refEnEl.textContent = active.reference || "";
    if (refArEl && active) refArEl.textContent = active.arabic_reference || "";
    if (qrLabelEl) {
      qrLabelEl.textContent = modeId === "hadith" ? "Read on Sunnah.com" : "Listen & Tafsir";
    }
    if (qrImgEl && active && active.source_url) {
      const nextQr = "/api/qr?url=" + encodeURIComponent(active.source_url);
      if (qrImgEl.getAttribute("src") !== nextQr) {
        qrImgEl.setAttribute("src", nextQr);
      }
    }
    if (qrEl) qrEl.hidden = !showQr;
  }

  form.addEventListener("change", syncPreview);
  syncPreview();
`;

export function renderHomePage({
  pluginName,
  pluginDescription,
  trmnlBaseUrl,
}: {
  pluginName: string;
  pluginDescription: string;
  trmnlBaseUrl: string;
  origin: string;
}) {
  const sample = SAMPLE_PREVIEW_PAYLOAD;
  return (
    <Layout title={pluginName} pluginName={pluginName}>
      <section class="home-hero">
        <div>
          <p class="eyebrow">TRMNL Third Party Plugin</p>
          <h1>{pluginName}</h1>
          <p class="lead">
            {pluginDescription}. Crisp server-shaped HarfBuzz Arabic calligraphy,
            7 translation languages, 4 Islamic geometric frames, and a live visual
            configurator built for e-ink calm.
          </p>
          <div class="cta-row">
            <a class="btn btn--primary" href={`${trmnlBaseUrl.replace(/\/+$/, "")}/plugins`}>
              Browse TRMNL Plugins
            </a>
            <a class="btn" href="/docs">Setup Guide</a>
          </div>
        </div>

        <div class="eink-bezel" aria-label="Sample TRMNL preview">
          <div>{raw(frameTopSvg("andalusian", "DAILY AYAH"))}</div>
          <div class="eink-body">
            <img
              class="eink-calligraphy"
              src={sample.arabic_image_url ?? ""}
              alt={sample.reference ?? "Arabic calligraphy"}
            />
            <p class="eink-translation">{sample.translation}</p>
          </div>
          <div>{raw(dividerSvg("andalusian"))}</div>
          <div class="eink-footer">
            <div class="eink-ref">
              <strong>{sample.reference}</strong>
              <span lang="ar">{sample.arabic_reference}</span>
            </div>
            <div class="eink-qr">
              <span>Listen &amp; Tafsir</span>
              <img
                class="eink-qr-svg"
                src={qrImageUrl(sample.source_url)}
                alt="QR code to Quran.com"
                width="48"
                height="48"
              />
            </div>
          </div>
          <div class="eink-titlebar">
            <span class="eink-titlebar-left">{pluginName}</span>
            <span>Dec 30, 2026</span>
          </div>
        </div>
      </section>

      <section class="feature-grid" aria-label="Highlights">
        <article class="feature-card">
          <h3>Quran &amp; Sahih Hadith</h3>
          <p>Choose a daily Quran Ayah, a daily Sahih Hadith, or alternate automatically aligned to your local timezone.</p>
        </article>
        <article class="feature-card">
          <h3>HarfBuzz Vector Calligraphy</h3>
          <p>Crisp 1-bit SVG Arabic shaping in classical Uthmani (Amiri) or South Asian IndoPak (Noto Naskh) script.</p>
        </article>
        <article class="feature-card">
          <h3>Visual Configurator</h3>
          <p>Pick frames, translations, script style, rotation cadence, and QR links with an instant live preview.</p>
        </article>
      </section>

      <section>
        <h2>Four Islamic Geometric Frames</h2>
        <p class="hint">Pure vector ornaments designed specifically for high-contrast e-ink and dark mode.</p>
        <div class="frame-showcase">
          {FRAME_STYLES.map(({ id, label, description }) => (
            <div class="frame-showcase-card">
              {raw(frameTopSvg(id, "DAILY AYAH"))}
              <span>{label}</span>
              <small>{description}</small>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}

export function renderSettingsPage({
  pluginName,
  trmnlBaseUrl,
  preferences,
  preview,
  hadithPreview = SAMPLE_HADITH_PREVIEW_PAYLOAD,
  pluginSettingId,
  saved,
  debug,
  nonce,
}: {
  pluginName: string;
  trmnlBaseUrl: string;
  preferences: UserPreferences;
  preview: NoorDailyPayload;
  hadithPreview?: NoorDailyPayload;
  pluginSettingId: number | null;
  saved?: boolean;
  debug?: SettingsDebugContext;
  nonce?: string;
  updatedAt?: number;
}) {
  const isHadith = preferences.contentType === "hadith";
  const active = isHadith ? hadithPreview : preview;
  const modeBadge = isHadith ? "DAILY HADITH" : "DAILY AYAH";
  const previewSamplesJson = JSON.stringify({
    quran: preview,
    hadith: hadithPreview,
  });
  return (
    <Layout title={`Configure — ${pluginName}`} pluginName={pluginName}>
      <p class="eyebrow">Plugin Settings</p>
      <h1 style="font-size: clamp(1.9rem, 4vw, 2.75rem); margin-bottom: .5rem;">
        Configure {pluginName}
      </h1>
      <p class="hint">
        Customize how your daily Quran Ayah or Sahih Hadith appears on your TRMNL display.
      </p>

      {saved && (
        <div class="notice" role="status">
          Your preferences have been saved. Your TRMNL display will update on its next refresh.
        </div>
      )}

      <section
        id="noor-live-preview"
        class="eink-bezel"
        aria-label="Live display preview"
        data-frames={FRAME_SVGS_JSON}
        data-samples={previewSamplesJson}
      >
        <div class="eink-frame-row">
          <div id="preview-frame-top" style="width:100%;">
            {raw(frameTopSvg(preferences.frameStyle, modeBadge))}
          </div>
          <span
            id="preview-grade-badge"
            class="eink-badge"
            hidden={!active.grade}
          >
            {(active.grade ?? "").toUpperCase()}
          </span>
        </div>
        <div class="eink-body">
          <img
            id="preview-calligraphy"
            class="eink-calligraphy"
            src={withScript(active.arabic_image_url ?? "", preferences.script)}
            alt={active.reference ?? "Arabic calligraphy"}
          />
          <p
            id="preview-translit"
            class="eink-translit"
            hidden={!preferences.showTransliteration || isHadith || !active.transliteration}
          >
            {active.transliteration ?? ""}
          </p>
          <p
            id="preview-translation"
            class="eink-translation"
            hidden={preferences.translation === "none"}
          >
            {active.translation ?? ""}
          </p>
        </div>
        <div id="preview-frame-divider">{raw(dividerSvg(preferences.frameStyle))}</div>
        <div class="eink-footer">
          <div class="eink-ref">
            <strong id="preview-ref-en">{active.reference}</strong>
            <span id="preview-ref-ar" lang="ar">{active.arabic_reference}</span>
          </div>
          <div id="preview-qr" class="eink-qr" hidden={!preferences.showQr}>
            <span id="preview-qr-label">
              {isHadith ? "Read on Sunnah.com" : "Listen & Tafsir"}
            </span>
            <img
              id="preview-qr-img"
              class="eink-qr-svg"
              src={qrImageUrl(active.source_url)}
              alt="Source QR code"
              width="48"
              height="48"
            />
          </div>
        </div>
        <div class="eink-titlebar">
          <span class="eink-titlebar-left">
            {pluginName} · <span id="preview-mode-label">{modeBadge}</span>
          </span>
          <span>Live Preview</span>
        </div>
      </section>

      <form id="noor-settings-form" method="post" action="/settings">
        <fieldset>
          <legend>Geometric Frame Style</legend>
          <div class="card-grid card-grid--4">
            {FRAME_STYLES.map(({ id, label, description }) => (
              <label class="option-card">
                <input
                  type="radio"
                  name="frame_style"
                  value={id}
                  checked={preferences.frameStyle === id}
                />
                {raw(frameTopSvg(id, "NOOR"))}
                <span class="option-title">{label}</span>
                <span class="option-desc">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Content Mode</legend>
          <div class="card-grid card-grid--3">
            {CONTENT_TYPES.map(({ id, label, description }) => (
              <label class="option-card">
                <input
                  type="radio"
                  name="content_type"
                  value={id}
                  checked={preferences.contentType === id}
                />
                <span class="option-title">{label}</span>
                <span class="option-desc">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Arabic Script Style</legend>
          <div class="card-grid card-grid--2">
            {SCRIPTS.map(({ id, label, description }) => (
              <label class="option-card">
                <input
                  type="radio"
                  name="script"
                  value={id}
                  checked={preferences.script === id}
                />
                <div class="script-sample">
                  <img
                    src={`/api/calligraphy?type=quran&ref=94%3A6&script=${id}&width=720&size=lg&format=svg`}
                    alt={`${label} calligraphy sample`}
                  />
                </div>
                <span class="option-title">{label}</span>
                <span class="option-desc">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Translation &amp; Length</legend>
          <div class="select-row">
            <label class="field-label">
              Translation Language
              <select name="translation">
                {TRANSLATIONS.map(({ id, label }) => (
                  <option value={id} selected={preferences.translation === id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label class="field-label">
              Passage Length
              <select name="verse_length">
                {VERSE_LENGTHS.map(({ id, label }) => (
                  <option value={id} selected={preferences.verseLength === id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Rotation Mode</legend>
          <div class="card-grid card-grid--3">
            {SELECTION_MODES.map(({ id, label, description }) => (
              <label class="option-card">
                <input
                  type="radio"
                  name="selection_mode"
                  value={id}
                  checked={preferences.selectionMode === id}
                />
                <span class="option-title">{label}</span>
                <span class="option-desc">{description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Display Elements</legend>
          <div class="toggle-list">
            <label class="toggle-item">
              <input
                type="checkbox"
                name="show_transliteration"
                value="true"
                checked={preferences.showTransliteration}
              />
              <span>
                <span class="option-title">Show Transliteration</span>
                <br />
                <span class="option-desc">Display Latin pronunciation beneath Quran verses.</span>
              </span>
            </label>
            <label class="toggle-item">
              <input
                type="checkbox"
                name="show_qr"
                value="true"
                checked={preferences.showQr}
              />
              <span>
                <span class="option-title">Show Source QR Code</span>
                <br />
                <span class="option-desc">Add a scannable link to Quran.com or Sunnah.com on Full view.</span>
              </span>
            </label>
          </div>
        </fieldset>

        <div class="actions-bar">
          <button type="submit" class="primary">Save Preferences</button>
          {pluginSettingId ? (
            <button type="submit" name="return_to_trmnl" value="true">
              Save &amp; Force Refresh on TRMNL
            </button>
          ) : (
            <a class="btn" href={trmnlBaseUrl}>Back to TRMNL</a>
          )}
        </div>
      </form>

      {debug && <DebugInspector debug={debug} />}
      <script nonce={nonce}>{raw(SETTINGS_SCRIPT)}</script>
    </Layout>
  );
}

export function renderDocsPage({
  pluginName,
  pluginDescription,
}: {
  pluginName: string;
  pluginDescription: string;
}) {
  return (
    <Layout title={`Setup Guide — ${pluginName}`} pluginName={pluginName}>
      <p class="eyebrow">Knowledge Base</p>
      <h1 style="font-size: clamp(1.9rem, 4vw, 2.75rem);">Setup Guide</h1>
      <p class="lead">{pluginDescription}.</p>

      <section class="card">
        <h2>1. Install on TRMNL</h2>
        <p>
          Install <strong>{pluginName}</strong> from the TRMNL plugin directory. During installation,
          you will be redirected briefly to authorize this plugin and returned to TRMNL to save your instance.
        </p>
      </section>

      <section class="card">
        <h2>2. Configure Visually</h2>
        <p>
          Click <strong>Configure</strong> on your plugin instance in TRMNL to open the visual settings
          page. From there you can pick your Islamic geometric frame, content mode (Quran, Hadith, or alternating),
          script style, translation language, passage length, rotation cadence, and QR code toggle.
        </p>
      </section>

      <section class="card">
        <h2>3. Recommended Refresh Interval</h2>
        <p>
          For daily rotation aligned to your local midnight, set the refresh interval to{" "}
          <strong>6 hours</strong> or <strong>12 hours</strong>. If you choose{" "}
          <em>Random on Every Refresh</em>, any interval works.
        </p>
      </section>

      <section class="card">
        <h2>Sources &amp; Attribution</h2>
        <p>
          Quran verses are sourced from{" "}
          <a href="https://alquran.cloud/api" target="_blank" rel="noopener noreferrer">AlQuran Cloud</a>{" "}
          with failover to{" "}
          <a href="https://github.com/fawazahmed0/quran-api" target="_blank" rel="noopener noreferrer">fawazahmed0/quran-api</a>;
          Hadith collections are sourced from{" "}
          <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener noreferrer">fawazahmed0/hadith-api</a>.
          QR codes link to{" "}
          <a href="https://quran.com" target="_blank" rel="noopener noreferrer">Quran.com</a> and{" "}
          <a href="https://sunnah.com" target="_blank" rel="noopener noreferrer">Sunnah.com</a>.
        </p>
        <p>
          Arabic calligraphy is shaped with{" "}
          <a href="https://github.com/harfbuzz/harfbuzzjs" target="_blank" rel="noopener noreferrer">HarfBuzz</a>{" "}
          using{" "}
          <a href="https://github.com/aliftype/amiri" target="_blank" rel="noopener noreferrer">Amiri</a>{" "}
          and{" "}
          <a href="https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic" target="_blank" rel="noopener noreferrer">Noto Naskh Arabic</a>{" "}
          (SIL Open Font License 1.1). QR SVGs are generated with{" "}
          <a href="https://github.com/kazuhikoarase/qrcode-generator" target="_blank" rel="noopener noreferrer">qrcode-generator</a>.
        </p>
      </section>
    </Layout>
  );
}

export function renderSupportPage({
  pluginName,
  pluginDescription,
  trmnlBaseUrl,
}: {
  pluginName: string;
  pluginDescription: string;
  trmnlBaseUrl: string;
  origin: string;
}) {
  return (
    <Layout title={`Support — ${pluginName}`} pluginName={pluginName}>
      <p class="eyebrow">Support</p>
      <h1 style="font-size: clamp(1.9rem, 4vw, 2.75rem);">Support &amp; Troubleshooting</h1>
      <p class="lead">{pluginDescription}.</p>

      <section class="card">
        <h2>Session expired when saving settings?</h2>
        <p>
          Open the plugin from <a href={trmnlBaseUrl}>TRMNL</a> again using the <strong>Configure</strong>{" "}
          button to issue a fresh signed management session.
        </p>
      </section>

      <section class="card">
        <h2>Passage unavailable temporarily?</h2>
        <p>
          If an upstream Quran or Hadith provider is briefly unreachable, the display shows a clean fallback
          state and retries automatically on the next refresh cycle.
        </p>
      </section>

      <section class="card">
        <h2>Contact</h2>
        <p>
          Open an issue on{" "}
          <a href="https://github.com/hossain-khan/trmnl-noor/issues">GitHub</a> or email{" "}
          <a href="mailto:trmnl@hossain.dev">trmnl@hossain.dev</a>.
        </p>
      </section>
    </Layout>
  );
}

export function renderErrorPage({
  pluginName,
  title,
  message,
  trmnlBaseUrl,
}: {
  pluginName: string;
  title: string;
  message: string;
  trmnlBaseUrl: string;
}) {
  return (
    <Layout title={`${title} — ${pluginName}`} pluginName={pluginName}>
      <p class="eyebrow">Notice</p>
      <h1 style="font-size: clamp(1.8rem, 4vw, 2.6rem);">{title}</h1>
      <p class="lead">{message}</p>
      <div class="cta-row">
        <a class="btn btn--primary" href="/">Return Home</a>
        <a class="btn" href={trmnlBaseUrl}>Open TRMNL</a>
      </div>
    </Layout>
  );
}
