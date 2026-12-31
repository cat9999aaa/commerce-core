export type {
  RelativeReturnTarget,
  RecoverReturnTargetOptions,
} from './return-target.js';
export {
  parseRelativeReturnTarget,
  isRelativeReturnTarget,
  getUniqueQueryParam,
  recoverReturnTarget,
} from './return-target.js';

export type {
  NormalizedSelectionCandidate,
  VariantLike,
  ProductVariants,
  SelectionReselectReason,
  SelectionRestored,
  SelectionReselectRequired,
  SelectionRestoreResult,
  RestoreSelectionOptions,
} from './selection.js';
export {
  normalizeSelectionCandidate,
  normalizeSelectionCandidateList,
  restoreSelection,
} from './selection.js';

export type {
  SessionStatus,
  ExplicitSessionState,
  SessionView,
  SessionViewSelection,
} from './session-view.js';
export { selectSessionView } from './session-view.js';
