import type { Address, PreparedMessage } from '@project-relay/core';

/**
 * Inspection interface for messages captured by `InMemoryTransport`.
 * Does not expose internal arrays directly for mutation.
 */
export interface Inbox {
  /**
   * Returns a shallow-frozen copy of all sent messages in chronological order.
   */
  all(): readonly PreparedMessage[];

  /**
   * Returns the most recently sent message, or undefined if inbox is empty.
   */
  latest(): PreparedMessage | undefined;

  /**
   * Returns total count of sent messages.
   */
  readonly count: number;

  /**
   * Clears all stored messages from the inbox.
   */
  clear(): void;

  /**
   * Returns all messages matching target recipient address.
   */
  messagesTo(address: string): readonly PreparedMessage[];

  /**
   * Returns all messages matching target subject string.
   */
  messagesWithSubject(subject: string): readonly PreparedMessage[];
}

/**
 * Implementation of Inbox interface for InMemoryTransport.
 */
export class InMemoryInbox implements Inbox {
  readonly #messages: PreparedMessage[] = [];

  /**
   * @internal Used by InMemoryTransport to store messages.
   */
  add(message: PreparedMessage): void {
    this.#messages.push(message);
  }

  all(): readonly PreparedMessage[] {
    return Object.freeze([...this.#messages]);
  }

  latest(): PreparedMessage | undefined {
    return this.#messages[this.#messages.length - 1];
  }

  get count(): number {
    return this.#messages.length;
  }

  clear(): void {
    this.#messages.length = 0;
  }

  messagesTo(address: string): readonly PreparedMessage[] {
    const target = address.toLowerCase().trim();
    const matched = this.#messages.filter(
      (msg) =>
        msg.to.some((a: Address) => a.address.toLowerCase() === target) ||
        msg.cc.some((a: Address) => a.address.toLowerCase() === target) ||
        msg.bcc.some((a: Address) => a.address.toLowerCase() === target),
    );
    return Object.freeze(matched);
  }

  messagesWithSubject(subject: string): readonly PreparedMessage[] {
    const matched = this.#messages.filter((msg) => msg.subject === subject);
    return Object.freeze(matched);
  }
}
