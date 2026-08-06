import type { DeliveryState, ErrorCategory, MailErrorShape } from './types.js';

/**
 * Base class for all Project Relay errors.
 */
export class MailError extends Error implements MailErrorShape {
  readonly code: string;
  readonly category: ErrorCategory;
  readonly retryable: boolean;
  readonly deliveryState: DeliveryState;
  readonly retryAfter?: Date;
  readonly details?: Readonly<Record<string, unknown>>;
  override readonly cause?: unknown;

  constructor(options: {
    message: string;
    code: string;
    category: ErrorCategory;
    retryable: boolean;
    deliveryState: DeliveryState;
    retryAfter?: Date;
    details?: Readonly<Record<string, unknown>>;
    cause?: unknown;
  }) {
    super(options.message);
    this.name = this.constructor.name;
    this.code = options.code;
    this.category = options.category;
    this.retryable = options.retryable;
    this.deliveryState = options.deliveryState;
    this.retryAfter = options.retryAfter;
    this.details = options.details ? redactRecord(options.details) : undefined;
    this.cause = options.cause;
  }

  /**
   * Returns a safe, serializable JSON representation without leaking secrets.
   */
  toJSON(): MailErrorShape {
    return {
      name: this.name,
      code: this.code,
      category: this.category,
      retryable: this.retryable,
      deliveryState: this.deliveryState,
      retryAfter: this.retryAfter,
      details: this.details,
    };
  }

  /**
   * Custom inspect method for Node.js util.inspect to prevent credential leaks.
   */
  [Symbol.for('nodejs.util.inspect.custom')](): MailErrorShape {
    return this.toJSON();
  }
}

export class MailConfigurationError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_CONFIG',
      category: 'configuration',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailValidationError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_VALIDATION',
      category: 'validation',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailAuthError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_AUTH',
      category: 'authentication',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailAuthorizationError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_AUTHORIZATION',
      category: 'authorization',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailConnectionError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_CONNECTION',
      category: 'connection',
      retryable: true,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailTlsError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_TLS',
      category: 'tls',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailProtocolError extends MailError {
  constructor(
    message: string,
    retryable = false,
    details?: Readonly<Record<string, unknown>>,
    cause?: unknown,
  ) {
    super({
      message,
      code: 'ERR_MAIL_PROTOCOL',
      category: 'protocol',
      retryable,
      deliveryState: 'rejected',
      details,
      cause,
    });
  }
}

export class MailRateLimitError extends MailError {
  constructor(
    message: string,
    retryAfter?: Date,
    details?: Readonly<Record<string, unknown>>,
    cause?: unknown,
  ) {
    super({
      message,
      code: 'ERR_MAIL_RATE_LIMIT',
      category: 'rate-limit',
      retryable: true,
      deliveryState: 'not-sent',
      retryAfter,
      details,
      cause,
    });
  }
}

export class MailProviderError extends MailError {
  constructor(
    message: string,
    retryable: boolean,
    deliveryState: DeliveryState,
    details?: Readonly<Record<string, unknown>>,
    cause?: unknown,
  ) {
    super({
      message,
      code: 'ERR_MAIL_PROVIDER',
      category: 'provider',
      retryable,
      deliveryState,
      details,
      cause,
    });
  }
}

export class MailContentError extends MailError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>, cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_CONTENT',
      category: 'content',
      retryable: false,
      deliveryState: 'not-sent',
      details,
      cause,
    });
  }
}

export class MailCancelledError extends MailError {
  constructor(message = 'Mail send operation was cancelled', cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_CANCELLED',
      category: 'cancelled',
      retryable: false,
      deliveryState: 'not-sent',
      cause,
    });
  }
}

export class MailUncertainError extends MailError {
  constructor(
    message = 'Mail delivery state is uncertain after transmission failure',
    details?: Readonly<Record<string, unknown>>,
    cause?: unknown,
  ) {
    super({
      message,
      code: 'ERR_MAIL_UNCERTAIN',
      category: 'uncertain',
      retryable: false,
      deliveryState: 'uncertain',
      details,
      cause,
    });
  }
}

export class MailClosedError extends MailError {
  constructor(message = 'Mailer instance is closed or closing', cause?: unknown) {
    super({
      message,
      code: 'ERR_MAIL_CLOSED',
      category: 'configuration',
      retryable: false,
      deliveryState: 'not-sent',
      cause,
    });
  }
}

/**
 * Sensitive credential property key patterns (avoids false positives on generic keys).
 */
const SENSITIVE_KEYS =
  /password|secret|token|apiKey|api_key|bearer|credentials|privateKey|private_key|authorization/i;

/**
 * Redacts sensitive fields in detail objects, safely handling circular references.
 */
export function redactRecord(
  record: Readonly<Record<string, unknown>>,
  seen = new WeakSet<object>(),
): Readonly<Record<string, unknown>> {
  if (seen.has(record)) {
    return Object.freeze({ _circular: '[CIRCULAR]' });
  }
  seen.add(record);

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (SENSITIVE_KEYS.test(key)) {
      result[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      result[key] = redactRecord(value as Record<string, unknown>, seen);
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) => {
        if (typeof item === 'object' && item !== null) {
          return redactRecord(item as Record<string, unknown>, seen);
        }
        return item;
      });
    } else {
      result[key] = value;
    }
  }
  return Object.freeze(result);
}
