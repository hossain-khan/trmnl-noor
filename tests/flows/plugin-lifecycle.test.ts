import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/core/app.js";
import { SAMPLE_PREVIEW_PAYLOAD } from "../../src/core/data.js";
import { MemoryPluginStore } from "../../src/core/store.js";
import { SESSION_COOKIE_NAME } from "../../src/core/trmnl/session.js";

const CONFIG = {
  pluginName: "Noor: Quran & Hadith",
  pluginDescription: "Daily Quran verses & Sahih Hadith",
  trmnlBaseUrl: "https://trmnl.com",
  clientId: "test-client-id",
  sessionSecret: "0123456789abcdef0123456789abcdef",
  allowDevPreview: false,
  showDebugInspector: false,
};

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`).exec(setCookie);
  if (!match?.[1]) throw new Error("Missing session cookie");
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

describe("TRMNL 3P plugin lifecycle", () => {
  it("runs install -> webhook/installed -> manage -> settings -> markup -> uninstall", async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const publicJwk = await exportJWK(publicKey);
    publicJwk.kid = "test-kid";
    publicJwk.alg = "RS256";
    const jwks = createLocalJWKSet({ keys: [publicJwk] });

    const store = new MemoryPluginStore();
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.startsWith("https://trmnl.com/oauth/token")) {
        return new Response(JSON.stringify({ access_token: "tok-user-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    });

    const app = createApp({
      config: CONFIG,
      store,
      fetchImpl: fetchImpl as typeof fetch,
      jwks,
      nowMs: () => Date.parse("2026-12-17T12:00:00Z"),
    });

    // Public pages
    const home = await app.request("https://noor.example/");
    expect(home.status).toBe(200);
    expect(await home.text()).toContain("Noor: Quran &amp; Hadith");
    expect((await app.request("https://noor.example/health")).status).toBe(200);
    const docsRes = await app.request("https://noor.example/docs");
    expect(docsRes.status).toBe(200);
    expect(await docsRes.text()).not.toContain("/webhook/installed");
    expect((await app.request("https://noor.example/api-docs")).status).toBe(404);
    expect((await app.request("https://noor.example/support")).status).toBe(200);

    // 1. Install
    const callback = "https://trmnl.com/plugin_settings/new?step=done";
    const installRes = await app.request(
      `https://noor.example/install?code=abc123&installation_callback_url=${encodeURIComponent(callback)}`,
    );
    expect(installRes.status).toBe(302);
    expect(installRes.headers.get("location")).toBe(callback);

    // 2. Installed webhook
    const webhookRes = await app.request("https://noor.example/webhook/installed", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-user-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user: {
          id: 7,
          uuid: "uuid-user-1",
          plugin_setting_id: 99,
          time_zone_iana: "America/Toronto",
          utc_offset: -18000,
        },
      }),
    });
    expect(webhookRes.status).toBe(200);

    // 3. Manage (RS256 JWT)
    const nowSec = Math.floor(Date.now() / 1000);
    const jwt = await new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "test-kid" })
      .setSubject("uuid-user-1")
      .setAudience(CONFIG.clientId)
      .setIssuedAt(nowSec)
      .setExpirationTime(nowSec + 300)
      .sign(privateKey);

    const manageRes = await app.request(
      `https://noor.example/manage?uuid=uuid-user-1&jwt=${encodeURIComponent(jwt)}`,
    );
    expect(manageRes.status).toBe(302);
    expect(manageRes.headers.get("location")).toBe("/settings");
    const cookie = extractSessionCookie(manageRes);

    // 4. GET /settings
    const settingsGet = await app.request("https://noor.example/settings", {
      headers: { Cookie: cookie },
    });
    expect(settingsGet.status).toBe(200);
    const settingsHtml = await settingsGet.text();
    expect(settingsHtml).toContain("Geometric Frame Style");
    expect(settingsHtml).toContain('id="preview-calligraphy"');
    expect(settingsHtml).toContain("script=uthmani");
    expect(settingsHtml).toContain("script=indopak");
    expect(settingsHtml).toContain("data-samples=");
    expect(settingsHtml).not.toContain("TRMNL 3P Debug Inspector");

    // 5. POST /settings (save & force refresh)
    const formBody = new URLSearchParams({
      content_type: "hadith",
      translation: "en.clearquran",
      script: "indopak",
      frame_style: "arch",
      selection_mode: "sequential",
      verse_length: "concise",
      show_transliteration: "true",
      show_qr: "true",
      return_to_trmnl: "true",
    });
    const settingsPost = await app.request("https://noor.example/settings", {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: "https://noor.example",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
    });
    expect(settingsPost.status).toBe(302);
    expect(settingsPost.headers.get("location")).toBe(
      "https://trmnl.com/plugin_settings/99/edit?force_refresh=true",
    );

    // 6. POST /markup
    const markupRes = await app.request("https://noor.example/markup", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-user-1",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        user_uuid: "uuid-user-1",
        "trmnl[device][width]": "800",
        "trmnl[device][height]": "480",
        "trmnl[device][model]": "og_png",
        "trmnl[device][orientation]": "landscape",
      }).toString(),
    });
    expect(markupRes.status).toBe(200);
    const markupJson = (await markupRes.json()) as {
      markup: string;
      markup_half_horizontal: string;
      markup_half_vertical: string;
      markup_quadrant: string;
      merge_variables: Record<string, unknown>;
    };
    expect(markupJson.markup).toContain("noor_frame_top");
    expect(markupJson.markup_half_horizontal).toContain("grid--cols-2");
    expect(markupJson.markup_half_vertical).toContain("noor_frame_top");
    expect(markupJson.markup_quadrant).toContain("quadrant_chars");
    expect(markupJson.merge_variables.frame_style).toBe("arch");
    expect(markupJson.merge_variables.content_ready).toBe(true);
    expect(String(markupJson.merge_variables.calligraphy_url_full)).toMatch(
      /^https:\/\/noor\.example\/api\/calligraphy\?/,
    );

    // 6b. GET /api/calligraphy returns real HarfBuzz SVG and validates allowlist
    const badCal = await app.request("https://noor.example/api/calligraphy?type=quran&ref=999:999");
    expect(badCal.status).toBe(400);
    const calRes = await app.request(
      "https://noor.example/api/calligraphy?type=quran&ref=94:6&script=uthmani&width=720&size=lg&format=svg",
    );
    expect(calRes.status).toBe(200);
    expect(calRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(calRes.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    expect(await calRes.text()).toContain("<path");

    // 6c. GET /api/daily returns CORS-enabled public JSON with same-origin calligraphy URL
    const dailyRes = await app.request(
      "https://noor.example/api/daily?content_type=quran&script=uthmani&translation=en.sahih&selection_mode=curated",
    );
    expect(dailyRes.status).toBe(200);
    expect(dailyRes.headers.get("access-control-allow-origin")).toBe("*");
    expect(dailyRes.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    const dailyJson = (await dailyRes.json()) as { has_data: boolean; arabic_image_url: string };
    expect(dailyJson.has_data).toBe(true);
    expect(dailyJson.arabic_image_url).toMatch(/^https:\/\/noor\.example\/api\/calligraphy\?/);

    // 6d. GET /api/qr returns real 1-bit SVG QR code for allowlisted hosts only
    const badQr = await app.request("https://noor.example/api/qr?url=https://evil.example/x");
    expect(badQr.status).toBe(400);
    const qrRes = await app.request(
      "https://noor.example/api/qr?url=https%3A%2F%2Fquran.com%2F2%2F153",
    );
    expect(qrRes.status).toBe(200);
    expect(qrRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(qrRes.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    expect(await qrRes.text()).toContain('shape-rendering="crispEdges"');

    // 7. Uninstall webhook
    const uninstallRes = await app.request("https://noor.example/webhook/uninstalled", {
      method: "POST",
      headers: {
        Authorization: "Bearer tok-user-1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ user_uuid: "uuid-user-1" }),
    });
    expect(uninstallRes.status).toBe(200);
    expect(await store.getByToken("tok-user-1")).toBeNull();
    expect(await store.getByUuid("uuid-user-1")).toBeNull();
  });
});
