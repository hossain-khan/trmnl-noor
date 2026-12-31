import { createApp } from "../../core/app.js";
import type { AppConfig } from "../../core/trmnl/types.js";
import { CloudflareKvStore } from "./kv-store.js";

export interface CloudflareEnv {
  PLUGIN_KV: KVNamespace;
  PLUGIN_NAME?: string;
  PLUGIN_DESCRIPTION?: string;
  NOOR_API_BASE_URL?: string;
  TRMNL_BASE_URL?: string;
  TRMNL_CLIENT_ID?: string;
  TRMNL_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  ALLOW_DEV_PREVIEW?: string;
  DEV_ACCESS_TOKEN?: string;
  SHOW_DEBUG_INSPECTOR?: string;
}

function buildConfig(env: CloudflareEnv): AppConfig {
  return {
    pluginName: env.PLUGIN_NAME || "Noor: Quran & Hadith",
    pluginDescription: env.PLUGIN_DESCRIPTION || "Daily Quran verses & Sahih Hadith",
    noorApiBaseUrl: (env.NOOR_API_BASE_URL || "https://api.trmnl.us/noor/v1").replace(/\/+$/, ""),
    trmnlBaseUrl: env.TRMNL_BASE_URL || "https://trmnl.com",
    clientId: env.TRMNL_CLIENT_ID || "",
    sessionSecret: env.SESSION_SECRET || "",
    allowDevPreview: env.ALLOW_DEV_PREVIEW === "true",
    devAccessToken: env.DEV_ACCESS_TOKEN,
    showDebugInspector: env.SHOW_DEBUG_INSPECTOR === "true",
  };
}

export default {
  async fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response> {
    const store = new CloudflareKvStore(env.PLUGIN_KV);
    const app = createApp({
      config: buildConfig(env),
      store,
    });
    return app.fetch(request, env, ctx);
  },
};
