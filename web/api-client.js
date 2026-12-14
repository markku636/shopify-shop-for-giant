/* Browser API client with a full offline fallback.
 * When the page is opened as a local file (or the API is down), every call
 * resolves to the local catalog / localStorage data so nothing breaks.
 */
const GiantApi = (() => {
  const timeoutMs = 4000;

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(path, {
        ...options,
        signal: controller.signal,
        headers: options.body ? { 'content-type': 'application/json' } : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function safe(path, fallback, options) {
    try {
      const data = await request(path, options);
      return { ...data, online: true };
    } catch {
      return { ...fallback, online: false };
    }
  }

  const post = (path, body) => ({ method: 'POST', body: JSON.stringify(body || {}) });

  return {
    health: () => safe('/api/health', { ok: false, source: 'offline' }),
    products: () => safe('/api/products', { products: GIANT_CATALOG.bikes, source: 'local' }),
    configurator: () => safe('/api/configurator', { groups: GIANT_CATALOG.groups, rules: GIANT_CATALOG.rules, source: 'local' }),
    tokens: () => safe('/api/tokens', { tokens: [], source: 'local' }),
    builds: () => safe('/api/builds', { builds: JSON.parse(localStorage.getItem('giant.builds') || '[]'), source: 'local' }),
    saveBuild: record => request('/api/builds', post('/api/builds', record)).catch(() => null),
    cartSummary: items => safe('/api/cart/summary', null, post('/api/cart/summary', { items })),
    flashAvailable: () => safe('/api/health', { ok: false }).then(d => Boolean(d.ok))
  };
})();

window.GiantApi = GiantApi;
