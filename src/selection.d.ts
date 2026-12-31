/** Syntactically normalized candidate values; `null` means absent or invalid input. */
export interface NormalizedSelectionCandidate {
  readonly productId: string | null;
  readonly variantId: string | null;
  readonly quantity: number | null;
}

/** Minimal structural shape of a caller-owned variant (规格 / SKU option). */
export interface VariantLike {
  readonly variantId: string;
}

/** Caller-supplied authoritative product and its own variants (ownership scope). */
export interface ProductVariants<TVariant extends VariantLike = VariantLike> {
  readonly productId: string;
  readonly variants: readonly TVariant[];
}

export type SelectionReselectReason =
  | 'invalid-candidate'
  | 'product-unavailable'
  | 'product-mismatch'
  | 'variant-missing'
  | 'variant-not-in-product'
  | 'variant-unavailable'
  | 'invalid-quantity'
  | 'quantity-not-allowed';

export interface SelectionRestored<TVariant extends VariantLike = VariantLike> {
  readonly status: 'restored';
  readonly requiresReselection: false;
  readonly productId: string;
  readonly variantId: string;
  /** Exact reference from `product.variants` that matched the requested variantId. */
  readonly variant: TVariant;
  readonly quantity: number;
  readonly reason: null;
}

/**
 * Explicit re-selection outcome: active selection fields are always `null`.
 * Never substitutes the product's first variant, never auto-submits.
 * `candidate` retains attempted raw-normalized values for caller-side display only.
 */
export interface SelectionReselectRequired {
  readonly status: 'reselect-required';
  readonly requiresReselection: true;
  readonly productId: null;
  readonly variantId: null;
  readonly variant: null;
  readonly quantity: null;
  readonly candidate: NormalizedSelectionCandidate;
  readonly reason: SelectionReselectReason;
}

export type SelectionRestoreResult<TVariant extends VariantLike = VariantLike> =
  | SelectionRestored<TVariant>
  | SelectionReselectRequired;

export interface RestoreSelectionOptions<TVariant extends VariantLike = VariantLike> {
  /** Raw or already-normalized selection candidate (arrays/non-objects are rejected, never coerced). */
  readonly candidate: unknown;
  /** Caller-fetched product with its variants; `null`/`undefined` means unavailable. */
  readonly product: ProductVariants<TVariant> | null | undefined;
  /** Caller-owned availability policy (stock, active flag, etc.). Omitted = allow listed variant. */
  readonly isVariantAvailable?: (variant: TVariant) => boolean;
  /** Caller-owned quantity policy (min/max/limit/stock). Omitted = allow positive safe integers. */
  readonly isQuantityAllowed?: (quantity: number, variant: TVariant) => boolean;
}

/**
 * Pure normalization of an untrusted selection candidate.
 * - productId / variantId: non-padded non-empty strings, or non-negative safe integer numbers
 *   (converted via String). Arrays, booleans, objects, and padded strings become `null`.
 * - quantity: positive safe integer (numbers or base-10 integer strings without exponent/hex).
 */
export declare function normalizeSelectionCandidate(raw: unknown): NormalizedSelectionCandidate;

/** Maps `normalizeSelectionCandidate` over an array in order; returns `[]` for non-arrays. */
export declare function normalizeSelectionCandidateList(raw: unknown): NormalizedSelectionCandidate[];

/**
 * Validates variant ownership within `product.variants`, caller policies, and quantity,
 * restoring the exact matching variant and quantity or explicitly requiring re-selection.
 * Pure function: never mutates inputs, never swaps to `variants[0]`, never triggers submission.
 */
export declare function restoreSelection<TVariant extends VariantLike = VariantLike>(
  options: RestoreSelectionOptions<TVariant>,
): SelectionRestoreResult<TVariant>;
