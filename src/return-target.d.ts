/**
 * Raw slices of a validated site-relative URL reference.
 * Invariant on success: `pathname + search + hash === input`.
 * `search` is `''` or starts with `?`; `hash` is `''` or starts with `#`.
 * All three preserve original encoding, parameter order, and duplicate keys verbatim.
 */
export interface RelativeReturnTarget {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

export interface RecoverReturnTargetOptions {
  /** Untrusted candidate (e.g. Next.js searchParams value or returnTo field). Non-strings and arrays are rejected. */
  readonly value: unknown;
  /** Caller-chosen fallback path; itself safety-validated, and replaced by `'/'` if unsafe. */
  readonly fallback: string;
  /**
   * Caller-owned policy for roles, authorization-aware routes, allowlists, or closed entry points.
   * Receives the safely parsed candidate. Non-boolean/truthy-falsy or thrown errors fail closed to fallback.
   */
  readonly isAllowed?: (target: RelativeReturnTarget) => boolean;
  /**
   * Optional caller-owned business query retention policy.
   * Omit to keep `search` byte-for-byte verbatim (no decoding or reordering).
   * When provided, receives decoded `(name, value)` per pair, while retained pairs are emitted
   * in their original raw form, order, and multiplicity. Malformed pairs or thrown errors drop that pair.
   */
  readonly keepParam?: (name: string, value: string) => boolean;
  /** Keep URL fragment when true (default: true). */
  readonly includeHash?: boolean;
}

/**
 * Pure safety-only validation of a single-slash-prefixed site-relative path.
 * Never decodes or normalizes the returned slices; never strips traversal evidence.
 */
export declare function parseRelativeReturnTarget(value: unknown): RelativeReturnTarget | null;

/** Type guard returning true iff `parseRelativeReturnTarget(value)` is non-null. */
export declare function isRelativeReturnTarget(value: unknown): value is string;

/**
 * Reads a single query parameter from a raw query string (with or without leading `?`).
 * Returns the decoded value only when the key occurs exactly once; returns `null` when absent,
 * repeated (HTTP parameter pollution), empty-named, or malformed percent-encoding.
 */
export declare function getUniqueQueryParam(search: unknown, name: unknown): string | null;

/**
 * Resolves a safe site-relative return path using caller-supplied policy and safe fallback.
 * Pure: performs no navigation, storage, or network side effects.
 */
export declare function recoverReturnTarget(options: RecoverReturnTargetOptions): string;
