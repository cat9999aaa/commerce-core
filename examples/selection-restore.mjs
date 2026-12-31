// Synthetic, self-contained example: selection normalization and variant ownership restore.
// Run with: node examples/selection-restore.mjs
import assert from 'node:assert/strict';
import {
  normalizeSelectionCandidate,
  restoreSelection,
} from '../src/index.js';

// Synthetic catalog data owned and fetched by the caller.
const syntheticProduct = {
  productId: 'DEMO-PRODUCT-1',
  variants: [
    { variantId: 'DEMO-SKU-1', label: 'option-1', stockLimit: 10 },
    { variantId: 'DEMO-SKU-2', label: 'option-2', stockLimit: 2 },
    { variantId: 'DEMO-SKU-3', label: 'option-3', stockLimit: 0 },
  ],
};

// Caller-owned stock/quantity policies (limits are synthetic and passed from outside the library).
const policies = {
  isVariantAvailable: (v) => v.stockLimit > 0,
  isQuantityAllowed: (qty, v) => qty <= v.stockLimit,
};

// Case A: non-first variant DEMO-SKU-2 is preserved (never swapped to DEMO-SKU-1).
const restoredNonFirst = restoreSelection({
  candidate: { productId: 'DEMO-PRODUCT-1', variantId: 'DEMO-SKU-2', quantity: '2' },
  product: syntheticProduct,
  ...policies,
});
assert.equal(restoredNonFirst.status, 'restored');
assert.equal(restoredNonFirst.variantId, 'DEMO-SKU-2');
assert.equal(restoredNonFirst.variant, syntheticProduct.variants[1]);
assert.equal(restoredNonFirst.quantity, 2);

// Case B: stale/unknown variant fails explicitly; UI must require re-selection, variant stays null.
const staleVariant = restoreSelection({
  candidate: { productId: 'DEMO-PRODUCT-1', variantId: 'DEMO-SKU-REMOVED', quantity: '1' },
  product: syntheticProduct,
  ...policies,
});
assert.equal(staleVariant.status, 'reselect-required');
assert.equal(staleVariant.requiresReselection, true);
assert.equal(staleVariant.variant, null);
assert.equal(staleVariant.variantId, null);
assert.equal(staleVariant.reason, 'variant-not-in-product');

// Case C: quantity above caller's policy limit is not clamped; explicit re-selection is requested.
const overLimit = restoreSelection({
  candidate: { productId: 'DEMO-PRODUCT-1', variantId: 'DEMO-SKU-2', quantity: '5' },
  product: syntheticProduct,
  ...policies,
});
assert.equal(overLimit.status, 'reselect-required');
assert.equal(overLimit.reason, 'quantity-not-allowed');
assert.equal(overLimit.quantity, null);

// Case D: variant belonging to another product fails ownership check against product.variants.
const otherProductOnly = normalizeSelectionCandidate({
  productId: 'DEMO-PRODUCT-1',
  variantId: 'OTHER-PRODUCT-SKU',
  quantity: 1,
});
const mismatchVariant = restoreSelection({
  candidate: otherProductOnly,
  product: syntheticProduct,
  ...policies,
});
assert.equal(mismatchVariant.status, 'reselect-required');
assert.equal(mismatchVariant.reason, 'variant-not-in-product');

console.log(JSON.stringify({ restoredNonFirst, staleVariant, overLimit, mismatchVariant }, null, 2));
