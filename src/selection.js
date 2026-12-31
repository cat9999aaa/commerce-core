/**
 * @param {unknown} value
 * @returns {string | null}
 */
function normalizeIdentifier(value) {
  if (typeof value === 'string') {
    if (value.length === 0 || value.trim() !== value) return null;
    return value;
  }
  if (typeof value === 'number') {
    if (Number.isSafeInteger(value) && value >= 0) return String(value);
  }
  return null;
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
function normalizeQuantityValue(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 1 ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^[0-9]+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
  }
  return null;
}

/**
 * @param {unknown} raw
 * @returns {import('./selection.js').NormalizedSelectionCandidate}
 */
export function normalizeSelectionCandidate(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return Object.freeze({ productId: null, variantId: null, quantity: null });
  }
  try {
    const record = /** @type {Record<string, unknown>} */ (raw);
    const productId = normalizeIdentifier(record.productId);
    const variantId = normalizeIdentifier(record.variantId);
    const quantity = normalizeQuantityValue(record.quantity);
    return Object.freeze({ productId, variantId, quantity });
  } catch {
    return Object.freeze({ productId: null, variantId: null, quantity: null });
  }
}

/**
 * @param {unknown} raw
 * @returns {import('./selection.js').NormalizedSelectionCandidate[]}
 */
export function normalizeSelectionCandidateList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => normalizeSelectionCandidate(item));
}

/**
 * @param {import('./selection.js').NormalizedSelectionCandidate} candidate
 * @param {import('./selection.js').SelectionReselectReason} reason
 * @returns {import('./selection.js').SelectionReselectRequired}
 */
function reselectRequired(candidate, reason) {
  return Object.freeze({
    status: 'reselect-required',
    requiresReselection: true,
    productId: null,
    variantId: null,
    variant: null,
    quantity: null,
    candidate,
    reason,
  });
}

/**
 * @template {import('./selection.js').VariantLike} TVariant
 * @param {import('./selection.js').RestoreSelectionOptions<TVariant>} options
 * @returns {import('./selection.js').SelectionRestoreResult<TVariant>}
 */
export function restoreSelection(options) {
  const opts = options !== null && typeof options === 'object' ? options : { candidate: null, product: null };
  const norm = normalizeSelectionCandidate(opts.candidate);

  if (norm.productId === null) {
    return reselectRequired(norm, 'invalid-candidate');
  }

  const product = opts.product;
  if (product === null || product === undefined || typeof product !== 'object' || Array.isArray(product) || !Array.isArray(product.variants)) {
    return reselectRequired(norm, 'product-unavailable');
  }

  if (product.productId !== norm.productId) {
    return reselectRequired(norm, 'product-mismatch');
  }

  if (norm.variantId === null) {
    return reselectRequired(norm, 'variant-missing');
  }

  /** @type {TVariant | null} */
  let matchedVariant = null;
  for (let i = 0; i < product.variants.length; i += 1) {
    const item = product.variants[i];
    if (item !== null && typeof item === 'object' && item.variantId === norm.variantId) {
      matchedVariant = item;
      break;
    }
  }

  if (matchedVariant === null) {
    return reselectRequired(norm, 'variant-not-in-product');
  }

  if (opts.isVariantAvailable !== undefined) {
    let available = false;
    try {
      available = Boolean(opts.isVariantAvailable(matchedVariant));
    } catch {
      available = false;
    }
    if (!available) {
      return reselectRequired(norm, 'variant-unavailable');
    }
  }

  if (norm.quantity === null) {
    return reselectRequired(norm, 'invalid-quantity');
  }

  if (opts.isQuantityAllowed !== undefined) {
    let quantityOk = false;
    try {
      quantityOk = Boolean(opts.isQuantityAllowed(norm.quantity, matchedVariant));
    } catch {
      quantityOk = false;
    }
    if (!quantityOk) {
      return reselectRequired(norm, 'quantity-not-allowed');
    }
  }

  return {
    status: 'restored',
    requiresReselection: false,
    productId: norm.productId,
    variantId: norm.variantId,
    variant: matchedVariant,
    quantity: norm.quantity,
    reason: null,
  };
}
