/* Data access layer: PostgreSQL when available, in-memory JSON fallback otherwise.
 * Both backends return the SAME normalized shape so the frontend cannot tell
 * which one it is talking to.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { CATALOG, normalizeGroups, normalizeProducts } from './catalog-store.mjs';
import { getPool, sourceName } from './db.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const logic = require('../web/logic.js');

const memory = {
  builds: new Map(),
  carts: new Map()
};

const FALLBACK = {
  groups: normalizeGroups(CATALOG.groups),
  products: normalizeProducts(CATALOG.bikes),
  rules: CATALOG.rules,
  currency: CATALOG.currency,
  locale: CATALOG.locale
};

export async function getProducts() {
  const pool = await getPool();
  if (pool) {
    const { rows } = await pool.query(
      'select sku, slug, name, category, base_price_cents, image_url, colorway, is_customizable from product where is_active order by name'
    );
    return { products: normalizeProducts(rows), source: 'postgresql' };
  }
  return { products: FALLBACK.products, source: 'json-fallback' };
}

export async function getConfigurator() {
  const pool = await getPool();
  let groups = FALLBACK.groups;
  if (pool) {
    const { rows } = await pool.query('select * from catalog_configurator order by group_sort_order, option_sort_order');
    const byCode = new Map();
    rows.forEach(r => {
      if (!byCode.has(r.group_code)) byCode.set(r.group_code, {
        code: r.group_code, label: r.group_label, label_zh: r.group_label_zh,
        is_required: r.is_required, max_selections: r.max_selections, options: []
      });
      byCode.get(r.group_code).options.push({
        code: r.option_code, label: r.option_label, label_zh: r.option_label_zh,
        price_delta_cents: Number(r.price_delta_cents), weight_delta_g: Number(r.weight_delta_g),
        swatch_hex: r.swatch_hex, image_url: r.image_url,
        requires_frames: r.requires_frames || [], attributes: {}
      });
    });
    groups = normalizeGroups([...byCode.values()]);
    // normalizeGroups reads `requires_frames` via `o.requires` fallback only;
    // map the view column explicitly here.
    groups.forEach(g => g.options.forEach(o => { o.requires = o.requires || []; }));
    const byGroup = new Map(rows.reduce((acc, r) => {
      if (!acc.has(r.group_code)) acc.set(r.group_code, new Map());
      acc.get(r.group_code).set(r.option_code, r.requires_frames || []);
      return acc;
    }, new Map()));
    groups.forEach(g => g.options.forEach(o => { o.requires = byGroup.get(g.code)?.get(o.code) || []; }));
  }
  return { groups, rules: FALLBACK.rules, currency: FALLBACK.currency, locale: FALLBACK.locale, source: await sourceName() };
}

export async function getTokens() {
  const pool = await getPool();
  if (pool) {
    const { rows } = await pool.query(
      'select path, type, value, description from design_token where token_set = $1 order by path',
      ['giant-storefront']
    );
    return { tokens: rows, source: 'postgresql' };
  }
  const raw = JSON.parse(await readFile(fileURLToPath(new URL('../design-tokens/tokens.json', import.meta.url)), 'utf8'));
  const tokens = [];
  const walk = (node, path = []) => {
    Object.entries(node).forEach(([k, v]) => {
      if (k.startsWith('$') || k === 'meta') return;
      if (v && typeof v === 'object' && '$value' in v) {
        tokens.push({ path: [...path, k].join('.'), type: v.$type, value: String(v.$value), description: v.$description || '' });
      } else if (v && typeof v === 'object') walk(v, [...path, k]);
    });
  };
  walk(raw);
  return { tokens, source: 'tokens.json' };
}

export async function getBuilds() {
  const pool = await getPool();
  if (pool) {
    const { rows } = await pool.query('select * from custom_build_summary order by created_at desc limit 100');
    return { builds: rows, source: 'postgresql' };
  }
  return { builds: [...memory.builds.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), source: 'in-memory' };
}

export async function saveBuild(record) {
  const pool = await getPool();
  if (!pool) {
    memory.builds.set(record.code, { ...record, source: 'in-memory' });
    return { ...record, source: 'in-memory' };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: [build] } = await client.query(`
      insert into custom_build (build_code, name, status, base_price_cents, options_price_cents, currency, weight_g, notes)
      values ($1,$2,'saved',$3,$4,$5,$6,$7)
      on conflict (build_code) do update set
        name = excluded.name, status = 'saved', base_price_cents = excluded.base_price_cents,
        options_price_cents = excluded.options_price_cents, weight_g = excluded.weight_g, updated_at = now()
      returning id, build_code, total_price_cents`,
      [record.code, record.name, record.total.baseCents, record.total.extrasCents, record.currency, record.total.weightG, record.notes || '']
    );
    await client.query('delete from custom_build_item where build_id = $1', [build.id]);
    const { rows: options } = await client.query(`
      select o.id, g.code as group_code, o.code as option_code, o.price_delta_cents, o.weight_delta_g
      from customization_option o join customization_group g on g.id = o.group_id`);
    const index = new Map(options.map(o => [`${o.group_code}:${o.option_code}`, o]));
    for (const [groupCode, codes] of Object.entries(record.payload)) {
      for (const code of (Array.isArray(codes) ? codes : [codes])) {
        if (!code || groupCode === 'frame') continue;
        const o = index.get(`${groupCode}:${code}`);
        if (o) await client.query(
          'insert into custom_build_item (build_id, option_id, price_delta_cents, weight_delta_g) values ($1,$2,$3,$4) on conflict do nothing',
          [build.id, o.id, o.price_delta_cents, o.weight_delta_g]
        );
      }
    }
    await client.query('COMMIT');
    return { ...record, id: build.id, totalCents: Number(build.total_price_cents), source: 'postgresql' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/* Cart stays in the browser for the prototype; the server endpoint is a thin
 * validation/summary surface so PG can own totals in the production build. */
const MAX_CART_QUANTITY = 999;

function normalizeQuantity(value) {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_CART_QUANTITY ? n : null;
}

function normalizePriceCents(value, fallback) {
  const raw = value ?? fallback ?? 0;
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

export async function summarizeCart(items, products) {
  const catalog = new Map(products.map(p => [p.id, p]));
  const lines = items.map(i => {
    const product = catalog.get(i.productId);
    const quantity = normalizeQuantity(i.quantity ?? 1);
    const priceCents = normalizePriceCents(i.unitPriceCents, product?.priceCents);
    const known = Boolean(product || i.customBuildCode);
    const errors = [];
    if (!known) errors.push('unknown product');
    if (quantity === null) errors.push(`quantity must be an integer between 1 and ${MAX_CART_QUANTITY}`);
    if (priceCents === null) errors.push('unitPriceCents must be a non-negative integer');
    return {
      ...i,
      quantity: quantity ?? 0,
      name: i.name || product?.name || 'Custom build',
      unitPriceCents: priceCents ?? 0,
      valid: errors.length === 0,
      ...(errors.length ? { errors } : {})
    };
  });
  const totalCents = lines.reduce((n, l) => n + (l.valid ? l.unitPriceCents * l.quantity : 0), 0);
  return { items: lines, totalCents, currency: FALLBACK.currency, source: await sourceName() };
}
