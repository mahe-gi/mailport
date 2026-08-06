import type { Clock, IdSource } from '@project-relay/core';

/**
 * Interface for generating unique, legal multipart boundary strings.
 */
export interface BoundarySource {
  next(purpose?: string): string;
}

/**
 * Options for configuring MIME message generation.
 */
export interface MimeGenerationOptions {
  readonly signal?: AbortSignal;
  readonly clock?: Clock;
  readonly boundarySource?: BoundarySource;
  readonly messageIdSource?: IdSource;
}

/**
 * Deterministic boundary generator implementation for reproducible tests.
 */
export class DeterministicBoundarySource implements BoundarySource {
  readonly #prefix: string;
  #counter = 0;

  constructor(prefix = 'RelayBoundary') {
    this.#prefix = prefix;
  }

  next(purpose = 'part'): string {
    this.#counter++;
    return `=_NextPart_${this.#prefix}_${purpose}_${this.#counter}`;
  }
}

/**
 * Default production boundary generator using secure crypto random bytes.
 */
export class SystemBoundarySource implements BoundarySource {
  next(purpose = 'part'): string {
    const randomHex = Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `=_Relay_${purpose}_${randomHex}`;
  }
}
