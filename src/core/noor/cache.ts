import type { Context } from "hono";

function getDefaultCache(): Cache | null {
  if (typeof caches === "undefined") return null;
  const cfCaches = caches as CacheStorage & { default?: Cache };
  return cfCaches.default ?? null;
}

export function buildCacheKey(plugin: string, key: string): Request {
  const safePath = key.replace(/^\/+/, "");
  return new Request(`https://cache.internal/${encodeURIComponent(plugin)}/${safePath}`, {
    method: "GET",
  });
}

function safeWaitUntil(c: Context, promise: Promise<unknown>): void {
  try {
    c.executionCtx.waitUntil(promise);
  } catch {
    promise.catch(() => {});
  }
}

/**
 * Caches an intermediate upstream JSON payload in Cloudflare's Edge Cache API.
 * Falls back gracefully to calling `producer()` directly in Node/Vitest.
 */
export async function cachedJsonValue<T>(
  c: Context,
  plugin: string,
  key: string,
  ttlSeconds: number,
  producer: () => Promise<T>,
): Promise<T> {
  const cache = getDefaultCache();
  const cacheKey = buildCacheKey(plugin, `val/${key}`);

  if (cache && ttlSeconds > 0) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        return (await hit.json()) as T;
      }
    } catch {
      // Proceed to producer on cache lookup failure
    }
  }

  const value = await producer();
  if (cache && ttlSeconds > 0) {
    const res = new Response(JSON.stringify(value), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=${ttlSeconds}`,
      },
    });
    safeWaitUntil(c, cache.put(cacheKey, res).catch(() => {}));
  }

  return value;
}
