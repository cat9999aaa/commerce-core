/**
 * Explicit session lifecycle status determined by downstream auth/session logic.
 * Never populate this from URL query parameters or untrusted client claims.
 */
export type SessionStatus =
  | 'unknown'
  | 'checking'
  | 'signed-out'
  | 'signed-in'
  | 'expired'
  | 'unavailable';

export interface ExplicitSessionState {
  readonly status: SessionStatus;
}

export type SessionView =
  | 'loading'
  | 'sign-in'
  | 'account'
  | 'reauthenticate'
  | 'unavailable';

/**
 * Pure UI presentation selection (界面选择), not an authorization decision.
 * Downstream must still enforce authorization on server/API boundaries.
 */
export interface SessionViewSelection {
  readonly view: SessionView;
  readonly showAccountPanel: boolean;
  readonly showSignInAction: boolean;
  readonly showRetryHint: boolean;
  readonly sessionConfirmed: boolean;
}

/**
 * Maps an explicit downstream session state object `{ status }` to UI view flags.
 * - Non-objects (including bare status strings or query strings), arrays, and unknown statuses
 *   fail closed to the neutral `'loading'` view with `sessionConfirmed: false`.
 * - Extra properties (user, role, isAdmin, token, scopes, etc.) are completely ignored.
 * - Reads no cookies, storage, credentials, environment, or request parameters.
 */
export declare function selectSessionView(state: unknown): SessionViewSelection;
