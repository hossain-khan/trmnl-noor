import type {
  LastMarkupCapture,
  NoorDailyPayload,
  PluginInstallation,
} from "./trmnl/types.js";

/**
 * Platform-agnostic persistence layer for TRMNL Third Party plugin installations
 * and cached daily scripture responses.
 */
export interface PluginStore {
  saveByToken(installation: PluginInstallation): Promise<void>;
  getByToken(accessToken: string): Promise<PluginInstallation | null>;
  getByUuid(userUuid: string): Promise<PluginInstallation | null>;
  deleteByToken(accessToken: string): Promise<void>;
  deleteByUuid(userUuid: string): Promise<void>;
  getCachedDaily(cacheKey: string): Promise<NoorDailyPayload | null>;
  setCachedDaily(cacheKey: string, payload: NoorDailyPayload, ttlSeconds: number): Promise<void>;
  getLastMarkup(userUuid: string): Promise<LastMarkupCapture | null>;
  setLastMarkup(userUuid: string, capture: LastMarkupCapture): Promise<void>;
}

/**
 * In-memory PluginStore for unit tests and local simulation.
 */
export class MemoryPluginStore implements PluginStore {
  private readonly byToken = new Map<string, PluginInstallation>();
  private readonly tokenByUuid = new Map<string, string>();
  private readonly dailyCache = new Map<string, { payload: NoorDailyPayload; expiresAt: number }>();
  private readonly lastMarkup = new Map<string, LastMarkupCapture>();

  async saveByToken(installation: PluginInstallation): Promise<void> {
    const copy = structuredClone(installation);
    this.byToken.set(copy.accessToken, copy);
    if (copy.userUuid) {
      this.tokenByUuid.set(copy.userUuid, copy.accessToken);
    }
  }

  async getByToken(accessToken: string): Promise<PluginInstallation | null> {
    const found = this.byToken.get(accessToken);
    return found ? structuredClone(found) : null;
  }

  async getByUuid(userUuid: string): Promise<PluginInstallation | null> {
    const token = this.tokenByUuid.get(userUuid);
    if (!token) return null;
    return this.getByToken(token);
  }

  async deleteByToken(accessToken: string): Promise<void> {
    const existing = this.byToken.get(accessToken);
    if (existing?.userUuid) {
      this.tokenByUuid.delete(existing.userUuid);
      this.lastMarkup.delete(existing.userUuid);
    }
    this.lastMarkup.delete(accessToken);
    this.byToken.delete(accessToken);
  }

  async deleteByUuid(userUuid: string): Promise<void> {
    const token = this.tokenByUuid.get(userUuid);
    this.tokenByUuid.delete(userUuid);
    this.lastMarkup.delete(userUuid);
    if (token) {
      this.lastMarkup.delete(token);
      this.byToken.delete(token);
    }
  }

  async getCachedDaily(cacheKey: string): Promise<NoorDailyPayload | null> {
    const entry = this.dailyCache.get(cacheKey);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      this.dailyCache.delete(cacheKey);
      return null;
    }
    return structuredClone(entry.payload);
  }

  async setCachedDaily(cacheKey: string, payload: NoorDailyPayload, ttlSeconds: number): Promise<void> {
    this.dailyCache.set(cacheKey, {
      payload: structuredClone(payload),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async getLastMarkup(userUuid: string): Promise<LastMarkupCapture | null> {
    const found = this.lastMarkup.get(userUuid);
    return found ? structuredClone(found) : null;
  }

  async setLastMarkup(userUuid: string, capture: LastMarkupCapture): Promise<void> {
    this.lastMarkup.set(userUuid, structuredClone(capture));
  }
}
