import { MailAuthError } from '@mailport/core';
import type { SmtpAuthOptions } from './types.js';

/**
 * Asserts no CR or LF characters exist in authentication parameters.
 */
export function assertNoCrlfAuth(value: string, name: string): void {
  if (/[\r\n]/.test(value)) {
    throw new MailAuthError(`Authentication parameter ${name} contains invalid CR/LF characters`);
  }
}

/**
 * Generates Base64 encoded payload for SASL PLAIN authentication.
 */
export function buildAuthPlainPayload(user: string, pass: string): string {
  assertNoCrlfAuth(user, 'user');
  assertNoCrlfAuth(pass, 'pass');
  const buffer = Buffer.from(`\0${user}\0${pass}`, 'utf-8');
  return buffer.toString('base64');
}

/**
 * Generates Base64 encoded payload for SASL LOGIN username/password.
 */
export function buildAuthLoginValue(value: string, name: string): string {
  assertNoCrlfAuth(value, name);
  return Buffer.from(value, 'utf-8').toString('base64');
}

/**
 * Selects the optimal SASL authentication method based on advertised mechanisms.
 */
export function selectAuthMethod(
  options: SmtpAuthOptions,
  advertisedMechanisms: readonly string[],
): 'PLAIN' | 'LOGIN' {
  const preferred = options.method?.toUpperCase();

  if (preferred === 'PLAIN') {
    return 'PLAIN';
  }
  if (preferred === 'LOGIN') {
    return 'LOGIN';
  }

  const uppercaseAdvertised = advertisedMechanisms.map((m) => m.toUpperCase());

  if (uppercaseAdvertised.includes('PLAIN')) {
    return 'PLAIN';
  }
  if (uppercaseAdvertised.includes('LOGIN')) {
    return 'LOGIN';
  }

  throw new MailAuthError(
    `No supported SMTP authentication mechanism available. Server advertised: [${advertisedMechanisms.join(', ')}]`,
    { advertisedMechanisms },
  );
}
