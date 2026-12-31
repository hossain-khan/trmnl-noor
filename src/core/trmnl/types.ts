export type ContentType = "quran" | "hadith" | "both";
export type TranslationCode =
  | "en.sahih"
  | "en.clearquran"
  | "bn.bengali"
  | "ur.jalandhry"
  | "fr.hamidullah"
  | "id.indonesian"
  | "tr.diyanet"
  | "none";
export type ScriptStyle = "uthmani" | "indopak";
export type FrameStyle = "andalusian" | "arch" | "geometric_band" | "minimal";
export type SelectionMode = "curated" | "sequential" | "random";
export type VerseLength = "auto" | "concise" | "any";

export interface UserPreferences {
  contentType: ContentType;
  translation: TranslationCode;
  showTransliteration: boolean;
  script: ScriptStyle;
  frameStyle: FrameStyle;
  selectionMode: SelectionMode;
  verseLength: VerseLength;
  showQr: boolean;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  contentType: "quran",
  translation: "en.sahih",
  showTransliteration: false,
  script: "uthmani",
  frameStyle: "andalusian",
  selectionMode: "curated",
  verseLength: "auto",
  showQr: true,
};

export interface NoorDailyPayload {
  has_data?: boolean;
  type?: string;
  arabic?: string | null;
  arabic_image_url?: string | null;
  translation?: string | null;
  transliteration?: string | null;
  reference?: string | null;
  arabic_reference?: string | null;
  grade?: string | null;
  source_url?: string | null;
  provider_used?: string | null;
  date?: string | null;
}

export interface PluginInstallation {
  accessToken: string;
  userUuid: string | null;
  pluginSettingId: number | null;
  timeZoneIana: string;
  utcOffset: number;
  preferences: UserPreferences;
  installedAt: string;
  updatedAt: string;
  lastSeenAt: string;
}

export interface LastMarkupCapture {
  receivedAt: string;
  method: string;
  path: string;
  /** Sanitized request headers (Authorization Bearer token is masked) */
  headers: Record<string, string>;
  /** Exact flat form-encoded key/value pairs received from TRMNL */
  rawFormParams: Record<string, string>;
  userUuid?: string;
  trmnl: TrmnlMarkupMetadata;
}

export interface TrmnlInstallWebhookBody {
  user: {
    id: number;
    name?: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    locale?: string;
    time_zone?: string;
    time_zone_iana?: string;
    utc_offset?: number;
    plugin_setting_id: number;
    uuid: string;
  };
}

export interface TrmnlUninstallWebhookBody {
  user_uuid: string;
}

export interface TrmnlMarkupMetadata {
  user?: {
    id?: string | number;
    name?: string;
    first_name?: string;
    last_name?: string;
    locale?: string;
    time_zone?: string;
    time_zone_iana?: string;
    utc_offset?: string | number;
  };
  device?: {
    id?: string | number;
    friendly_id?: string;
    model?: string;
    bit_depth?: string | number;
    firmware_version?: string;
    percent_charged?: string | number;
    wifi_strength?: string | number;
    height?: string | number;
    width?: string | number;
    orientation?: string;
    refresh_interval_seconds?: string | number;
    sleep_mode_enabled?: string | boolean;
    sleep_start_time?: string | number;
    sleep_end_time?: string | number;
  };
  system?: {
    timestamp_utc?: string | number;
  };
  plugin_settings?: {
    instance_name?: string;
    refresh_interval_minutes?: string | number;
  };
}

export interface TrmnlMarkupRequest {
  user_uuid?: string;
  trmnl?: TrmnlMarkupMetadata;
}

export interface TrmnlMarkupResponse {
  markup: string;
  markup_half_horizontal: string;
  markup_half_vertical: string;
  markup_quadrant: string;
  merge_variables: Record<string, unknown>;
}

export interface AppConfig {
  pluginName: string;
  pluginDescription: string;
  noorApiBaseUrl: string;
  trmnlBaseUrl: string;
  clientId: string;
  sessionSecret: string;
  allowDevPreview: boolean;
  devAccessToken?: string;
  /** Show collapsible TRMNL 3P Debug Inspector on /settings (kept false in production) */
  showDebugInspector: boolean;
}
