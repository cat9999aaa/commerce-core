import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRelativeReturnTarget,
  isRelativeReturnTarget,
  getUniqueQueryParam,
  recoverReturnTarget,
} from '../src/return-target.js';

test('parseRelativeReturnTarget: basic valid single-slash paths', () => {
  assert.deepEqual(parseRelativeReturnTarget('/'), { pathname: '/', search: '', hash: '' });
  assert.deepEqual(parseRelativeReturnTarget('/catalog'), {
    pathname: '/catalog',
    search: '',
    hash: '',
  });
  assert.deepEqual(parseRelativeReturnTarget('/catalog/'), {
    pathname: '/catalog/',
    search: '',
    hash: '',
  });
  assert.deepEqual(parseRelativeReturnTarget('/a?#'), {
    pathname: '/a',
    search: '?',
    hash: '#',
  });
  assert.deepEqual(parseRelativeReturnTarget('/a#x?y#z'), {
    pathname: '/a',
    search: '',
    hash: '#x?y#z',
  });
});

test('parseRelativeReturnTarget: preserves raw Chinese, encoding, order, duplicates, hash', () => {
  const input = '/catalog?筛选=棉麻&筛选=深色&q=%E7%BA%A2%20%E8%89%B2&product=DEMO-P1&variant=DEMO-V2#规格';
  const parsed = parseRelativeReturnTarget(input);
  assert.ok(parsed !== null);
  assert.equal(parsed.pathname, '/catalog');
  assert.equal(parsed.search, '?筛选=棉麻&筛选=深色&q=%E7%BA%A2%20%E8%89%B2&product=DEMO-P1&variant=DEMO-V2');
  assert.equal(parsed.hash, '#规格');
  assert.equal(parsed.pathname + parsed.search + parsed.hash, input);
  assert.ok(Object.isFrozen(parsed));
  assert.equal(new URL(input, 'https://return-target.invalid').origin, 'https://return-target.invalid');
});

test('parseRelativeReturnTarget: long legal queries (>200 and >8000 chars) are never truncated or reordered', () => {
  const longValue = '棉麻混纺'.repeat(200);
  const parts = [];
  for (let i = 0; i < 300; i += 1) {
    parts.push(`tag=${encodeURIComponent('红蓝')}`, `tag=原始${i}`, 'product=DEMO-P9', 'variant=DEMO-V3');
  }
  const input = `/items?keyword=${longValue}&${parts.join('&')}&pct=%20+%2B#frag-尾`;
  assert.ok(input.length > 8000);

  const parsed = parseRelativeReturnTarget(input);
  assert.ok(parsed !== null);
  assert.equal(parsed.pathname, '/items');
  assert.equal(parsed.hash, '#frag-尾');
  assert.equal(parsed.pathname + parsed.search + parsed.hash, input);

  const recovered = recoverReturnTarget({ value: input, fallback: '/items' });
  assert.equal(recovered, input);

  const filtered = recoverReturnTarget({
    value: input,
    fallback: '/items',
    keepParam: (name) => name === 'tag' || name === 'variant',
  });
  const expectedKept = parts.filter((p) => p.startsWith('tag=') || p.startsWith('variant='));
  assert.equal(filtered, `/items?${expectedKept.join('&')}#frag-尾`);
});

test('parseRelativeReturnTarget: rejects non-strings including arrays and boxed strings', () => {
  const bad = [
    undefined,
    null,
    0,
    42,
    true,
    false,
    {},
    { pathname: '/a' },
    ['/a'],
    ['/a', '/b'],
    ['//evil.example'],
    new String('/a'),
    Symbol('s'),
  ];
  for (const v of bad) {
    assert.equal(parseRelativeReturnTarget(v), null, `expected null for ${String(v)}`);
  }
});

test('parseRelativeReturnTarget: rejects external, protocol-relative, and non-slash targets', () => {
  const bad = [
    '',
    ' ',
    'catalog',
    './catalog',
    '../catalog',
    'https://evil.example/x',
    'http://evil.example',
    'HTTPS://EVIL.EXAMPLE',
    '//evil.example',
    '//evil.example/path',
    '///evil.example',
    '////evil.example',
    'http:evil.example',
    'https:/evil.example',
    'javascript:alert(1)',
    'mailto:test@example.invalid',
    'data:text/plain,hi',
    'blob:https://evil.example/id',
    '\\evil.example',
    '\\\\evil.example',
  ];
  for (const v of bad) {
    assert.equal(parseRelativeReturnTarget(v), null, `expected null for ${v}`);
  }
});

test('parseRelativeReturnTarget: rejects backslashes and all control characters before URL parsing', () => {
  const bad = [
    '/\\evil.example',
    '/\\/evil.example',
    '/a\\b',
    '/a?next=\\evil',
    '/a#\\evil',
    '/\t/evil.example',
    '/\n/evil.example',
    '/\r/evil.example',
    '/\r\n//evil.example',
    '/a\tb',
    '/a\nb',
    '/a?x=\r',
    '/a#\n',
    '/\x00abc',
    '/a\x1fb',
    '/a\x7fb',
    '/a\u0085b',
    '/a\u009fb',
  ];
  for (const v of bad) {
    assert.equal(parseRelativeReturnTarget(v), null, `expected null for ${JSON.stringify(v)}`);
  }
});

test('parseRelativeReturnTarget: rejects dot segments and encoded path ambiguities before parsing', () => {
  const bad = [
    '/.',
    '/..',
    '/./a',
    '/../a',
    '/a/.',
    '/a/..',
    '/a/./b',
    '/a/../b',
    '/a/../',
    '/./',
    '/../',
    '/%2e/a',
    '/%2E/b',
    '/%2e%2e/a',
    '/%2E%2E/a',
    '/a/.%2e/b',
    '/a/%2e./b',
    '/a/%2E%2e',
    '/a%2f%2f..%2f..',
    '/%2f%2fevil.example',
    '/%2Fabc',
    '/a%2Fb',
    '/%5cevil.example',
    '/a%5Cb',
    '/a%5Cb?x=1',
    '/a//b',
    '/https://evil.example',
    '/%',
    '/%2',
    '/%zz',
    '/a%2zb',
    '/%u002e%u002e/x',
    '/%252e%252e/x/..',
  ];
  for (const v of bad) {
    assert.equal(parseRelativeReturnTarget(v), null, `expected null for ${v}`);
  }

  // Non-dot-segment names containing dots remain valid.
  assert.notEqual(parseRelativeReturnTarget('/.well-known/asset'), null);
  assert.notEqual(parseRelativeReturnTarget('/a/.../b'), null);
  assert.notEqual(parseRelativeReturnTarget('/v1.2/items'), null);
});

test('isRelativeReturnTarget matches parseRelativeReturnTarget', () => {
  assert.equal(isRelativeReturnTarget('/a?x=1'), true);
  assert.equal(isRelativeReturnTarget('//evil.example'), false);
  assert.equal(isRelativeReturnTarget(['/a']), false);
});

test('getUniqueQueryParam: single occurrence only, rejects HPP and malformed encoding', () => {
  assert.equal(getUniqueQueryParam('?next=%2Fitems%3Fq%3D%E6%A3%89', 'next'), '/items?q=棉');
  assert.equal(getUniqueQueryParam('a=1&next=%2Fok', 'next'), '/ok');
  assert.equal(getUniqueQueryParam('?next=%2Fa&next=%2Fb', 'next'), null);
  assert.equal(getUniqueQueryParam('?next=%2Fa&next=%2Fa', 'next'), null);
  assert.equal(getUniqueQueryParam('?nextOther=%2Fa', 'next'), null);
  assert.equal(getUniqueQueryParam('?a=1', 'next'), null);
  assert.equal(getUniqueQueryParam('', 'next'), null);
  assert.equal(getUniqueQueryParam('?', 'next'), null);
  assert.equal(getUniqueQueryParam('?next', 'next'), '');
  assert.equal(getUniqueQueryParam('?next=', 'next'), '');
  assert.equal(getUniqueQueryParam('?q=a+b%2B', 'q'), 'a b+');
  assert.equal(getUniqueQueryParam('?next=%E4%B8', 'next'), null);
  assert.equal(getUniqueQueryParam('?bad=%ZZ&next=/ok', 'next'), null);
  assert.equal(getUniqueQueryParam('?a=1', ''), null);
  assert.equal(getUniqueQueryParam(['?next=/a'], 'next'), null);
  assert.equal(getUniqueQueryParam('?next=/a', 123), null);
});

test('recoverReturnTarget: preserves legal Chinese filter params, product and non-first variant by default', () => {
  const target = '/goods/DEMO-P1?筛选=棉麻&筛选=深色&product=DEMO-P1&variant=DEMO-V2#规格';
  assert.equal(recoverReturnTarget({ value: target, fallback: '/catalog' }), target);
  assert.equal(
    recoverReturnTarget({ value: target, fallback: '/catalog', includeHash: false }),
    '/goods/DEMO-P1?筛选=棉麻&筛选=深色&product=DEMO-P1&variant=DEMO-V2',
  );
});

test('recoverReturnTarget: fallback safety and caller policy separation', () => {
  const fallback = '/fallback-home';
  // Unsafe or missing candidates fall back safely.
  for (const bad of ['https://evil.example', '//evil.example', ['/a', '/b'], null, undefined, '/a/../b', 123]) {
    const out = recoverReturnTarget({ value: bad, fallback });
    assert.equal(out, fallback);
    assert.notEqual(parseRelativeReturnTarget(out), null);
  }

  // Unsafe caller fallback itself is never trusted: falls back to root '/'.
  for (const badFallback of ['https://evil.example', '//evil.example', '', 'foo', '/a/../b', '\\evil']) {
    assert.equal(recoverReturnTarget({ value: '//evil.example', fallback: badFallback }), '/');
    assert.equal(recoverReturnTarget({ value: 123, fallback: badFallback }), '/');
  }

  // Non-object options fail closed to '/'.
  assert.equal(recoverReturnTarget(/** @type {any} */ (null)), '/');
  assert.equal(recoverReturnTarget(/** @type {any} */ (undefined)), '/');

  // Route allowlist / closed entry points / role-aware rules are supplied by caller via isAllowed.
  const policy = {
    value: '/closed-section/item?x=1',
    fallback: '/open-section',
    isAllowed: (t) => t.pathname.startsWith('/open-section'),
  };
  assert.equal(recoverReturnTarget(policy), '/open-section');

  assert.equal(
    recoverReturnTarget({
      value: '/open-section/item?x=1',
      fallback: '/open-section',
      isAllowed: (t) => t.pathname.startsWith('/open-section'),
    }),
    '/open-section/item?x=1',
  );

  // Policy exceptions fail closed.
  assert.equal(
    recoverReturnTarget({
      value: '/open-section/item',
      fallback: '/open-section',
      isAllowed: () => {
        throw new Error('policy failure');
      },
    }),
    '/open-section',
  );

  // keepParam preserves raw pairs verbatim (original encoding, order, duplicates).
  const raw = '/goods?筛选=棉麻&%E7%AD%9B%E9%80%89=%E6%B7%B1%E8%89%B2&tracking=drop&variant=V2&筛选=深色&product=P1';
  const kept = recoverReturnTarget({
    value: raw,
    fallback: '/catalog',
    keepParam: (name) => name === '筛选' || name === 'product' || name === 'variant',
  });
  assert.equal(kept, '/goods?筛选=棉麻&%E7%AD%9B%E9%80%89=%E6%B7%B1%E8%89%B2&variant=V2&筛选=深色&product=P1');
  assert.ok(!kept.includes('?&'));
  assert.ok(!kept.includes('tracking='));

  // All params filtered out -> clean pathname without dangling '?'.
  assert.equal(
    recoverReturnTarget({ value: '/goods?tracking=1#frag', fallback: '/catalog', keepParam: () => false }),
    '/goods#frag',
  );

  // keepParam throwing drops only that pair.
  assert.equal(
    recoverReturnTarget({
      value: '/g?a=1&b=2&c=3',
      fallback: '/g',
      keepParam: (name) => {
        if (name === 'b') throw new Error('boom');
        return true;
      },
    }),
    '/g?a=1&c=3',
  );

  // Inner encoded dot segments inside query params do not affect path safety, and never escape origin.
  const inner = '/landing?next=%2F..%2Fadmin';
  const innerOut = recoverReturnTarget({ value: inner, fallback: '/landing' });
  assert.equal(innerOut, inner);
  assert.notEqual(parseRelativeReturnTarget(innerOut), null);
});
