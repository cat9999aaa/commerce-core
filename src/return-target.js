const BASE_URL = 'https://return-target.invalid';
const BASE_ORIGIN = 'https://return-target.invalid';
const FALLBACK_ROOT = '/';

/** @type {(code: number) => boolean} */
function isAsciiHex(code) {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

/**
 * Linear-time check that every '%' is followed by two ASCII hex digits.
 * @param {string} text
 * @returns {boolean}
 */
function hasValidPercentEscapes(text) {
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (code === 37) {
      if (i + 2 >= text.length) return false;
      if (!isAsciiHex(text.charCodeAt(i + 1)) || !isAsciiHex(text.charCodeAt(i + 2))) {
        return false;
      }
      i += 3;
    } else {
      i += 1;
    }
  }
  return true;
}

/**
 * Rejects C0 controls, DEL, and C1 controls (including TAB/LF/CR that URL parsers strip).
 * @param {string} text
 * @returns {boolean}
 */
function hasControlChars(text) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Validates raw pathname structure before URL parsing so traversal evidence is never normalized away.
 * @param {string} pathname
 * @returns {boolean}
 */
function isUnambiguousPathname(pathname) {
  if (pathname.length === 0 || pathname.charCodeAt(0) !== 47) return false;
  if (pathname.includes('//')) return false;
  if (!hasValidPercentEscapes(pathname)) return false;
  if (/%2f/i.test(pathname) || /%5c/i.test(pathname)) return false;

  const segments = pathname.split('/');
  for (let i = 1; i < segments.length; i += 1) {
    const canonicalSegment = segments[i].replace(/%2e/gi, '.');
    if (canonicalSegment === '.' || canonicalSegment === '..') {
      return false;
    }
  }
  return true;
}

/**
 * Decodes a single query component for policy callbacks only (never applied to output).
 * @param {string} raw
 * @returns {string | null}
 */
function decodeQueryComponent(raw) {
  try {
    return decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

/**
 * @param {unknown} value
 * @returns {import('./return-target.js').RelativeReturnTarget | null}
 */
export function parseRelativeReturnTarget(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  if (value.charCodeAt(0) !== 47) return null;
  if (value.includes('\\')) return null;
  if (hasControlChars(value)) return null;

  const hashIndex = value.indexOf('#');
  const hash = hashIndex === -1 ? '' : value.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? value : value.slice(0, hashIndex);

  const queryIndex = beforeHash.indexOf('?');
  const search = queryIndex === -1 ? '' : beforeHash.slice(queryIndex);
  const pathname = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);

  if (!isUnambiguousPathname(pathname)) return null;

  try {
    const resolved = new URL(value, BASE_URL);
    if (resolved.origin !== BASE_ORIGIN) return null;
    if (!resolved.pathname.startsWith('/') || resolved.pathname.startsWith('//')) {
      return null;
    }
  } catch {
    return null;
  }

  return Object.freeze({ pathname, search, hash });
}

/**
 * @param {unknown} value
 * @returns {value is string}
 */
export function isRelativeReturnTarget(value) {
  return parseRelativeReturnTarget(value) !== null;
}

/**
 * @param {unknown} search
 * @param {unknown} name
 * @returns {string | null}
 */
export function getUniqueQueryParam(search, name) {
  if (typeof search !== 'string' || typeof name !== 'string' || name.length === 0) {
    return null;
  }
  const body = search.startsWith('?') ? search.slice(1) : search;
  if (body.length === 0) return null;

  const parts = body.split('&');
  let count = 0;
  let foundValue = null;

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part.length === 0) continue;
    const eq = part.indexOf('=');
    const rawName = eq === -1 ? part : part.slice(0, eq);
    const rawValue = eq === -1 ? '' : part.slice(eq + 1);
    const decodedName = decodeQueryComponent(rawName);
    const decodedValue = decodeQueryComponent(rawValue);
    if (decodedName === null || decodedValue === null) return null;
    if (decodedName === name) {
      count += 1;
      if (count > 1) return null;
      foundValue = decodedValue;
    }
  }

  return count === 1 ? foundValue : null;
}

/**
 * @param {import('./return-target.js').RecoverReturnTargetOptions} options
 * @returns {string}
 */
export function recoverReturnTarget(options) {
  const opts = options !== null && typeof options === 'object' ? options : { value: null, fallback: FALLBACK_ROOT };

  let safeFallback = FALLBACK_ROOT;
  try {
    if (parseRelativeReturnTarget(opts.fallback) !== null) {
      safeFallback = opts.fallback;
    }
  } catch {
    safeFallback = FALLBACK_ROOT;
  }

  const parsed = parseRelativeReturnTarget(opts.value);
  if (parsed === null) return safeFallback;

  if (opts.isAllowed !== undefined) {
    let allowed = false;
    try {
      allowed = Boolean(opts.isAllowed(parsed));
    } catch {
      allowed = false;
    }
    if (!allowed) return safeFallback;
  }

  let searchOut = parsed.search;
  if (opts.keepParam !== undefined) {
    const kept = [];
    const rawQuery = parsed.search.startsWith('?') ? parsed.search.slice(1) : parsed.search;
    const parts = rawQuery.length === 0 ? [] : rawQuery.split('&');
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      if (part.length === 0) continue;
      const eq = part.indexOf('=');
      const rawName = eq === -1 ? part : part.slice(0, eq);
      const rawValue = eq === -1 ? '' : part.slice(eq + 1);
      const name = decodeQueryComponent(rawName);
      const value = decodeQueryComponent(rawValue);
      if (name === null || value === null) continue;
      let keep = false;
      try {
        keep = Boolean(opts.keepParam(name, value));
      } catch {
        keep = false;
      }
      if (keep) kept.push(part);
    }
    searchOut = kept.length === 0 ? '' : '?' + kept.join('&');
  }

  const hashOut = opts.includeHash === false ? '' : parsed.hash;
  const candidateResult = parsed.pathname + searchOut + hashOut;
  if (parseRelativeReturnTarget(candidateResult) === null) return safeFallback;
  return candidateResult;
}
