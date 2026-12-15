'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

let summarizeCart;
test.before(async () => {
  ({ summarizeCart } = await import('../server/store.mjs'));
});

const products = [
  { id: 'propel-advanced-1', name: 'Propel Advanced 1', priceCents: 350000 }
];

test('cart summary totals a valid line item', async () => {
  const result = await summarizeCart([{ productId: 'propel-advanced-1', quantity: 2 }], products);
  assert.equal(result.items[0].valid, true);
  assert.equal(result.items[0].unitPriceCents, 350000);
  assert.equal(result.totalCents, 700000);
});

test('cart summary coerces a numeric quantity string', async () => {
  const result = await summarizeCart([{ productId: 'propel-advanced-1', quantity: '2' }], products);
  assert.equal(result.items[0].valid, true);
  assert.equal(result.totalCents, 700000);
});

test('cart summary rejects negative, fractional, zero and non-numeric quantities', async () => {
  for (const quantity of [-2, 1.5, 0, 'abc']) {
    const result = await summarizeCart([{ productId: 'propel-advanced-1', quantity }], products);
    assert.equal(result.items[0].valid, false, `quantity ${quantity} should be invalid`);
    assert.equal(result.items[0].quantity, 0);
    assert.match(result.items[0].errors.join(' '), /quantity must be an integer/);
    assert.equal(result.totalCents, 0);
  }
});

test('cart summary rejects an oversized quantity', async () => {
  const result = await summarizeCart([{ productId: 'propel-advanced-1', quantity: 1000 }], products);
  assert.equal(result.items[0].valid, false);
  assert.equal(result.totalCents, 0);
});

test('cart summary rejects an invalid price instead of emitting a null total', async () => {
  const result = await summarizeCart([{ productId: 'propel-advanced-1', quantity: 2, unitPriceCents: 'abc' }], products);
  assert.equal(result.items[0].valid, false);
  assert.equal(result.items[0].unitPriceCents, 0);
  assert.match(result.items[0].errors.join(' '), /unitPriceCents/);
  assert.equal(result.totalCents, 0);
});

test('cart summary ignores invalid lines but keeps valid ones', async () => {
  const result = await summarizeCart([
    { productId: 'propel-advanced-1', quantity: 1 },
    { productId: 'propel-advanced-1', quantity: -3 }
  ], products);
  assert.equal(result.totalCents, 350000);
  assert.equal(result.items[1].valid, false);
});

test('cart summary accepts a custom build code without a catalog product', async () => {
  const result = await summarizeCart([
    { customBuildCode: 'GB-TCR-M-BLUE-ULTEGRA-DI2', name: 'TCR', quantity: 1, unitPriceCents: 596000 }
  ], products);
  assert.equal(result.items[0].valid, true);
  assert.equal(result.totalCents, 596000);
});