import { describe, expect, it } from 'vitest';
import { MailConfigurationError, MailValidationError, redactRecord } from './errors.js';

describe('MailError & Redaction', () => {
  it('serializes to JSON cleanly without leaking sensitive fields', () => {
    const error = new MailConfigurationError('Invalid API key', {
      apiKey: 'secret_key_12345',
      host: 'smtp.example.com',
    });

    const json = error.toJSON();
    expect(json.name).toBe('MailConfigurationError');
    expect(json.code).toBe('ERR_MAIL_CONFIG');
    expect(json.category).toBe('configuration');
    expect(json.retryable).toBe(false);
    expect(json.deliveryState).toBe('not-sent');
    expect(json.details).toEqual({
      apiKey: '[REDACTED]',
      host: 'smtp.example.com',
    });
  });

  it('redacts sensitive keys in nested objects', () => {
    const details = {
      user: 'alice',
      auth: {
        password: 'my-secret-password',
        token: 'bearer-xyz',
      },
    };

    const redacted = redactRecord(details);
    expect(redacted).toEqual({
      user: 'alice',
      auth: {
        password: '[REDACTED]',
        token: '[REDACTED]',
      },
    });
  });

  it('custom inspect returns safe JSON representation', () => {
    const error = new MailValidationError('Validation failed', { secretToken: '123' });
    const errRecord = error as unknown as Record<symbol, () => ReturnType<typeof error.toJSON>>;
    const inspectSymbol = Symbol.for('nodejs.util.inspect.custom');
    const inspectFn = errRecord[inspectSymbol];
    expect(inspectFn).toBeDefined();
    if (inspectFn) {
      const inspectResult = inspectFn.call(error);
      expect(inspectResult.details).toEqual({ secretToken: '[REDACTED]' });
    }
  });
});
