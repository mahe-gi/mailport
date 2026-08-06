import { SystemClock } from './clock.js';
import {
  MailCancelledError,
  MailClosedError,
  MailConfigurationError,
  MailError,
} from './errors.js';
import { SystemIdSource } from './id.js';
import type { Clock } from './clock.js';
import type { IdSource } from './id.js';
import type {
  Logger,
  MailDefaults,
  MailerLifecycleHooks,
  MailMessage,
  MailResult,
  MailResultStatus,
  MailTransport,
  PreparedMessage,
  RecipientOutcome,
  SendContext,
  TransportResult,
} from './types.js';
import { prepareMessage } from './validation.js';

export interface MailerOptions {
  readonly transport: MailTransport;
  readonly defaults?: MailDefaults;
  readonly hooks?: MailerLifecycleHooks;
  readonly logger?: Logger;
  readonly clock?: Clock;
  readonly idSource?: IdSource;
}

export class Mailer {
  readonly #transport: MailTransport;
  readonly #defaults?: MailDefaults;
  readonly #hooks?: MailerLifecycleHooks;
  readonly #logger?: Logger;
  readonly #clock: Clock;
  readonly #idSource: IdSource;

  #isClosed = false;
  #isClosing = false;
  #activeSends = 0;
  #closePromise?: Promise<void>;

  constructor(options: MailerOptions) {
    if (!options || typeof options !== 'object') {
      throw new MailConfigurationError('Mailer options must be an object');
    }
    if (
      !options.transport ||
      typeof options.transport !== 'object' ||
      typeof options.transport.send !== 'function'
    ) {
      throw new MailConfigurationError(
        'Mailer configuration invalid: missing required transport object with send() method',
        { path: 'options.transport' },
      );
    }
    this.#transport = options.transport;
    this.#defaults = options.defaults;
    this.#hooks = options.hooks;
    this.#logger = options.logger;
    this.#clock = options.clock ?? new SystemClock();
    this.#idSource = options.idSource ?? new SystemIdSource();
  }

  get isClosed(): boolean {
    return this.#isClosed;
  }

  /**
   * Sends an email message through configured transport.
   */
  async send(message: MailMessage, options?: { signal?: AbortSignal }): Promise<MailResult> {
    if (this.#isClosing || this.#isClosed) {
      throw new MailClosedError('Cannot send email: mailer instance is closed or closing');
    }

    if (options?.signal?.aborted) {
      throw new MailCancelledError(
        'Send operation aborted prior to execution',
        options.signal.reason,
      );
    }

    this.#activeSends++;
    const attemptId = this.#idSource.generateId();
    const startTime = this.#clock.now();

    const context: SendContext = {
      attemptId,
      signal: options?.signal,
      logger: this.#logger,
    };

    let preparedMsg: PreparedMessage | undefined;

    try {
      // 1. Prepare and validate message
      preparedMsg = prepareMessage(message, this.#defaults, this.#transport.capabilities);

      // 2. Trigger onBeforeSend hook
      if (this.#hooks?.onBeforeSend) {
        await this.#hooks.onBeforeSend(preparedMsg, context);
      }

      // Check cancellation post-beforeSend
      if (options?.signal?.aborted) {
        throw new MailCancelledError(
          'Send operation aborted after beforeSend hook',
          options.signal.reason,
        );
      }

      // Safe logging
      try {
        this.#logger?.info('Sending message via transport', {
          attemptId,
          transport: this.#transport.name,
          subject: preparedMsg.subject,
        });
      } catch {
        // Prevent logger exceptions from halting send execution
      }

      // 3. Delegate to transport (exactly once, no automatic retry)
      const transportRes: TransportResult = await this.#transport.send(preparedMsg, context);

      const endTime = this.#clock.now();
      const durationMs = Math.max(0, endTime - startTime);

      // 4. Derive overall result status from recipient outcomes
      const status = deriveResultStatus(transportRes.accepted, transportRes.rejected);

      const result: MailResult = Object.freeze({
        id: transportRes.id || attemptId,
        status,
        transport: this.#transport.name,
        accepted: Object.freeze([...transportRes.accepted]),
        rejected: Object.freeze([...transportRes.rejected]),
        durationMs,
        provider: transportRes.provider,
      });

      // 5. Trigger onAfterSend hook
      if (this.#hooks?.onAfterSend) {
        await this.#hooks.onAfterSend(result, preparedMsg, context);
      }

      return result;
    } catch (err: unknown) {
      const error = normalizeError(err);

      if (this.#hooks?.onError) {
        try {
          await this.#hooks.onError(error, preparedMsg, context);
        } catch {
          // Prevent hook errors from overwriting primary send error
        }
      }

      throw error;
    } finally {
      this.#activeSends--;
    }
  }

  /**
   * Gracefully shuts down mailer and underlying transport.
   * Rejects any new send calls immediately.
   */
  async close(): Promise<void> {
    if (this.#isClosed) {
      return;
    }
    if (this.#closePromise) {
      return this.#closePromise;
    }

    this.#isClosing = true;

    this.#closePromise = (async () => {
      try {
        // Wait for active sends to drain
        while (this.#activeSends > 0) {
          await new Promise((resolve) => setTimeout(resolve, 10));
        }

        if (this.#transport.close) {
          await this.#transport.close();
        }
      } finally {
        this.#isClosed = true;
        this.#isClosing = false;
      }
    })();

    return this.#closePromise;
  }
}

/**
 * Creates a Mailer instance with provided configuration.
 */
export function createMailer(options: MailerOptions): Mailer {
  return new Mailer(options);
}

/**
 * Derives overall status from recipient outcomes.
 */
function deriveResultStatus(
  accepted: readonly RecipientOutcome[],
  rejected: readonly RecipientOutcome[],
): MailResultStatus {
  if (accepted.length > 0 && rejected.length === 0) {
    return 'accepted';
  }
  if (accepted.length > 0 && rejected.length > 0) {
    return 'partially-accepted';
  }
  if (accepted.length === 0 && rejected.some((r) => r.status === 'deferred')) {
    return 'deferred';
  }
  return 'accepted';
}

/**
 * Wraps arbitrary thrown errors into a MailError subclass.
 */
function normalizeError(err: unknown): Error {
  if (err instanceof MailError) {
    return err;
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return new MailCancelledError(err.message, err);
    }
    return err;
  }
  return new Error(`Unknown transport error: ${String(err)}`);
}
