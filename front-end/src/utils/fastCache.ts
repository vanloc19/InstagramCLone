// Dual-tier (RAM + localStorage) Stale-While-Revalidate cache + in-flight request deduplication
// + per-visit random feed seeds for instant page/tab transitions across Home, Reels, Story, and Profile.

const STORAGE_PREFIX = "ig_swr_v1:";
const MAX_RAM_ENTRIES = 250;
const MAX_PERSIST_BYTES = 180_000;

type CacheRecord<T> = {
  data: T;
  updatedAt: number;
};

const ramCache = new Map<string, CacheRecord<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();
const sessionSeeds = new Map<string, number>();

function getUserScope(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    return (
      localStorage.getItem("id") ||
      localStorage.getItem("username") ||
      "guest"
    );
  } catch {
    return "guest";
  }
}

function buildScopedKey(key: string): string {
  return `${getUserScope()}::${key}`;
}

function pruneRamIfNeeded(): void {
  while (ramCache.size >= MAX_RAM_ENTRIES) {
    const oldest = ramCache.keys().next().value;
    if (oldest === undefined) break;
    ramCache.delete(oldest);
  }
}

export function readSWR<T>(
  key: string,
  maxAgeMs = 120_000
): { data: T; isFresh: boolean; updatedAt: number } | null {
  const scopedKey = buildScopedKey(key);
  const now = Date.now();

  const fromRam = ramCache.get(scopedKey) as CacheRecord<T> | undefined;
  if (fromRam) {
    return {
      data: fromRam.data,
      isFresh: now - fromRam.updatedAt <= maxAgeMs,
      updatedAt: fromRam.updatedAt,
    };
  }

  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${scopedKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheRecord<T>;
    if (!parsed || typeof parsed.updatedAt !== "number") return null;
    pruneRamIfNeeded();
    ramCache.set(scopedKey, parsed);
    return {
      data: parsed.data,
      isFresh: now - parsed.updatedAt <= maxAgeMs,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function writeSWR<T>(
  key: string,
  data: T,
  options: { persist?: boolean; maxBytes?: number } = {}
): void {
  const scopedKey = buildScopedKey(key);
  const record: CacheRecord<T> = {
    data,
    updatedAt: Date.now(),
  };

  pruneRamIfNeeded();
  ramCache.set(scopedKey, record);

  if (!options.persist || typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(record);
    const limit = options.maxBytes ?? MAX_PERSIST_BYTES;
    if (serialized.length > limit) return;
    localStorage.setItem(`${STORAGE_PREFIX}${scopedKey}`, serialized);
  } catch {
    // Quota full: clear oldest SWR storage entries and retry once quietly
    try {
      const swrKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) swrKeys.push(k);
      }
      swrKeys.slice(0, Math.max(4, Math.ceil(swrKeys.length / 2))).forEach((k) => {
        localStorage.removeItem(k);
      });
      const serialized = JSON.stringify(record);
      if (serialized.length <= (options.maxBytes ?? MAX_PERSIST_BYTES)) {
        localStorage.setItem(`${STORAGE_PREFIX}${scopedKey}`, serialized);
      }
    } catch {
      // Ignore persistent storage errors
    }
  }
}

export function invalidateSWR(prefix: string): void {
  const scopePrefix = `${getUserScope()}::${prefix}`;
  for (const k of Array.from(ramCache.keys())) {
    if (k.startsWith(scopePrefix)) {
      ramCache.delete(k);
    }
  }
  if (typeof window === "undefined") return;
  try {
    const storagePrefix = `${STORAGE_PREFIX}${scopePrefix}`;
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(storagePrefix)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage cleanup errors
  }
}

export function clearAllSWR(): void {
  ramCache.clear();
  inflightRequests.clear();
  sessionSeeds.clear();
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore cleanup errors
  }
}

export function dedupeRequest<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T> {
  const scopedKey = buildScopedKey(key);
  const existing = inflightRequests.get(scopedKey) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = fetcher().finally(() => {
    if (inflightRequests.get(scopedKey) === promise) {
      inflightRequests.delete(scopedKey);
    }
  });
  inflightRequests.set(scopedKey, promise);
  return promise;
}

// Per-visit random 32-bit seed: fresh randomized feed on reload/new visit,
// 100% consistent across page 1 -> 2 -> 3 pagination inside the same visit.
export function getSessionFeedSeed(channel: "home" | "reels"): number {
  const existing = sessionSeeds.get(channel);
  if (existing) return existing;
  const fresh =
    (((Date.now() & 0xffff) << 16) ^
      Math.floor(Math.random() * 0xffffffff)) >>>
      0 || 1;
  sessionSeeds.set(channel, fresh);
  return fresh;
}

export function resetSessionFeedSeed(channel: "home" | "reels"): number {
  sessionSeeds.delete(channel);
  return getSessionFeedSeed(channel);
}
