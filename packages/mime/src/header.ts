import type { Address } from '@project-relay/core';

/**
 * Checks for CR or LF injection in header strings.
 */
export function assertHeaderNoCrlf(value: string, name: string): void {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Header CR/LF injection detected in ${name}`);
  }
}

/**
 * Encodes string to RFC 2047 Base64 encoded-word if non-ASCII characters exist.
 */
export function encodeHeaderValue(value: string): string {
  assertHeaderNoCrlf(value, 'header value');
  if (/^[\x20-\x7E]*$/.test(value)) {
    return value;
  }
  const base64 = Buffer.from(value, 'utf-8').toString('base64');
  return `=?UTF-8?B?${base64}?=`;
}

/**
 * Formats Address object into RFC 5322 address string, encoding non-ASCII display names.
 */
export function formatAddress(address: Address): string {
  assertHeaderNoCrlf(address.address, 'address');
  if (!address.name) {
    return address.address;
  }
  assertHeaderNoCrlf(address.name, 'display name');
  const encodedName = encodeHeaderValue(address.name);
  if (encodedName.startsWith('=?')) {
    return `${encodedName} <${address.address}>`;
  }
  // Quote name if special characters exist
  if (/[()<>@,;:\\".[\]]/.test(address.name)) {
    const escaped = address.name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `"${escaped}" <${address.address}>`;
  }
  return `${address.name} <${address.address}>`;
}

/**
 * Formats multiple addresses into comma-separated list.
 */
export function formatAddressList(addresses: readonly Address[]): string {
  return addresses.map(formatAddress).join(', ');
}

/**
 * Folds a single header line to respect RFC 5322 line limits (target 78 chars, max 998).
 */
export function foldHeader(name: string, value: string): string {
  assertHeaderNoCrlf(name, 'header name');
  assertHeaderNoCrlf(value, 'header value');

  const line = `${name}: ${value}`;
  if (line.length <= 78) {
    return line;
  }

  // Fold on spaces/commas if possible
  const parts: string[] = [];
  let current = `${name}:`;
  const tokens = value.split(/(?<=[, ])/);

  for (const token of tokens) {
    if (current.length + token.length > 76) {
      parts.push(current);
      current = ` ${token}`;
    } else {
      current += token;
    }
  }
  if (current) {
    parts.push(current);
  }

  return parts.join('\r\n');
}

/**
 * Formats RFC 2231 / RFC 5987 parameter encoding for extended filenames.
 * Standard attr-char per RFC 5987 section 3.2.1: ALPHA / DIGIT / "!" / "#" / "$" / "&" / "+" / "-" / "." / "^" / "_" / "`" / "|" / "~"
 * Format: filename*=utf-8''percent-encoded-value (without quotes around the extended parameter value)
 */
export function formatParameter(name: string, value: string): string {
  assertHeaderNoCrlf(value, name);
  // Strict attr-char check for plain ASCII parameters without spaces/quotes/special characters
  if (/^[a-zA-Z0-9!#$&+\-.^_`|~]+$/.test(value)) {
    return `${name}="${value}"`;
  }
  // RFC 5987 / RFC 2231 extended parameter encoding without surrounding double quotes
  const encoded = encodeURIComponent(value).replace(/'/g, '%27');
  return `${name}*=utf-8''${encoded}`;
}
