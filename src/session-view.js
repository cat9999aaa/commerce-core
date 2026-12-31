const VIEW_BY_STATUS = Object.freeze({
  unknown: Object.freeze({
    view: 'loading',
    showAccountPanel: false,
    showSignInAction: false,
    showRetryHint: false,
    sessionConfirmed: false,
  }),
  checking: Object.freeze({
    view: 'loading',
    showAccountPanel: false,
    showSignInAction: false,
    showRetryHint: false,
    sessionConfirmed: false,
  }),
  'signed-out': Object.freeze({
    view: 'sign-in',
    showAccountPanel: false,
    showSignInAction: true,
    showRetryHint: false,
    sessionConfirmed: false,
  }),
  'signed-in': Object.freeze({
    view: 'account',
    showAccountPanel: true,
    showSignInAction: false,
    showRetryHint: false,
    sessionConfirmed: true,
  }),
  expired: Object.freeze({
    view: 'reauthenticate',
    showAccountPanel: false,
    showSignInAction: true,
    showRetryHint: false,
    sessionConfirmed: false,
  }),
  unavailable: Object.freeze({
    view: 'unavailable',
    showAccountPanel: false,
    showSignInAction: false,
    showRetryHint: true,
    sessionConfirmed: false,
  }),
});

/**
 * @param {unknown} state
 * @returns {import('./session-view.js').SessionViewSelection}
 */
export function selectSessionView(state) {
  if (state === null || typeof state !== 'object' || Array.isArray(state)) {
    return Object.freeze({ ...VIEW_BY_STATUS.unknown });
  }
  if (!Object.prototype.hasOwnProperty.call(state, 'status')) {
    return Object.freeze({ ...VIEW_BY_STATUS.unknown });
  }

  let status;
  try {
    status = /** @type {{ status?: unknown }} */ (state).status;
  } catch {
    return Object.freeze({ ...VIEW_BY_STATUS.unknown });
  }

  if (typeof status !== 'string' || !Object.prototype.hasOwnProperty.call(VIEW_BY_STATUS, status)) {
    return Object.freeze({ ...VIEW_BY_STATUS.unknown });
  }

  const entry = VIEW_BY_STATUS[/** @type {import('./session-view.js').SessionStatus} */ (status)];
  return Object.freeze({ ...entry });
}
