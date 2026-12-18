const SHARD_COUNT = 32;

/**
 * Descriptions are generated as 32 JSON shards keyed by videoId (see
 * `be/split_descriptions.py`). Vite turns each shard into its own lazy chunk,
 * so the initial bundle never carries several MB of descriptions.
 */
const shardLoaders = import.meta.glob<{ default: Record<string, string> }>(
  "/src/descriptions/*.json"
);

const cache = new Map<number, Promise<Record<string, string>>>();

/** Deterministic shard index, mirrored in `be/split_descriptions.py`. */
export function shardIndexFor(videoId: string): number {
  let sum = 0;
  for (const char of videoId) {
    sum += char.codePointAt(0) ?? 0;
  }
  return sum % SHARD_COUNT;
}

export function shardKeyFor(videoId: string): string {
  return `/src/descriptions/${shardIndexFor(videoId)}.json`;
}

async function loadShard(index: number): Promise<Record<string, string>> {
  const cached = cache.get(index);
  if (cached !== undefined) {
    return cached;
  }

  const loader = shardLoaders[`/src/descriptions/${index}.json`];
  if (loader === undefined) {
    return {};
  }

  const promise = loader()
    .then((module) => module.default)
    .catch(() => ({}));
  cache.set(index, promise);
  return promise;
}

/** Resolve a video description, returning an empty string when unavailable. */
export async function loadDescription(videoId: string): Promise<string> {
  const shard = await loadShard(shardIndexFor(videoId));
  return shard[videoId] ?? "";
}
