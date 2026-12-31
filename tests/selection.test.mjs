import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSelectionCandidate,
  normalizeSelectionCandidateList,
  restoreSelection,
} from '../src/selection.js';

function makeProduct() {
  const v1 = Object.freeze({ variantId: 'SPEC-A', tag: 'first-synthetic' });
  const v2 = Object.freeze({ variantId: 'SPEC-B', tag: 'non-first-synthetic' });
  const v3 = Object.freeze({ variantId: 'SPEC-C', tag: 'third-synthetic' });
  const variants = Object.freeze([v1, v2, v3]);
  return Object.freeze({ product: Object.freeze({ productId: 'PROD-1', variants }), v1, v2, v3 });
}

test('normalizeSelectionCandidate: valid strings, integer numbers, numeric strings', () => {
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: 'PROD-1', variantId: 'SPEC-B', quantity: '3' }),
    { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 3 },
  );
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: 1001, variantId: 2002, quantity: 2 }),
    { productId: '1001', variantId: '2002', quantity: 2 },
  );
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: 'PROD-1', variantId: 'SPEC-B', quantity: ' 4 ' }),
    { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 4 },
  );
});

test('normalizeSelectionCandidate: rejects arrays (no HPP first-pick), padding, bad quantities, non-objects', () => {
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: ['P1', 'P2'], variantId: ['V1'], quantity: ['2', '3'] }),
    { productId: null, variantId: null, quantity: null },
  );
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: ' P1', variantId: 'V1 ', quantity: 0 }),
    { productId: null, variantId: null, quantity: null },
  );
  assert.deepEqual(
    normalizeSelectionCandidate({ productId: '', variantId: '', quantity: '' }),
    { productId: null, variantId: null, quantity: null },
  );

  for (const q of [-1, 0, 1.5, '1.5', '1e2', '0x10', 'Infinity', NaN, Infinity, true, {}, '9007199254740993']) {
    assert.equal(normalizeSelectionCandidate({ quantity: q }).quantity, null, `quantity ${String(q)} should be null`);
  }

  for (const raw of [null, undefined, 'PROD-1', 42, true, []]) {
    assert.deepEqual(normalizeSelectionCandidate(raw), {
      productId: null,
      variantId: null,
      quantity: null,
    });
  }
});

test('normalizeSelectionCandidate: idempotent on already-normalized values', () => {
  const once = normalizeSelectionCandidate({ productId: 'P', variantId: 'V', quantity: '7' });
  assert.deepEqual(normalizeSelectionCandidate(once), once);
});

test('normalizeSelectionCandidateList: preserves order/length for arrays, [] for non-arrays', () => {
  const list = normalizeSelectionCandidateList([
    { productId: 'P1', variantId: 'V2', quantity: '2' },
    'bad',
    { productId: 'P2', variantId: 'V1', quantity: 1 },
  ]);
  assert.equal(list.length, 3);
  assert.deepEqual(list[0], { productId: 'P1', variantId: 'V2', quantity: 2 });
  assert.deepEqual(list[1], { productId: null, variantId: null, quantity: null });
  assert.deepEqual(normalizeSelectionCandidateList('not-a-list'), []);
  assert.deepEqual(normalizeSelectionCandidateList(null), []);
});

test('restoreSelection: restores non-first variant with exact object identity and quantity', () => {
  const { product, v2 } = makeProduct();
  const result = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: '2' },
    product,
  });
  assert.equal(result.status, 'restored');
  assert.equal(result.requiresReselection, false);
  assert.equal(result.variantId, 'SPEC-B');
  assert.equal(result.variant, v2);
  assert.notEqual(result.variant, product.variants[0]);
  assert.equal(result.quantity, 2);
  assert.equal(result.reason, null);
});

test('restoreSelection: variant from another product is rejected explicitly, never swapped to first variant', () => {
  const { product } = makeProduct();
  const result = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'OTHER-PRODUCT-VARIANT', quantity: '1' },
    product,
  });
  assert.equal(result.status, 'reselect-required');
  assert.equal(result.requiresReselection, true);
  assert.equal(result.variant, null);
  assert.equal(result.variantId, null);
  assert.equal(result.quantity, null);
  assert.equal(result.productId, null);
  assert.equal(result.reason, 'variant-not-in-product');
  assert.equal(result.candidate.variantId, 'OTHER-PRODUCT-VARIANT');
});

test('restoreSelection: missing or invalid variantId never defaults to variants[0]', () => {
  const { product } = makeProduct();
  for (const variantId of [undefined, null, '', '  ', ['SPEC-A', 'SPEC-B']]) {
    const result = restoreSelection({
      candidate: { productId: 'PROD-1', variantId, quantity: 1 },
      product,
    });
    assert.equal(result.status, 'reselect-required');
    assert.equal(result.requiresReselection, true);
    assert.equal(result.variant, null);
    assert.equal(result.variantId, null);
    assert.equal(result.reason, 'variant-missing');
  }

  const emptyProduct = { productId: 'PROD-1', variants: [] };
  const onEmpty = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-A', quantity: 1 },
    product: emptyProduct,
  });
  assert.equal(onEmpty.status, 'reselect-required');
  assert.equal(onEmpty.reason, 'variant-not-in-product');
});

test('restoreSelection: product unavailability, mismatch, and invalid candidate reasons', () => {
  const { product } = makeProduct();
  const base = { candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 1 } };

  assert.equal(restoreSelection({ ...base, product: null }).reason, 'product-unavailable');
  assert.equal(restoreSelection({ ...base, product: undefined }).reason, 'product-unavailable');
  assert.equal(restoreSelection({ ...base, product: { productId: 'PROD-1' } }).reason, 'product-unavailable');

  const mismatch = restoreSelection({
    ...base,
    product: { productId: 'PROD-2', variants: product.variants },
  });
  assert.equal(mismatch.status, 'reselect-required');
  assert.equal(mismatch.reason, 'product-mismatch');
  assert.equal(mismatch.variant, null);

  for (const candidate of [null, 'PROD-1', { variantId: 'SPEC-B' }]) {
    const r = restoreSelection({ candidate, product });
    assert.equal(r.status, 'reselect-required');
    assert.equal(r.reason, 'invalid-candidate');
  }
});

test('restoreSelection: caller availability and quantity policies fail closed without substitution or clamping', () => {
  const { product } = makeProduct();

  const unavailable = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 1 },
    product,
    isVariantAvailable: (v) => v.variantId !== 'SPEC-B',
  });
  assert.equal(unavailable.status, 'reselect-required');
  assert.equal(unavailable.reason, 'variant-unavailable');
  assert.equal(unavailable.variant, null);

  const qtyExceeded = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 10 },
    product,
    isQuantityAllowed: (q) => q <= 3,
  });
  assert.equal(qtyExceeded.status, 'reselect-required');
  assert.equal(qtyExceeded.reason, 'quantity-not-allowed');
  assert.equal(qtyExceeded.quantity, null); // never silently clamped to 3
  assert.equal(qtyExceeded.variant, null);

  const badQty = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: '0' },
    product,
  });
  assert.equal(badQty.status, 'reselect-required');
  assert.equal(badQty.reason, 'invalid-quantity');

  const throwingAvail = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 1 },
    product,
    isVariantAvailable: () => {
      throw new Error('policy error');
    },
  });
  assert.equal(throwingAvail.status, 'reselect-required');
  assert.equal(throwingAvail.reason, 'variant-unavailable');

  const throwingQty = restoreSelection({
    candidate: { productId: 'PROD-1', variantId: 'SPEC-B', quantity: 1 },
    product,
    isQuantityAllowed: () => {
      throw new Error('policy error');
    },
  });
  assert.equal(throwingQty.status, 'reselect-required');
  assert.equal(throwingQty.reason, 'quantity-not-allowed');
});

test('restoreSelection: pure, side-effect-free, never submits and never mutates inputs', () => {
  const { product } = makeProduct();
  let submitCalls = 0;
  const candidate = Object.freeze({
    productId: 'PROD-1',
    variantId: 'SPEC-C',
    quantity: '2',
    onSubmit: () => {
      submitCalls += 1;
    },
  });
  const before = JSON.stringify({ productId: product.productId, variants: product.variants });

  const r1 = restoreSelection({ candidate, product });
  const r2 = restoreSelection({ candidate: normalizeSelectionCandidate(candidate), product });

  assert.equal(r1.status, 'restored');
  assert.deepEqual(r1, r2);
  assert.equal(submitCalls, 0);
  assert.equal(JSON.stringify({ productId: product.productId, variants: product.variants }), before);
});
