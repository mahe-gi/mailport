import {
  MailAuthError,
  MailCancelledError,
  MailConnectionError,
  MailRateLimitError,
  MailUncertainError,
  SystemClock,
  SystemIdSource,
} from '@mailport/core';
import type {
  Address,
  Clock,
  IdSource,
  MailTransport,
  PreparedMessage,
  RecipientOutcome,
  SendContext,
  TransportCapabilities,
  TransportResult,
} from '@mailport/core';
import { InMemoryInbox } from './inbox.js';
import type { Inbox } from './inbox.js';

export type SimulatedOutcome =
  | { type: 'success' }
  | { type: 'error'; error: Error }
  | { type: 'rate-limit'; retryAfter: Date }
  | { type: 'auth-failure' }
  | { type: 'connection-failure' }
  | { type: 'uncertain' }
  | { type: 'partial'; rejectedAddresses: readonly string[] };

export interface InMemoryTransportOptions {
  readonly clock?: Clock;
  readonly idSource?: IdSource;
  readonly outcome?: SimulatedOutcome;
}

export class InMemoryTransport implements MailTransport {
  readonly name = 'in-memory';
  readonly capabilities: Readonly<TransportCapabilities> = Object.freeze({
    unicode: true,
    attachments: true,
    inlineAttachments: true,
    htmlBody: true,
    customHeaders: true,
  });

  readonly #inbox = new InMemoryInbox();
  readonly #clock: Clock;
  readonly #idSource: IdSource;
  #simulatedOutcome: SimulatedOutcome;

  constructor(options?: InMemoryTransportOptions) {
    this.#clock = options?.clock ?? new SystemClock();
    this.#idSource = options?.idSource ?? new SystemIdSource();
    this.#simulatedOutcome = options?.outcome ?? { type: 'success' };
  }

  get inbox(): Inbox {
    return this.#inbox;
  }

  get clock(): Clock {
    return this.#clock;
  }

  setSimulatedOutcome(outcome: SimulatedOutcome): void {
    this.#simulatedOutcome = outcome;
  }

  async send(message: PreparedMessage, context: SendContext): Promise<TransportResult> {
    if (context.signal?.aborted) {
      throw new MailCancelledError(
        'Operation cancelled before transport processing',
        context.signal.reason,
      );
    }

    const outcome = this.#simulatedOutcome;

    switch (outcome.type) {
      case 'error':
        throw outcome.error;
      case 'rate-limit':
        throw new MailRateLimitError('Rate limit exceeded (simulated)', outcome.retryAfter);
      case 'auth-failure':
        throw new MailAuthError('Authentication failed (simulated)');
      case 'connection-failure':
        throw new MailConnectionError('Connection refused (simulated)');
      case 'uncertain':
        throw new MailUncertainError('Network connection lost after transmission (simulated)');
      case 'partial': {
        const rejectedSet = new Set(outcome.rejectedAddresses.map((a) => a.toLowerCase()));
        const accepted: RecipientOutcome[] = [];
        const rejected: RecipientOutcome[] = [];

        for (const recipient of message.to) {
          if (rejectedSet.has(recipient.address.toLowerCase())) {
            rejected.push({
              address: recipient.address,
              status: 'rejected',
              code: '550',
              message: 'Recipient address rejected (simulated)',
            });
          } else {
            accepted.push({
              address: recipient.address,
              status: 'accepted',
            });
          }
        }

        const status =
          accepted.length > 0
            ? rejected.length > 0
              ? 'partially-accepted'
              : 'accepted'
            : 'rejected';

        this.#inbox.add(message);
        return {
          id: this.#idSource.generateId(),
          status,
          accepted: Object.freeze(accepted),
          rejected: Object.freeze(rejected),
        };
      }
      case 'success':
      default: {
        const accepted: RecipientOutcome[] = message.to.map((r: Address) => ({
          address: r.address,
          status: 'accepted',
        }));

        this.#inbox.add(message);
        return {
          id: this.#idSource.generateId(),
          status: 'accepted',
          accepted: Object.freeze(accepted),
          rejected: Object.freeze([]),
        };
      }
    }
  }

  async close(): Promise<void> {
    // No-op for in-memory transport
  }
}
