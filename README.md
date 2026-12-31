# commerce-core

Framework-independent, **zero-runtime-dependency** pure utilities for:

1. **Site-relative return targets** — syntax/origin safety validation and policy-driven redirect recovery (`return-target`).
2. **Product & variant selection** — candidate normalization, per-product variant ownership checks, and quantity/selection restoration (`selection`).
3. **Session view selection** — pure mapping from explicit downstream session state to UI presentation flags (`session-view`).

Current version: **`0.1.0`** · License: **MIT** · Package type: **ESM** (`"type": "module"`) with TypeScript `.d.ts` declarations.

All runtime modules use only standard JavaScript/Web globals (`URL`, `Object`, `Number`, `Array`). They read **no** cookies, local/session storage, environment variables, request headers, or query strings by themselves, and perform **no** I/O, navigation, or submission.

---

## Compatibility

- **Next.js + TypeScript** (App Router, Pages Router, Server/Client Components, and Edge middleware — no Node built-ins used).
- **Browsers** — native `<script type="module">` or any bundler, via standard `exports` / ESM.
- **Node.js** — `>= 18.17.0` via `import`. Node versions supporting synchronous `require(esm)` (e.g. Node 22.12+ / 24) can also `require('commerce-core')`.
- **TypeScript** — declarations resolved through the `types` condition and colocated `.d.ts` files, with `typesVersions` fallback for legacy `moduleResolution: "node"` subpath types (verified under `bundler`, `node16`, `nodenext`, and `node`).

## Installation (no npm registry publish)

This package intentionally sets `"private": true` and a blocking `prepublishOnly` script: it is **not** published to the public npm registry. Distribute only through a **pinned Git commit** or a **`npm pack` tarball**.

There are **no build artifacts (`dist/`) in Git and no install lifecycle build scripts**. `package.json` points directly at plain ESM `.js` source files in `src/` with colocated `.d.ts` files, so consumers never need `typescript` or network access during installation.

### From a pinned Git commit (recommended for git-based deploys)

```sh
npm install "git+https://github.com/cat9999aaa/commerce-core.git#<full-commit-sha>"
```

Produces `lockfileVersion: 3` in npm's `package-lock.json` and works with `--offline` once the git commit is available locally. No shared workspace is required.

### From an `npm pack` tarball

In this repository:

```sh
npm pack
# -> commerce-core-0.1.0.tgz (whitelist: package.json, README.md, LICENSE, src/*.js, src/*.d.ts)
```

In a consumer project:

```sh
npm install --offline --no-audit --no-fund ./commerce-core-0.1.0.tgz
```

Tarball installs contain **zero** dependencies (`npm ls` shows no transitive packages).

---

## 1. Relative return targets (`commerce-core` or `commerce-core/return-target`)

Roles, authorization, route allowlists, closed/shut-down entry points, parameter retention rules, and fallback destinations are **all owned by the caller**. The library only guarantees syntax/origin safety, non-ambiguity, and faithful preservation.

### `parseRelativeReturnTarget(value: unknown): { pathname: string; search: string; hash: string } | null`

Pure safety parser. Returns a frozen `{ pathname, search, hash }` on success, or `null` on failure.

**Accepted:**
- Strings starting with **a single `/`** (site-relative paths, including `/` itself).
- Non-empty path segments, trailing single slash (e.g. `/catalog/`), optional `?query` and `#fragment`.

**Rejected (`null`):**
- Non-strings: `null`, `undefined`, numbers, booleans, objects, boxed `String` objects, and **arrays** (so `searchParams` values like `string[]` from duplicate query parameters are rejected rather than silently picking the first).
- Absolute URLs (`https://...`, `http:...`, `javascript:...`, `mailto:...`, `data:...`, etc.), protocol-relative URLs (`//host`, `///host`), and paths not starting with `/`.
- Any **backslash `\`** anywhere in the value (raw or encoded `%5c`).
- **Control characters** anywhere: C0 (`0x00–0x1F`, including TAB/LF/CR before WHATWG URL parsing can strip them), DEL (`0x7F`), and C1 (`0x80–0x9F`).
- **Path traversal / structural ambiguity before parsing** (evidence is rejected, never normalized away before the caller can check it):
  - Raw dot segments (`.` or `..`) and percent-encoded dot variants (`%2e`, `%2E`, `.%2e`, `%2e%2e`, etc., case-insensitive) in any path segment.
  - Encoded path separators `%2f` / `%2F` in the pathname.
  - Double slashes inside the pathname (`//` anywhere in `pathname`, e.g. `/a//b`).
  - Malformed percent escapes in the pathname (`%` not followed by two ASCII hex digits).
- **Cross-origin resolution**: resolved via `new URL(value, 'https://return-target.invalid')` and checked to have identical origin and a safe single-slash pathname.

**Preservation guarantees:**
- `pathname`, `search`, and `hash` are **exact raw slices** of the input string; `pathname + search + hash === value` always holds on success.
- Query parameter **order**, **duplicate keys**, original percent-encoding, raw (unencoded) Chinese characters, and fragment are preserved **verbatim**.
- No whole-string decoding, no `URLSearchParams` re-serialization, no reordering, and **no arbitrary short query length cap** (legal queries well beyond 200 characters are fully supported).

### `isRelativeReturnTarget(value: unknown): value is string`

Boolean type guard equivalent to `parseRelativeReturnTarget(value) !== null`.

### `getUniqueQueryParam(search: unknown, name: unknown): string | null`

Reads a parameter from a **raw** query string (with or without leading `?`) for callers that do not already have framework-decoded values:

- Returns the decoded value (`+` treated as space, `decodeURIComponent` applied **once**) only if `name` occurs **exactly once**.
- Returns `null` if absent, repeated (HTTP parameter pollution, even with identical values), non-string inputs, empty `name`, or malformed percent-encoding.

If using Next.js `searchParams`, pass `searchParams.returnTo` directly to `parseRelativeReturnTarget` or `recoverReturnTarget` (Next.js has already decoded once; arrays are rejected).

### `recoverReturnTarget(options: RecoverReturnTargetOptions): string`

```ts
interface RecoverReturnTargetOptions {
  value: unknown;
  fallback: string;
  isAllowed?: (target: RelativeReturnTarget) => boolean;
  keepParam?: (name: string, value: string) => boolean;
  includeHash?: boolean; // default true
}
```

Resolution order:
1. `fallback` itself is validated with `parseRelativeReturnTarget`. If unsafe (external, traversal, non-string, etc.), it is replaced by the constant `'/'`. An external URL can **never** be returned as fallback.
2. If `value` fails `parseRelativeReturnTarget`, returns the safe `fallback` verbatim.
3. If `isAllowed` is supplied, it is called with `{ pathname, search, hash }`. If it returns falsy or throws, fails closed to safe `fallback`.
4. Query string output:
   - **`keepParam` omitted**: `search` is kept **100% verbatim** (raw Chinese, encoding, order, duplicates untouched).
   - **`keepParam` supplied**: each `&`-separated pair's name/value is decoded individually **only for the policy callback** `keepParam(decodedName, decodedValue)`. Retained pairs are emitted as their **original raw substrings**, preserving original order, duplicate keys, and encoding. Empty pairs are skipped; malformed pairs or pairs whose `keepParam` call throws are dropped. When zero pairs remain, no trailing `?` is emitted.
5. `hash` is appended verbatim unless `includeHash === false`.
6. The final string is re-checked with `parseRelativeReturnTarget`; if anything unexpected fails, returns safe `fallback`.

### Minimal example (Next.js `searchParams`)

```ts
import { recoverReturnTarget } from 'commerce-core/return-target';

// searchParams.returnTo is string | string[] | undefined in Next.js.
const returnTo = recoverReturnTarget({
  value: searchParams.returnTo,
  fallback: '/',
  // Caller-supplied rules (illustrative only):
  isAllowed: (t) => !t.pathname.startsWith('/internal-closed'),
  // Omit keepParam to keep all query parameters verbatim, including Chinese filters.
  keepParam: (name) => name === '筛选' || name === 'product' || name === 'variant',
});
```

---

## 2. Product & variant selection (`commerce-core` or `commerce-core/selection`)

Variant = 规格 / SKU option. The library invents **no** stock, pricing, limit, or catalog rules. Caller supplies the authoritative product object and optional policy callbacks.

### Types

```ts
interface NormalizedSelectionCandidate {
  readonly productId: string | null;
  readonly variantId: string | null;
  readonly quantity: number | null;
}

interface VariantLike {
  readonly variantId: string;
}

interface ProductVariants<TVariant extends VariantLike = VariantLike> {
  readonly productId: string;
  readonly variants: readonly TVariant[];
}

type SelectionReselectReason =
  | 'invalid-candidate'
  | 'product-unavailable'
  | 'product-mismatch'
  | 'variant-missing'
  | 'variant-not-in-product'
  | 'variant-unavailable'
  | 'invalid-quantity'
  | 'quantity-not-allowed';
```

### `normalizeSelectionCandidate(raw: unknown): NormalizedSelectionCandidate`

- Non-object, `null`, or array `raw` -> all three fields `null`.
- `productId` / `variantId`: non-empty, unpadded strings kept as-is; non-negative safe integer numbers converted with `String(...)`; **arrays**, booleans, padded strings (`' P1'`), and other values -> `null`.
- `quantity`: positive safe integer (`>= 1`, `Number.isSafeInteger`) from an integer `number` or a trimmed base-10 integer string (e.g. `'3'`). Rejects `0`, negatives, decimals, `'1e2'`, `'0x10'`, `NaN`, `Infinity`, unsafe large integers, and arrays.
- Idempotent on already-normalized objects. Pure and non-mutating.

### `normalizeSelectionCandidateList(raw: unknown): NormalizedSelectionCandidate[]`

Maps `normalizeSelectionCandidate` over `raw` in order when `raw` is an array; returns `[]` for non-arrays.

### `restoreSelection<TVariant>(options: RestoreSelectionOptions<TVariant>): SelectionRestoreResult<TVariant>`

Options:
- `candidate: unknown` — raw or normalized candidate.
- `product: ProductVariants<TVariant> | null | undefined` — caller-fetched product and its variants.
- `isVariantAvailable?: (variant: TVariant) => boolean` — optional caller availability policy.
- `isQuantityAllowed?: (quantity: number, variant: TVariant) => boolean` — optional caller quantity policy.

Return union:
- **Restored** (`status: 'restored'`, `requiresReselection: false`):
  `{ status, requiresReselection: false, productId, variantId, variant, quantity, reason: null }` where `variant` is the **exact reference** from `product.variants` matching `variantId` (non-first variants are preserved, never replaced with `variants[0]`) and `quantity` is a valid positive integer accepted by caller policy.
- **Explicit re-selection required** (`status: 'reselect-required'`, `requiresReselection: true`):
  All active selection fields are `null` (`productId`, `variantId`, `variant`, `quantity` are `null`), `reason` is a `SelectionReselectReason` machine code, and `candidate` holds the normalized attempted values for caller display logic only.

**Hard guarantees:**
- Variant ownership is verified by membership in **that product's `variants`** (`product.productId === candidate.productId` and `variantId` present in `product.variants`). Variants belonging to other products, removed variants, and missing variants never match.
- **Never silently switches to the first variant** (`variants[0]`). Missing or invalid `variantId` yields `'variant-missing'` / `'variant-not-in-product'`.
- **Never silently clamps quantity.** A quantity rejected by `isQuantityAllowed` yields `'quantity-not-allowed'` with `quantity: null`.
- Policy callback exceptions fail closed (`variant-unavailable` / `quantity-not-allowed`).
- **Never submits on the caller's behalf**: pure return value only, no callback side effects, no event handlers invoked, no network or form submission.
- Reason codes are returned instead of UI copy strings so downstream applications own localization and wording.

---

## 3. Session view selection (`commerce-core` or `commerce-core/session-view`)

### `selectSessionView(state: unknown): SessionViewSelection`

Pure function mapping **explicit downstream-verified session state** (`{ status: SessionStatus }`) to UI presentation flags. It handles **no** users, credentials, tokens, session storage, or authorization.

| Explicit `state.status` | `view` | `showAccountPanel` | `showSignInAction` | `showRetryHint` | `sessionConfirmed` |
| --- | --- | --- | --- | --- | --- |
| `'unknown'` | `'loading'` | `false` | `false` | `false` | `false` |
| `'checking'` | `'loading'` | `false` | `false` | `false` | `false` |
| `'signed-out'` | `'sign-in'` | `false` | `true` | `false` | `false` |
| `'signed-in'` | `'account'` | `true` | `false` | `false` | `true` |
| `'expired'` | `'reauthenticate'` | `false` | `true` | `false` | `false` |
| `'unavailable'` | `'unavailable'` | `false` | `false` | `true` | `false` |

**Security & boundary properties:**
- Only non-null, non-array objects with an **own** `status` property in the 6-value union above match. Bare strings (`'signed-in'`), query strings (`'?status=signed-in'`), arrays, inherited `status`, unknown statuses, and throwing getters all fail closed to `'loading'` with `sessionConfirmed: false`.
- Extra fields (`role`, `isAdmin`, `user`, `token`, `scopes`, `permissions`, etc.) are **completely ignored** and never appear in the returned object. Passing `{ status: 'signed-out', isAdmin: true }` still returns `'sign-in'` flags.
- **Never populate `state.status` from URL parameters or untrusted client claims.** Downstream auth code is solely responsible for establishing the real session status.
- `sessionConfirmed` and `showAccountPanel` are **UI rendering hints only, not authorization**. Downstream must still enforce authorization on every protected route, server action, and API endpoint.

---

## Runnable synthetic examples

All data in `examples/` is synthetic and created solely for demonstration.

```sh
node examples/return-and-session.mjs
node examples/selection-restore.mjs
```

## Tests and type checks

- `npm test` runs `node --test` (Node's built-in test runner) over `tests/*.test.mjs`. No test dependencies or build step are needed (works on Node `>= 18.17`).
- `npm run typecheck` runs `tsc -p tsconfig.json` (requires TypeScript `>= 5.x` available to the maintainer) to check JSDoc-annotated sources against declarations and `tests/types.test-d.ts` compile-time type assertions.

## Package contents and license

`npm pack` whitelist contains only:
- `package.json`
- `README.md`
- `LICENSE` (MIT, copyright `cat9999aaa`)
- `src/index.js`, `src/index.d.ts`
- `src/return-target.js`, `src/return-target.d.ts`
- `src/selection.js`, `src/selection.d.ts`
- `src/session-view.js`, `src/session-view.d.ts`

Zero runtime dependencies and zero bundled third-party code; all source is original code licensed under MIT.
