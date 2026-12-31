import test from 'node:test';
import assert from 'node:assert/strict';
import { selectSessionView } from '../src/session-view.js';

test('selectSessionView: maps each explicit session status to exact UI view selection', () => {
  const cases = [
    ['unknown', 'loading', false, false, false, false],
    ['checking', 'loading', false, false, false, false],
    ['signed-out', 'sign-in', false, true, false, false],
    ['signed-in', 'account', true, false, false, true],
    ['expired', 'reauthenticate', false, true, false, false],
    ['unavailable', 'unavailable', false, false, true, false],
  ];

  for (const [status, view, showAccountPanel, showSignInAction, showRetryHint, sessionConfirmed] of cases) {
    const selection = selectSessionView({ status });
    assert.deepEqual(selection, {
      view,
      showAccountPanel,
      showSignInAction,
      showRetryHint,
      sessionConfirmed,
    });
    assert.ok(Object.isFrozen(selection));
  }
});

test('selectSessionView: non-objects, bare strings, arrays, and unknown statuses fail closed to loading', () => {
  const bad = [
    'signed-in',
    'status=signed-in',
    '?status=signed-in',
    ['signed-in'],
    [{ status: 'signed-in' }],
    1,
    true,
    null,
    undefined,
    {},
    { status: '' },
    { status: 'ADMIN' },
    { status: 'signed-in ' },
    { status: 'signed_in' },
    { status: 1 },
    { status: null },
  ];
  for (const input of bad) {
    const s = selectSessionView(input);
    assert.equal(s.view, 'loading');
    assert.equal(s.sessionConfirmed, false);
    assert.equal(s.showAccountPanel, false);
  }
});

test('selectSessionView: never grants view elevation from role/user/token/query extra fields', () => {
  const s = selectSessionView({
    status: 'signed-out',
    role: 'admin',
    isAdmin: true,
    user: { id: 'synthetic-user' },
    scopes: ['all'],
    token: 'synthetic-token',
    permissions: ['*'],
  });
  assert.deepEqual(s, {
    view: 'sign-in',
    showAccountPanel: false,
    showSignInAction: true,
    showRetryHint: false,
    sessionConfirmed: false,
  });
  for (const key of ['role', 'isAdmin', 'user', 'scopes', 'token', 'permissions']) {
    assert.equal(key in s, false);
  }

  // Inherited status (prototype pollution vector) is not accepted as explicit state.
  const inherited = Object.create({ status: 'signed-in' });
  assert.equal(selectSessionView(inherited).view, 'loading');

  // Throwing getter on status fails closed.
  const evil = {
    get status() {
      throw new Error('getter trap');
    },
  };
  assert.equal(selectSessionView(evil).view, 'loading');
});

test('selectSessionView: returns fresh copies so caller mutation cannot poison later calls', () => {
  const first = selectSessionView({ status: 'signed-in' });
  Reflect.set(first, 'sessionConfirmed', false);
  Reflect.set(first, 'view', 'loading');
  const second = selectSessionView({ status: 'signed-in' });
  assert.equal(second.sessionConfirmed, true);
  assert.equal(second.view, 'account');
});
