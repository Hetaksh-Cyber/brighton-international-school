/**
 * Small fixed-window rate limiter kept in memory. Good enough for one Node process.
 * Behind several instances, put the limit in the reverse proxy or a shared store instead.
 */
export interface RateLimiter {
  /** Returns true when the call is allowed. */
  take(key: string, now?: number): boolean;
}

export function createRateLimiter(limit: number, windowMs: number, maxKeys = 10_000): RateLimiter {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return {
    take(key, now = Date.now()) {
      const entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        if (hits.size >= maxKeys) {
          for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
          if (hits.size >= maxKeys) hits.delete(hits.keys().next().value as string);
        }
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      entry.count += 1;
      return entry.count <= limit;
    },
  };
}

/** Client address for rate limiting. Trusts X-Forwarded-For only when TRUST_PROXY=1. */
export function clientKey(request: Request, fallback: string | undefined): string {
  if (process.env['TRUST_PROXY'] === '1') {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0]!.trim();
  }
  return fallback ?? 'unknown';
}
