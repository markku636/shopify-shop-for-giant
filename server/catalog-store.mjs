/* Loads the browser catalog data into Node without duplicating it.
 * web/catalog.js is a plain script, so evaluate it in a sandbox with a fake
 * window. This keeps the JSON fallback and the browser prototype in sync.
 */
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const catalogPath = fileURLToPath(new URL('../web/catalog.js', import.meta.url));
const src = await readFile(catalogPath, 'utf8');
const sandbox = { window: {}, Intl, console };
vm.runInNewContext(src, sandbox, { filename: 'web/catalog.js' });

export const CATALOG = sandbox.window.GIANT_CATALOG;
export const IMG = /const IMG = '([^']+)'/.exec(src)?.[1] || '';

export function normalizeGroups(groups) {
  return groups.map(g => ({
    code: g.code,
    label: g.label,
    zh: g.zh || g.label_zh,
    required: g.required !== undefined ? g.required : g.is_required,
    multiple: g.multiple !== undefined ? g.multiple : ((g.max_selections || 1) > 1),
    maxSelections: g.max_selections || g.maxSelections || (g.multiple ? 99 : 1),
    options: g.options.map(o => ({
      code: o.code,
      label: o.label,
      zh: o.zh || o.label_zh,
      priceCents: o.priceCents !== undefined ? o.priceCents : o.price_delta_cents,
      weightG: o.weightG !== undefined ? o.weightG : o.weight_delta_g,
      swatch: o.swatch || (o.swatch_hex ? `var(--swatch-${o.code})` : undefined),
      hex: o.hex || (o.swatch_hex ? o.swatch_hex.trim() : undefined),
      image: o.image || o.image_url,
      requires: o.requires || o.requires_frames || [],
      tags: o.tags || (o.attributes && o.attributes.tags) || []
    }))
  }));
}

export function normalizeProducts(products) {
  return products.map(p => ({
    id: p.id || p.slug,
    sku: p.sku,
    name: p.name,
    category: p.category,
    priceCents: p.priceCents !== undefined ? p.priceCents : p.base_price_cents,
    image: p.image || p.image_url,
    color: p.color || p.colorway,
    badge: p.badge || (p.sku ? p.sku.split('-')[1] : ''),
    customizable: p.customizable !== undefined ? p.customizable : p.is_customizable
  }));
}
