/* Optional PostgreSQL connection. Falls back to the JSON catalog when
 * DATABASE_URL is unset or the `pg` driver is not installed.
 */
let poolPromise;

export function pgEnabled() {
  return Boolean(process.env.DATABASE_URL);
}

export async function getPool() {
  if (!pgEnabled()) return null;
  if (!poolPromise) {
    poolPromise = (async () => {
      try {
        const mod = await import('pg');
        const Pool = mod.Pool || mod.default?.Pool;
        if (!Pool) return null;
        const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
        await pool.query('select 1');
        console.log('[db] PostgreSQL connected');
        return pool;
      } catch (err) {
        console.warn(`[db] pg unavailable (${err.message}); using JSON fallback`);
        return null;
      }
    })();
  }
  return poolPromise;
}

export async function sourceName() {
  return (await getPool()) ? 'postgresql' : 'json-fallback';
}
