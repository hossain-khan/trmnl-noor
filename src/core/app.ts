import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { NONCE, secureHeaders } from "hono/secure-headers";
import {
  isContentType,
  isFrameStyle,
  isScriptStyle,
  isSelectionMode,
  isTranslationCode,
  isVerseLength,
  preferencesFor,
  resolveDeviceProfile,
  SAMPLE_HADITH_PREVIEW_PAYLOAD,
  SAMPLE_PREVIEW_PAYLOAD,
} from "./data.js";
import { buildCacheKey, cachedJsonValue } from "./noor/cache.js";
import {
  clampCalligraphyWidth,
  parseTrimFlag,
  renderArabicCalligraphySvg,
  resolveCalligraphyFontSize,
} from "./noor/calligraphy.js";
import { resolveDailyPassage } from "./noor/daily.js";
import { fetchHadithWithFailover, findAllowlistedHadithRef } from "./noor/hadith.js";
import { generateOneBitQrSvg, isAllowedQrUrl } from "./noor/qr.js";
import { fetchQuranAyahWithFailover, findAllowlistedAyahRef } from "./noor/quran.js";
import { buildMarkupResponse } from "./render.js";
import type { PluginStore } from "./store.js";
import { parseMarkupRequest } from "./trmnl/form.js";
import {
  JwtVerificationError,
  verifyManagementJwt,
  type JwksResolver,
} from "./trmnl/jwt.js";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "./trmnl/session.js";
import { exchangeInstallCode, TokenExchangeError } from "./trmnl/token.js";
import {
  DEFAULT_PREFERENCES,
  type AppConfig,
  type PluginInstallation,
  type TrmnlInstallWebhookBody,
  type TrmnlUninstallWebhookBody,
  type UserPreferences,
} from "./trmnl/types.js";
import {
  renderDocsPage,
  renderErrorPage,
  renderHomePage,
  renderSettingsPage,
  renderSupportPage,
} from "../ui/pages.js";

export interface AppDependencies {
  config: AppConfig;
  store: PluginStore;
  fetchImpl?: typeof fetch;
  jwks?: JwksResolver;
  nowMs?: () => number;
}

function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

function isSafeRedirectUrl(rawUrl: string, trustedBaseUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    const trusted = new URL(trustedBaseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    return parsed.origin === trusted.origin;
  } catch {
    return false;
  }
}

function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/webhook/") || pathname === "/markup" || pathname === "/health";
}

function maskBearerHeader(header: string): string {
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match?.[1]) return "••••";
  return "Bearer ••••••••";
}

const CAPTURED_HEADER_ALLOWLIST = new Set([
  "authorization",
  "content-type",
  "content-length",
  "accept",
  "user-agent",
  "host",
]);

function captureSafeHeaders(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!CAPTURED_HEADER_ALLOWLIST.has(lower)) return;
    out[lower] = lower === "authorization" ? maskBearerHeader(value) : value;
  });
  return out;
}

function captureRawFormParams(rawBody: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(rawBody).entries()) {
    if (/^trmnl\[device\]\[(width|height|orientation|bit_depth|model)\]$/.test(k)) out[k] = v;
  }
  return out;
}

function buildDevInstallation(token: string, nowIso: string): PluginInstallation {
  return {
    accessToken: token,
    userUuid: "00000000-0000-4000-8000-000000000000",
    pluginSettingId: 0,
    timeZoneIana: "UTC",
    utcOffset: 0,
    preferences: { ...DEFAULT_PREFERENCES },
    installedAt: nowIso,
    updatedAt: nowIso,
    lastSeenAt: nowIso,
  };
}

export function createApp(deps: AppDependencies): Hono {
  const {
    config,
    store,
    fetchImpl = fetch,
    jwks,
    nowMs = () => Date.now(),
  } = deps;

  const app = new Hono();

  let trustedTrmnlOrigin: string | null = null;
  try {
    trustedTrmnlOrigin = new URL(config.trmnlBaseUrl).origin;
  } catch {
    trustedTrmnlOrigin = null;
  }

  // Override secureHeaders' default same-origin CORP on public /api/* routes
  // so GitHub Pages and TRMNL can embed SVG calligraphy & QR images cross-origin.
  app.use("*", async (c, next) => {
    await next();
    if (c.req.path.startsWith("/api/")) {
      c.res.headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    }
  });

  app.use(
    "*",
    secureHeaders({
      xFrameOptions: "DENY",
      referrerPolicy: "no-referrer",
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'", NONCE],
        imgSrc: ["'self'", "data:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        // Include TRMNL origin because Chromium/Safari enforce form-action on 302 redirects after POST /settings
        formAction: trustedTrmnlOrigin ? ["'self'", trustedTrmnlOrigin] : ["'self'"],
        frameAncestors: ["'none'"],
      },
    }),
  );

  // Prevent browser/proxy caching of sensitive auth & settings routes
  app.use("/manage", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });
  app.use("/settings", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  // CSRF defense-in-depth on cookie-authenticated browser form routes only
  app.use("/settings", csrf());

  app.get("/", (c) =>
    c.html(
      renderHomePage({
        pluginName: config.pluginName,
        pluginDescription: config.pluginDescription,
        trmnlBaseUrl: config.trmnlBaseUrl,
        origin: new URL(c.req.url).origin,
      }),
    ),
  );

  app.get("/health", (c) => c.json({ ok: true }));

  /**
   * Public read-only daily/random scripture endpoint (used by the GitHub Pages interactive studio).
   */
  app.get("/api/daily", async (c) => {
    const rawContent = c.req.query("content_type");
    const rawTranslation = c.req.query("translation");
    const rawScript = c.req.query("script");
    const rawMode = c.req.query("selection_mode");
    const rawLength = c.req.query("verse_length");
    const rawTranslit = (c.req.query("show_transliteration") ?? "").trim().toLowerCase();
    const rawWidth = Number(c.req.query("width")) || 800;
    const rawTz = Number(c.req.query("tz")) || 0;

    const preferences: UserPreferences = {
      contentType: isContentType(rawContent) ? rawContent : DEFAULT_PREFERENCES.contentType,
      translation: isTranslationCode(rawTranslation) ? rawTranslation : DEFAULT_PREFERENCES.translation,
      showTransliteration: rawTranslit === "true" || rawTranslit === "yes" || rawTranslit === "1",
      script: isScriptStyle(rawScript) ? rawScript : DEFAULT_PREFERENCES.script,
      frameStyle: DEFAULT_PREFERENCES.frameStyle,
      selectionMode: isSelectionMode(rawMode) ? rawMode : DEFAULT_PREFERENCES.selectionMode,
      verseLength: isVerseLength(rawLength) ? rawLength : DEFAULT_PREFERENCES.verseLength,
      showQr: true,
    };

    const origin = new URL(c.req.url).origin;
    const payload = await resolveDailyPassage({
      origin,
      preferences,
      deviceWidth: Math.min(2560, Math.max(320, rawWidth)),
      utcOffsetSeconds: Math.min(50_400, Math.max(-43_200, rawTz)),
      store,
      nowMs: nowMs(),
    });

    const isRandom = preferences.selectionMode === "random";
    return c.json(payload, 200, {
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Cache-Control": isRandom ? "no-store" : "public, max-age=3600",
    });
  });

  /**
   * 1-bit SVG QR Code Endpoint (strictly allowlisted to https://quran.com and https://sunnah.com)
   */
  app.get("/api/qr", (c) => {
    const targetUrl = c.req.query("url")?.trim();
    if (!isAllowedQrUrl(targetUrl)) {
      return c.json(
        { error: "invalid_qr_url", message: "URL must use HTTPS and point to quran.com or sunnah.com." },
        400,
      );
    }

    const svg = generateOneBitQrSvg(targetUrl!);
    return c.body(svg, 200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=2592000, immutable",
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
  });

  /**
   * Localized HarfBuzz 1-bit SVG Arabic Calligraphy Endpoint
   */
  app.get("/api/calligraphy", async (c) => {
    const type = (c.req.query("type") ?? "").trim().toLowerCase();
    const format = (c.req.query("format") ?? "svg").trim().toLowerCase();
    const rawRef = c.req.query("ref");

    if (type !== "quran" && type !== "hadith") {
      return c.json(
        { error: "invalid_type", message: 'Query parameter "type" must be "quran" or "hadith".' },
        400,
      );
    }

    if (format !== "svg") {
      return c.json(
        { error: "unsupported_format", message: "Only format=svg is supported." },
        400,
      );
    }

    const script = (c.req.query("script") ?? "").trim().toLowerCase() === "indopak"
      ? "indopak"
      : "uthmani";
    const width = clampCalligraphyWidth(c.req.query("width"));
    const { fontSizePx, sizeKey } = resolveCalligraphyFontSize(c.req.query("size"));
    const trim = parseTrimFlag(c.req.query("trim"));
    const CALLIGRAPHY_TTL_SECONDS = 2_592_000; // 30 days
    const USER_AGENT = "trmnl-noor/2.0 (+https://noor.trmnl.us)";

    let normalizedRef = "";
    let arabicText = "";
    let ariaLabel = "";

    if (type === "quran") {
      const ayahRef = findAllowlistedAyahRef(rawRef);
      if (!ayahRef) {
        return c.json(
          { error: "invalid_ref", message: 'Reference must match an allowlisted curated Quran verse (e.g. "2:153").' },
          400,
        );
      }
      normalizedRef = `${ayahRef.surah}:${ayahRef.ayah}`;
      const fetched = await cachedJsonValue(
        c,
        "noor",
        `arabic/quran/${normalizedRef}`,
        CALLIGRAPHY_TTL_SECONDS,
        () =>
          fetchQuranAyahWithFailover({
            ref: ayahRef,
            dayIndex: 0,
            translation: "none",
            showTransliteration: false,
            allowedTiers: ["short", "medium", "long"],
            userAgent: USER_AGENT,
          }),
      );
      arabicText = fetched.arabic;
      ariaLabel = fetched.reference;
    } else {
      const hadithRef = findAllowlistedHadithRef(rawRef);
      if (!hadithRef) {
        return c.json(
          { error: "invalid_ref", message: 'Reference must match an allowlisted curated Hadith (e.g. "nawawi:33").' },
          400,
        );
      }
      normalizedRef = `${hadithRef.collection}:${hadithRef.number}`;
      const fetched = await cachedJsonValue(
        c,
        "noor",
        `arabic/hadith/${normalizedRef}`,
        CALLIGRAPHY_TTL_SECONDS,
        () =>
          fetchHadithWithFailover({
            ref: hadithRef,
            dayIndex: 0,
            allowedTiers: ["short", "medium", "long"],
            userAgent: USER_AGENT,
          }),
      );
      arabicText = fetched.arabic;
      ariaLabel = fetched.reference;
    }

    if (!arabicText) {
      return c.json(
        { error: "no_arabic_text", message: "Arabic text is unavailable for this reference." },
        400,
      );
    }

    const cfCaches =
      typeof caches !== "undefined"
        ? (caches as CacheStorage & { default?: Cache }).default ?? null
        : null;
    const cacheKey = buildCacheKey(
      "noor",
      `v1.1/calligraphy/${type}/${normalizedRef}/${script}/${width}/${sizeKey}/${trim ? "trim" : "full"}/${format}`,
    );

    if (cfCaches) {
      try {
        const cached = await cfCaches.match(cacheKey);
        if (cached) {
          const hit = new Response(cached.body, cached);
          hit.headers.set("X-Cache", "HIT");
          hit.headers.set("Access-Control-Allow-Origin", "*");
          hit.headers.set("Cross-Origin-Resource-Policy", "cross-origin");
          return hit;
        }
      } catch {
        // Proceed to render on cache read error
      }
    }

    const svg = await renderArabicCalligraphySvg({
      text: arabicText,
      script,
      width,
      fontSizePx,
      trim,
      ariaLabel,
    });

    const response = c.body(svg, 200, {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": `public, max-age=${CALLIGRAPHY_TTL_SECONDS}, immutable`,
      "Access-Control-Allow-Origin": "*",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "X-Cache": cfCaches ? "MISS" : "BYPASS",
    });

    if (cfCaches) {
      try {
        c.executionCtx.waitUntil(cfCaches.put(cacheKey, response.clone()).catch(() => {}));
      } catch {
        // executionCtx unavailable in unit tests
      }
    }

    return response;
  });

  app.get("/docs", (c) =>
    c.html(
      renderDocsPage({
        pluginName: config.pluginName,
        pluginDescription: config.pluginDescription,
      }),
    ),
  );

  app.get("/support", (c) =>
    c.html(
      renderSupportPage({
        pluginName: config.pluginName,
        pluginDescription: config.pluginDescription,
        trmnlBaseUrl: config.trmnlBaseUrl,
        origin: new URL(c.req.url).origin,
      }),
    ),
  );

  /**
   * 1. Installation URL (GET /install?code=...&installation_callback_url=...)
   */
  app.get("/install", async (c) => {
    const code = c.req.query("code") ?? "";
    const callbackUrl = c.req.query("installation_callback_url") ?? "";

    if (!code || !callbackUrl || !isSafeRedirectUrl(callbackUrl, config.trmnlBaseUrl)) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Invalid Installation Request",
          message: "Missing or invalid TRMNL installation parameters.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        400,
      );
    }

    let accessToken: string;
    try {
      accessToken = await exchangeInstallCode(code, config.trmnlBaseUrl, fetchImpl);
    } catch (err) {
      const status = err instanceof TokenExchangeError ? err.statusCode : 502;
      const message = err instanceof Error ? err.message : "Failed to exchange TRMNL code";
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Installation Failed",
          message,
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        status as 400 | 502,
      );
    }

    const nowIso = new Date(nowMs()).toISOString();
    const existing = await store.getByToken(accessToken);
    if (!existing) {
      await store.saveByToken({
        accessToken,
        userUuid: null,
        pluginSettingId: null,
        timeZoneIana: "UTC",
        utcOffset: 0,
        preferences: { ...DEFAULT_PREFERENCES },
        installedAt: nowIso,
        updatedAt: nowIso,
        lastSeenAt: nowIso,
      });
    }

    return c.redirect(callbackUrl, 302);
  });

  /**
   * 2. Installation Success Webhook (POST /webhook/installed)
   */
  app.post("/webhook/installed", async (c) => {
    const token = extractBearerToken(c.req.header("Authorization"));
    if (!token) {
      return c.json({ error: "Missing Authorization Bearer token" }, 401);
    }

    let body: Partial<TrmnlInstallWebhookBody>;
    try {
      body = await c.req.json<Partial<TrmnlInstallWebhookBody>>();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const user = body.user;
    if (!user || typeof user.uuid !== "string" || !user.uuid) {
      return c.json({ error: "Missing user.uuid in webhook payload" }, 400);
    }

    const nowIso = new Date(nowMs()).toISOString();
    const existing = await store.getByToken(token);
    if (!existing) {
      return c.json({ error: "Unknown installation token" }, 401);
    }
    if (existing.userUuid && existing.userUuid !== user.uuid) {
      return c.json({ error: "Token is already bound to a different installation" }, 409);
    }

    const record: PluginInstallation = {
      accessToken: token,
      userUuid: user.uuid,
      pluginSettingId:
        typeof user.plugin_setting_id === "number" ? user.plugin_setting_id : null,
      timeZoneIana: typeof user.time_zone_iana === "string" ? user.time_zone_iana : existing.timeZoneIana,
      utcOffset: typeof user.utc_offset === "number" ? user.utc_offset : existing.utcOffset,
      preferences: existing.preferences ?? { ...DEFAULT_PREFERENCES },
      installedAt: existing.userUuid ? existing.installedAt : nowIso,
      updatedAt: nowIso,
      lastSeenAt: nowIso,
    };

    await store.saveByToken(record);
    return c.json({ ok: true });
  });

  /**
   * 3. Plugin Management URL (GET /manage?uuid=...&jwt=...)
   */
  app.get("/manage", async (c) => {
    const uuid = c.req.query("uuid") ?? "";
    const jwt = c.req.query("jwt") ?? "";

    try {
      await verifyManagementJwt({
        token: jwt,
        expectedUuid: uuid,
        clientId: config.clientId,
        trmnlBaseUrl: config.trmnlBaseUrl,
        jwks,
      });
    } catch (err) {
      const message =
        err instanceof JwtVerificationError ? err.message : "Invalid TRMNL management token";
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Authentication Failed",
          message,
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        403,
      );
    }

    const installation = await store.getByUuid(uuid);
    if (!installation) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Installation Not Found",
          message:
            "We could not find an active installation for this TRMNL instance. Try reinstalling the plugin.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        404,
      );
    }

    if (!config.sessionSecret) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Server Misconfigured",
          message: "Missing SESSION_SECRET configuration on the plugin server.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        500,
      );
    }

    const sessionToken = await createSessionToken(
      uuid,
      config.sessionSecret,
      Math.floor(nowMs() / 1000),
    );
    const isHttps = new URL(c.req.url).protocol === "https:";
    setCookie(c, SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "Lax",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });

    return c.redirect("/settings", 302);
  });

  /**
   * Internal Settings UI (GET /settings, POST /settings)
   */
  app.get("/settings", async (c) => {
    const cookie = getCookie(c, SESSION_COOKIE_NAME);
    const session = await verifySessionToken(
      cookie,
      config.sessionSecret,
      Math.floor(nowMs() / 1000),
    );
    if (!session) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Session Expired",
          message: "Your settings session has expired or is missing.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        401,
      );
    }

    const installation = await store.getByUuid(session.uuid);
    if (!installation) {
      deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Installation Not Found",
          message: "This plugin instance is no longer installed.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        404,
      );
    }

    const now = nowMs();
    const origin = new URL(c.req.url).origin;
    const preferences = preferencesFor(installation);
    const [liveQuran, liveHadith] = await Promise.all([
      resolveDailyPassage({
        origin,
        preferences: { ...preferences, contentType: "quran" },
        deviceWidth: 800,
        utcOffsetSeconds: installation.utcOffset || 0,
        store,
        nowMs: now,
      }).catch(() => SAMPLE_PREVIEW_PAYLOAD),
      resolveDailyPassage({
        origin,
        preferences: { ...preferences, contentType: "hadith" },
        deviceWidth: 800,
        utcOffsetSeconds: installation.utcOffset || 0,
        store,
        nowMs: now,
      }).catch(() => SAMPLE_HADITH_PREVIEW_PAYLOAD),
    ]);
    const debug = config.showDebugInspector
      ? {
          lastMarkup: await store.getLastMarkup(installation.userUuid ?? installation.accessToken),
          mergeVariablesPreview: buildMarkupResponse({
            pluginName: config.pluginName,
            installation,
            payload: preferences.contentType === "hadith" ? liveHadith : liveQuran,
          }).merge_variables,
        }
      : undefined;

    return c.html(
      renderSettingsPage({
        pluginName: config.pluginName,
        trmnlBaseUrl: config.trmnlBaseUrl,
        preferences,
        preview: liveQuran,
        hadithPreview: liveHadith,
        pluginSettingId: installation.pluginSettingId,
        debug,
        nonce: c.get("secureHeadersNonce"),
        updatedAt: now,
      }),
    );
  });

  app.post("/settings", async (c) => {
    const cookie = getCookie(c, SESSION_COOKIE_NAME);
    const session = await verifySessionToken(
      cookie,
      config.sessionSecret,
      Math.floor(nowMs() / 1000),
    );
    if (!session) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Session Expired",
          message: "Your settings session expired before saving.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        401,
      );
    }

    const installation = await store.getByUuid(session.uuid);
    if (!installation) {
      deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Installation Not Found",
          message: "This plugin instance is no longer installed.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        404,
      );
    }

    const form = await c.req.parseBody();
    const existingPrefs = preferencesFor(installation);
    const contentType = form.content_type ?? existingPrefs.contentType;
    const translation = form.translation ?? existingPrefs.translation;
    const script = form.script ?? existingPrefs.script;
    const frameStyle = form.frame_style ?? existingPrefs.frameStyle;
    const selectionMode = form.selection_mode ?? existingPrefs.selectionMode;
    const verseLength = form.verse_length ?? existingPrefs.verseLength;

    if (
      !isContentType(contentType) ||
      !isTranslationCode(translation) ||
      !isScriptStyle(script) ||
      !isFrameStyle(frameStyle) ||
      !isSelectionMode(selectionMode) ||
      !isVerseLength(verseLength)
    ) {
      return c.html(
        renderErrorPage({
          pluginName: config.pluginName,
          title: "Invalid Preferences",
          message: "Please open your settings and select from the listed options.",
          trmnlBaseUrl: config.trmnlBaseUrl,
        }),
        400,
      );
    }

    const updatedPrefs: UserPreferences = {
      contentType,
      translation,
      showTransliteration: form.show_transliteration === "true",
      script,
      frameStyle,
      selectionMode,
      verseLength,
      showQr: form.show_qr === "true",
    };

    const now = nowMs();
    const nowIso = new Date(now).toISOString();
    const updated: PluginInstallation = {
      ...installation,
      preferences: updatedPrefs,
      updatedAt: nowIso,
      lastSeenAt: nowIso,
    };

    await store.saveByToken(updated);

    const shouldReturn = form.return_to_trmnl === "true";
    if (shouldReturn && updated.pluginSettingId) {
      deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
      const returnUrl = `${config.trmnlBaseUrl.replace(/\/+$/, "")}/plugin_settings/${updated.pluginSettingId}/edit?force_refresh=true`;
      return c.redirect(returnUrl, 302);
    }

    const origin = new URL(c.req.url).origin;
    const [liveQuran, liveHadith] = await Promise.all([
      resolveDailyPassage({
        origin,
        preferences: { ...updatedPrefs, contentType: "quran" },
        deviceWidth: 800,
        utcOffsetSeconds: updated.utcOffset || 0,
        store,
        nowMs: now,
      }).catch(() => SAMPLE_PREVIEW_PAYLOAD),
      resolveDailyPassage({
        origin,
        preferences: { ...updatedPrefs, contentType: "hadith" },
        deviceWidth: 800,
        utcOffsetSeconds: updated.utcOffset || 0,
        store,
        nowMs: now,
      }).catch(() => SAMPLE_HADITH_PREVIEW_PAYLOAD),
    ]);
    const debug = config.showDebugInspector
      ? {
          lastMarkup: await store.getLastMarkup(updated.userUuid ?? updated.accessToken),
          mergeVariablesPreview: buildMarkupResponse({
            pluginName: config.pluginName,
            installation: updated,
            payload: updatedPrefs.contentType === "hadith" ? liveHadith : liveQuran,
          }).merge_variables,
        }
      : undefined;

    return c.html(
      renderSettingsPage({
        pluginName: config.pluginName,
        trmnlBaseUrl: config.trmnlBaseUrl,
        preferences: updatedPrefs,
        preview: liveQuran,
        hadithPreview: liveHadith,
        pluginSettingId: updated.pluginSettingId,
        saved: true,
        debug,
        nonce: c.get("secureHeadersNonce"),
        updatedAt: now,
      }),
    );
  });

  /**
   * 4. Plugin Markup URL (POST /markup)
   */
  app.post("/markup", async (c) => {
    const token = extractBearerToken(c.req.header("Authorization"));
    const now = nowMs();
    const nowIso = new Date(now).toISOString();

    let installation: PluginInstallation | null = token ? await store.getByToken(token) : null;

    if (!installation && config.allowDevPreview) {
      const devToken = config.devAccessToken || token || "dev-local-token";
      installation = (await store.getByToken(devToken)) ?? buildDevInstallation(devToken, nowIso);
    }

    if (!installation) {
      return c.json(
        { error: token ? "Unknown installation token" : "Missing Bearer token" },
        token ? 404 : 401,
      );
    }

    const rawBody = await c.req.text();
    const parsedRequest = parseMarkupRequest(rawBody);
    const metadata = parsedRequest.trmnl;
    const profile = resolveDeviceProfile(metadata?.device);
    const prefs = preferencesFor(installation);
    const utcOffset =
      Number(metadata?.user?.utc_offset) || installation.utcOffset || 0;

    if (config.showDebugInspector) {
      const rawFormParams = captureRawFormParams(rawBody);
      const parsedDebug = parseMarkupRequest(new URLSearchParams(rawFormParams).toString());
      await store.setLastMarkup(installation.userUuid ?? installation.accessToken, {
        receivedAt: nowIso,
        method: c.req.method,
        path: "/markup",
        headers: captureSafeHeaders(c.req.raw),
        rawFormParams,
        trmnl: parsedDebug.trmnl ?? {},
      });
    }

    const origin = new URL(c.req.url).origin;
    const payload = await resolveDailyPassage({
      origin,
      preferences: prefs,
      deviceWidth: profile.width,
      utcOffsetSeconds: utcOffset,
      store,
      nowMs: now,
    });

    const response = buildMarkupResponse({
      pluginName: config.pluginName,
      installation,
      payload,
      metadata,
    });

    return c.json(response);
  });

  /**
   * 5. Uninstallation Webhook (POST /webhook/uninstalled)
   */
  app.post("/webhook/uninstalled", async (c) => {
    const token = extractBearerToken(c.req.header("Authorization"));
    if (!token) {
      return c.json({ error: "Missing Authorization Bearer token" }, 401);
    }

    let body: Partial<TrmnlUninstallWebhookBody> = {};
    try {
      body = await c.req.json<Partial<TrmnlUninstallWebhookBody>>();
    } catch {
      // Proceed with token-based deletion even if body is malformed
    }

    await store.deleteByToken(token);
    if (typeof body.user_uuid === "string" && body.user_uuid) {
      await store.deleteByUuid(body.user_uuid);
    }

    return c.json({ ok: true });
  });

  app.notFound((c) => {
    const pathname = new URL(c.req.url).pathname;
    if (isApiPath(pathname)) {
      return c.json({ error: "Not Found" }, 404);
    }
    return c.html(
      renderErrorPage({
        pluginName: config.pluginName,
        title: "Page Not Found",
        message: "The page you requested does not exist on this plugin server.",
        trmnlBaseUrl: config.trmnlBaseUrl,
      }),
      404,
    );
  });

  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      return err.getResponse();
    }
    const pathname = new URL(c.req.url).pathname;
    console.error(
      JSON.stringify({
        level: "error",
        method: c.req.method,
        path: pathname,
        error: err.name || "Error",
        message: err.message || "Unexpected server error",
      }),
    );
    if (isApiPath(pathname)) {
      return c.json({ error: "Internal server error" }, 500);
    }
    return c.html(
      renderErrorPage({
        pluginName: config.pluginName,
        title: "Something Went Wrong",
        message: "An unexpected server error occurred. Please try again in a moment.",
        trmnlBaseUrl: config.trmnlBaseUrl,
      }),
      500,
    );
  });

  return app;
}
