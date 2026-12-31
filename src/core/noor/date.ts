export interface LocalDateInfo {
  /** YYYY-MM-DD in resolved timezone */
  isoDate: string;
  /** DD-MM-YYYY in resolved timezone (used by Aladhan API etc.) */
  dmyDate: string;
  /** Integer days since 1970-01-01 in resolved timezone */
  dayIndex: number;
  /** Normalized timezone label (e.g. "UTC", "UTC-05:00", "America/Toronto") */
  resolvedTz: string;
}

const MS_PER_DAY = 86_400_000;

function formatOffsetLabel(offsetSeconds: number): string {
  if (offsetSeconds === 0) return 'UTC';
  const sign = offsetSeconds >= 0 ? '+' : '-';
  const abs = Math.abs(offsetSeconds);
  const hours = String(Math.floor(abs / 3600)).padStart(2, '0');
  const mins = String(Math.floor((abs % 3600) / 60)).padStart(2, '0');
  return `UTC${sign}${hours}:${mins}`;
}

function buildDateInfo(year: number, month: number, day: number, resolvedTz: string): LocalDateInfo {
  const yyyy = String(year).padStart(4, '0');
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const dayIndex = Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
  return {
    isoDate: `${yyyy}-${mm}-${dd}`,
    dmyDate: `${dd}-${mm}-${yyyy}`,
    dayIndex,
    resolvedTz,
  };
}

/**
 * Resolves a local calendar date from either:
 * - TRMNL `{{ trmnl.user.utc_offset }}` integer seconds (e.g. "-18000", "19800")
 * - An IANA timezone identifier (e.g. "America/Toronto")
 * - Undefined / invalid -> falls back cleanly to UTC.
 */
export function resolveLocalDate(tzParam?: string, now: Date = new Date()): LocalDateInfo {
  const raw = tzParam?.trim();

  if (raw && /^[+-]?\d+$/.test(raw)) {
    const offsetSeconds = Number.parseInt(raw, 10);
    // Clamp to valid timezone offset range (-12h .. +14h)
    if (offsetSeconds >= -43_200 && offsetSeconds <= 50_400) {
      const shifted = new Date(now.getTime() + offsetSeconds * 1000);
      return buildDateInfo(
        shifted.getUTCFullYear(),
        shifted.getUTCMonth() + 1,
        shifted.getUTCDate(),
        formatOffsetLabel(offsetSeconds),
      );
    }
  }

  if (raw) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: raw,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);

      const year = Number(parts.find((p) => p.type === 'year')?.value);
      const month = Number(parts.find((p) => p.type === 'month')?.value);
      const day = Number(parts.find((p) => p.type === 'day')?.value);
      if (year && month && day) {
        return buildDateInfo(year, month, day, raw);
      }
    } catch {
      // Invalid IANA timezone -> fall back to UTC
    }
  }

  return buildDateInfo(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate(), 'UTC');
}

/** FNV-1a 32-bit hash for deterministic PRNG seeding */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32 deterministic PRNG returning values in [0, 1) */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a deterministically shuffled copy of `items` for a given integer seed */
export function deterministicShuffle<T>(items: readonly T[], seed: number): T[] {
  const copy = [...items];
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function cycleSeed(salt: string, cycle: number): number {
  return (hashString(salt) ^ Math.imul(cycle + 1, 0x9e3779b1)) >>> 0;
}

/**
 * Stateless, zero-repeat-per-cycle daily item selector with cross-cycle boundary protection.
 * - Every item in `items` is visited exactly once per `items.length`-day cycle in a
 *   deterministic shuffled order unique to `(salt, cycle)`.
 * - Guarantees two consecutive days NEVER return the same item (for `items.length >= 2`),
 *   even across cycle boundaries.
 */
export function pickDaily<T>(items: readonly T[], dayIndex: number, salt: string): T {
  if (items.length === 0) {
    throw new Error(`pickDaily called with empty array (salt=${salt})`);
  }
  if (items.length === 1) {
    return items[0]!;
  }
  if (items.length === 2) {
    const startOffset = hashString(salt) & 1;
    const idx = (((dayIndex + startOffset) % 2) + 2) % 2;
    return items[idx]!;
  }

  const cycle = Math.floor(dayIndex / items.length);
  const offset = ((dayIndex % items.length) + items.length) % items.length;
  const shuffled = deterministicShuffle(items, cycleSeed(salt, cycle));

  // Because only indices 0 and 1 can be swapped (and items.length >= 3),
  // index `items.length - 1` of any cycle is invariant — so `prevLast` is always exact.
  const prevLast = deterministicShuffle(items, cycleSeed(salt, cycle - 1))[items.length - 1];
  if (shuffled[0] === prevLast) {
    const tmp = shuffled[0]!;
    shuffled[0] = shuffled[1]!;
    shuffled[1] = tmp;
  }

  return shuffled[offset]!;
}
