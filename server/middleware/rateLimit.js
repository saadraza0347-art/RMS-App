/**
 * A tiny in-memory rate limiter (no extra dependency). Limits how many
 * requests one IP can make to a route within a time window — enough to
 * stop password guessing on /login or someone spamming the contact form.
 *
 * In-memory is fine for a single server process. If you ever run several
 * instances behind a load balancer, swap this for a shared store (Redis).
 */
export function rateLimit({ windowMs = 15 * 60 * 1000, max = 20, message } = {}) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Forget stale entries now and then so the map can't grow forever.
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of hits) if (entry.resetAt <= now) hits.delete(ip);
  }, windowMs).unref();

  return function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: message || `Too many attempts. Please wait ${Math.ceil(retryAfter / 60)} minute(s) and try again.`,
      });
    }
    next();
  };
}
