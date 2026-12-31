// Synthetic, self-contained example: safe return path recovery + explicit session UI selection.
// Run with: node examples/return-and-session.mjs
import assert from 'node:assert/strict';
import {
  getUniqueQueryParam,
  parseRelativeReturnTarget,
  recoverReturnTarget,
  selectSessionView,
} from '../src/index.js';

// 1) Read a single returnTo parameter from a raw query string (rejects duplicate-parameter pollution).
const rawSearch = '?returnTo=%2Fcatalog%3F%25E7%25AD%259B%25E9%2580%2589%3D%25E6%25A3%2589%25E9%25BA%25BB%26product%3DDEMO-P1%26variant%3DDEMO-V2%26track%3D1%23spec';
const candidateFromQuery = getUniqueQueryParam(rawSearch, 'returnTo');
assert.ok(candidateFromQuery !== null);

// Duplicate returnTo keys -> getUniqueQueryParam returns null -> safe fallback.
assert.equal(getUniqueQueryParam('?returnTo=%2Fa&returnTo=%2Fevil', 'returnTo'), null);

// 2) Caller-owned route policy (example only: roles, closed pages, and allowlists belong to the caller).
const exampleRoutePolicy = (target) => {
  const allowedPrefixes = ['/catalog', '/goods', '/account'];
  return allowedPrefixes.some((prefix) => target.pathname === prefix || target.pathname.startsWith(prefix + '/'));
};

const returnPath = recoverReturnTarget({
  value: candidateFromQuery,
  fallback: '/catalog',
  isAllowed: exampleRoutePolicy,
  keepParam: (name) => name === '筛选' || name === 'product' || name === 'variant',
});
// Percent-encoded raw query pairs are kept verbatim (not re-encoded or reordered), while policy sees decoded names.
assert.equal(
  returnPath,
  '/catalog?%E7%AD%9B%E9%80%89=%E6%A3%89%E9%BA%BB&product=DEMO-P1&variant=DEMO-V2#spec',
);

// Raw (unencoded) Chinese query pairs are likewise preserved verbatim.
const rawChineseTarget = '/catalog?筛选=棉麻&筛选=深色&product=DEMO-P1&variant=DEMO-V2';
assert.equal(recoverReturnTarget({ value: rawChineseTarget, fallback: '/catalog' }), rawChineseTarget);

// External and protocol-relative targets are rejected outright.
assert.equal(parseRelativeReturnTarget('https://outside.example/phish'), null);
assert.equal(parseRelativeReturnTarget('//outside.example/phish'), null);
assert.equal(recoverReturnTarget({ value: 'https://outside.example', fallback: '/catalog' }), '/catalog');

// 3) Downstream supplies explicit verified session state; this package only chooses UI presentation.
const states = [
  { status: 'checking' },
  { status: 'signed-out' },
  { status: 'expired' },
  { status: 'signed-in' },
];

const viewModels = states.map((state) => ({
  state: state.status,
  selection: selectSessionView(state),
  // Caller builds its own sign-in link with the already-validated return path:
  signInHref: '/sign-in?returnTo=' + encodeURIComponent(returnPath),
}));

assert.equal(viewModels[0].selection.view, 'loading');
assert.equal(viewModels[1].selection.view, 'sign-in');
assert.equal(viewModels[2].selection.view, 'reauthenticate');
assert.equal(viewModels[3].selection.view, 'account');
assert.equal(viewModels[3].selection.sessionConfirmed, true);

console.log(JSON.stringify({ returnPath, viewModels }, null, 2));
