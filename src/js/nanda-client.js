export class NandaClient {
  constructor(baseUrl = "https://api.nandaindex.org") {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.cache = new Map();
    this.cacheTTL = 5 * 60 * 1000;
    this.requestTimes = [];
    this.rateLimit = 60;
  }

  checkRateLimit() {
    const now = Date.now();
    this.requestTimes = this.requestTimes.filter(t => now - t < 60000);
    if (this.requestTimes.length >= this.rateLimit) {
      return false;
    }
    this.requestTimes.push(now);
    return true;
  }

  getCached(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.time > this.cacheTTL) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  setCache(key, data) {
    this.cache.set(key, { data, time: Date.now() });
  }

  async request(path, params = {}) {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, v);
    }
    const cacheKey = url.toString();
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    if (!this.checkRateLimit()) {
      return { ok: false, error: "rate_limited", detail: "Client-side rate limit reached. Try again in a minute." };
    }

    try {
      const res = await fetch(url.toString(), { mode: "cors" });
      if (!res.ok) {
        let body;
        try { body = await res.json(); } catch { body = null; }
        const result = {
          ok: false,
          error: body?.error || `http_${res.status}`,
          detail: body?.detail || `Server returned ${res.status}.`,
          status: res.status,
        };
        return result;
      }
      const data = await res.json();
      const result = { ok: true, data };
      this.setCache(cacheKey, result);
      return result;
    } catch (err) {
      return {
        ok: false,
        error: "network_error",
        detail: "Cannot reach NANDA Index. The API may not support browser CORS requests, or the server is down.",
        originalError: err.message,
      };
    }
  }

  async listIndex(options = {}) {
    const { limit = 100, offset = 0 } = options;
    return this.request("/api/v1/index", { limit, offset });
  }

  async search(query) {
    if (!query || query.trim().length < 2) {
      return { ok: false, error: "query_too_short", detail: "Query must be at least 2 characters." };
    }
    return this.request("/api/v1/search", { q: query.trim() });
  }

  async resolve(locator) {
    if (!locator || !locator.trim()) {
      return { ok: false, error: "invalid_locator", detail: "Locator is required." };
    }
    return this.request("/api/v1/resolve", { locator: locator.trim() });
  }

  async agenticSearch(query, limit = 20) {
    if (!query || query.trim().length < 2) {
      return { ok: false, error: "query_too_short", detail: "Query must be at least 2 characters." };
    }
    return this.request("/api/v1/agentic-search", { q: query.trim(), limit });
  }
}
