import {
  parseRelativeReturnTarget,
  isRelativeReturnTarget,
  getUniqueQueryParam,
  recoverReturnTarget,
  normalizeSelectionCandidate,
  normalizeSelectionCandidateList,
  restoreSelection,
  selectSessionView,
} from '../src/index.js';
import type {
  RelativeReturnTarget,
  NormalizedSelectionCandidate,
  SelectionRestoreResult,
  SessionStatus,
} from '../src/index.js';
import { parseRelativeReturnTarget as subParse } from '../src/return-target.js';
import { restoreSelection as subRestore } from '../src/selection.js';
import { selectSessionView as subSession } from '../src/session-view.js';

// Relative return target types
const rawInput: unknown = '/goods?筛选=棉麻&variant=V2';
const parsed: RelativeReturnTarget | null = parseRelativeReturnTarget(rawInput);
if (parsed !== null) {
  const p: string = parsed.pathname;
  const s: string = parsed.search;
  const h: string = parsed.hash;
  void p;
  void s;
  void h;
}
const guardCheck: unknown = '/a';
if (isRelativeReturnTarget(guardCheck)) {
  const s: string = guardCheck;
  void s;
}
const qp: string | null = getUniqueQueryParam('?next=%2Fa', 'next');
void qp;
const recovered: string = recoverReturnTarget({
  value: rawInput,
  fallback: '/',
  isAllowed: (t) => t.pathname.startsWith('/'),
  keepParam: (name, value) => name.length > 0 && value.length >= 0,
  includeHash: false,
});
void recovered;
const viaSub: RelativeReturnTarget | null = subParse('/x');
void viaSub;

// Selection generic narrowing
interface DemoVariant {
  readonly variantId: string;
  readonly note: string;
}
const candidates: NormalizedSelectionCandidate[] = normalizeSelectionCandidateList([
  { productId: 'P', variantId: 'V2', quantity: '2' },
]);
const oneCandidate: NormalizedSelectionCandidate = normalizeSelectionCandidate({
  productId: 'P',
  variantId: 'V2',
  quantity: 2,
});
void candidates;
void oneCandidate;

const variants: readonly DemoVariant[] = [
  { variantId: 'V1', note: 'first' },
  { variantId: 'V2', note: 'second' },
];
const restored: SelectionRestoreResult<DemoVariant> = restoreSelection({
  candidate: oneCandidate,
  product: { productId: 'P', variants },
  isVariantAvailable: (v) => v.variantId.length > 0,
  isQuantityAllowed: (q, v) => q > 0 && v.note.length > 0,
});
if (restored.status === 'restored') {
  const exactFalse: false = restored.requiresReselection;
  const note: string = restored.variant.note;
  const q: number = restored.quantity;
  void exactFalse;
  void note;
  void q;
} else {
  const exactTrue: true = restored.requiresReselection;
  const nullVariant: null = restored.variant;
  const nullQty: null = restored.quantity;
  void exactTrue;
  void nullVariant;
  void nullQty;
}
const viaSubRestore: SelectionRestoreResult = subRestore({
  candidate: { productId: 'P', variantId: 'V2', quantity: 1 },
  product: { productId: 'P', variants: [{ variantId: 'V2' }] },
});
void viaSubRestore;

// Session view types
const sessionSelection = selectSessionView({ status: 'signed-out' satisfies SessionStatus });
const viewName: 'loading' | 'sign-in' | 'account' | 'reauthenticate' | 'unavailable' = sessionSelection.view;
const confirmed: boolean = sessionSelection.sessionConfirmed;
void viewName;
void confirmed;
const subSel = subSession({ status: 'checking' });
void subSel;

// @ts-expect-error status must be a known SessionStatus
selectSessionView({ status: 'root' satisfies SessionStatus });

// @ts-expect-error fallback is required
recoverReturnTarget({ value: '/a' });
