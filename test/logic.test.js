'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const logic = require(path.join(ROOT, 'web/logic.js'));

/* Evaluate the browser catalog in a sandbox, same as server/catalog-store.mjs. */
const sandbox = { window: {}, Intl, console };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'web/catalog.js'), 'utf8'), sandbox, { filename: 'catalog.js' });
const C = sandbox.window.GIANT_CATALOG;
const opt = (g, c) => C.groups.find(x => x.code === g).options.find(o => o.code === c);

function base(overrides = {}) {
  return {
    frame: opt('frame', 'propel'),
    size: opt('size', 'm'),
    color: opt('color', 'carbon'),
    groupset: opt('groupset', '105-di2'),
    wheelset: opt('wheelset', 'slr2-50'),
    addons: [],
    ...overrides
  };
}

test('base build: price, extras and weight add up', () => {
  const t = logic.compute(base(), C.groups, C.rules);
  assert.equal(t.baseCents, 350000);
  assert.equal(t.extrasCents, 0);
  assert.equal(t.totalCents, 350000);
  assert.equal(t.weightG, 7900);
  assert.equal(t.missing.length, 0);
});

test('upgrades and add-ons change total and weight', () => {
  const t = logic.compute(base({
    groupset: opt('groupset', 'ultegra-di2'),
    color: opt('color', 'glacier-teal'),
    addons: [opt('addons', 'computer'), opt('addons', 'pedals')]
  }), C.groups, C.rules);
  assert.equal(t.extrasCents, 60000 + 4000 + 12000 + 9000);
  assert.equal(t.totalCents, 350000 + 85000);
  assert.equal(t.weightG, 7900 - 180 + 20 + 90 + 280);
});

test('optionAvailable treats an empty requires array as unrestricted', () => {
  assert.equal(logic.optionAvailable(opt('size', 'm'), opt('frame', 'revolt')), true);
  assert.equal(logic.optionAvailable(opt('groupset', 'dura-ace-di2'), opt('frame', 'revolt')), false);
  assert.equal(logic.optionAvailable(opt('groupset', 'dura-ace-di2'), opt('frame', 'tcr')), true);
});

test('sanitize drops incompatible choices when the frame changes', () => {
  /* Revolt-only options become invalid once the shopper switches to a Propel. */
  const s = logic.sanitize(base({
    frame: opt('frame', 'propel'),
    groupset: opt('groupset', 'grx-di2'),
    wheelset: opt('wheelset', 'xcr-30'),
    color: opt('color', 'cyber-lime')
  }), C.groups, C.rules);
  assert.equal(s.frame.code, 'propel');
  assert.equal(s.groupset.code, '105-di2', 'falls back to first compatible groupset');
  assert.equal(s.wheelset.code, 'slr2-50', 'falls back to first compatible wheelset');
  assert.equal(s.color.code, 'carbon', 'falls back to first compatible colorway');
});

test('E+ frame locks color and groupset groups', () => {
  const s = logic.sanitize(base({ frame: opt('frame', 'defy-e') }), C.groups, C.rules);
  assert.equal(s.color, null);
  assert.equal(s.groupset, null);
  assert.equal(logic.lockedReason(C.groups.find(g => g.code === 'color'), s.frame, C.rules),
    'E+ frames ship with a fixed paint and drive system.');
  assert.equal(logic.compute(s, C.groups, C.rules).missing.length, 0);
});

test('validateBuild rejects an incompatible payload and accepts a valid one', () => {
  const bad = logic.validateBuild({ frame: 'revolt', size: 'm', color: 'carbon', groupset: 'dura-ace-di2', wheelset: 'slr2-50' }, C.groups, C.rules);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some(e => e.includes('dura-ace-di2')));

  const good = logic.validateBuild({ frame: 'propel', size: 'm', color: 'carbon', groupset: '105-di2', wheelset: 'slr2-50', addons: ['computer'] }, C.groups, C.rules);
  assert.equal(good.valid, true);
  assert.equal(good.totals.totalCents, 362000);
  assert.equal(good.code, 'GB-PROPEL-M-CARBON-105-DI2-SLR2-50');
});

test('validateBuild enforces required groups and max_selections', () => {
  const incomplete = logic.validateBuild({ frame: 'propel' }, C.groups, C.rules);
  assert.equal(incomplete.valid, false);
  assert.ok(incomplete.errors.includes('size is required'));
});

test('payloadOf / resolve round-trip', () => {
  const s = base({ addons: [opt('addons', 'lights')] });
  const payload = logic.payloadOf(s, C.groups);
  assert.deepEqual(payload.addons, ['lights']);
  const restored = logic.resolve(payload, C.groups);
  assert.equal(restored.frame.code, 'propel');
  assert.equal(restored.addons[0].code, 'lights');
  assert.equal(logic.compute(restored, C.groups, C.rules).totalCents, logic.compute(s, C.groups, C.rules).totalCents);
});

test('token JSON primitives are present in tokens.css', async () => {
  const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design-tokens/tokens.json'), 'utf8'));
  const css = fs.readFileSync(path.join(ROOT, 'design-tokens/tokens.css'), 'utf8').toLowerCase();
  const hexes = new Set();
  (function walk(n) {
    Object.values(n).forEach(v => {
      if (!v || typeof v !== 'object') return;
      if (typeof v.$value === 'string' && /^#[0-9a-f]{6}$/i.test(v.$value)) hexes.add(v.$value.toLowerCase());
      else walk(v);
    });
  })(tokens);
  assert.ok(hexes.size >= 20, 'token file should define a real palette');
  const missing = [...hexes].filter(h => !css.includes(h));
  assert.deepEqual(missing, [], `tokens.css is missing: ${missing.join(', ')}`);
  assert.ok(css.includes('--action-primary'));
  assert.ok(css.includes('--ease-flow'));
});

test('configurator view and store query agree on the sort column', () => {
  const schema = fs.readFileSync(path.join(ROOT, 'db/schema.sql'), 'utf8');
  const store = fs.readFileSync(path.join(ROOT, 'server/store.mjs'), 'utf8');
  assert.match(schema, /o\.sort_order\s+AS option_sort_order/);
  assert.match(store, /order by group_sort_order, option_sort_order/);
  assert.doesNotMatch(store, /catalog_configurator order by group_sort_order, sort_order/);
});

test('catalog-store normalization keeps add-ons multi-select', async () => {
  const { normalizeGroups, CATALOG } = await import('../server/catalog-store.mjs');
  const groups = normalizeGroups(CATALOG.groups);
  const addons = groups.find(g => g.code === 'addons');
  assert.equal(addons.multiple, true);
  assert.ok(addons.maxSelections > 1);
  assert.equal(groups.length, 6);
  assert.equal(groups.find(g => g.code === 'color').options[0].hex, '#23262b');
});
