/**
 * Keeps request results for a while so switching views does not fetch them again.
 * Concurrent callers share one request. A failed refresh falls back to the last
 * good value, and a failed first load is retried on the next call.
 */
export function createRequestCache(ttlMs: number) {
  const entries = new Map<string, { at: number; promise?: Promise<unknown>; ready?: boolean; value?: unknown }>();

  return function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    let entry = entries.get(key);
    if (entry?.promise && Date.now() - entry.at < ttlMs) return entry.promise as Promise<T>;
    if (!entry) entries.set(key, (entry = { at: 0 }));
    const current = entry;
    current.at = Date.now();
    current.promise = load().then(
      (value) => {
        current.ready = true;
        current.value = value;
        return value;
      },
      (error) => {
        current.promise = undefined;
        if (current.ready) return current.value;
        throw error;
      },
    );
    return current.promise as Promise<T>;
  };
}
