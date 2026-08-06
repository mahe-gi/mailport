import { randomUUID } from 'node:crypto';

/**
 * Unique identifier generator abstraction.
 */
export interface IdSource {
  generateId(): string;
}

/**
 * System ID generator using Node.js crypto.randomUUID.
 */
export class SystemIdSource implements IdSource {
  generateId(): string {
    return randomUUID();
  }
}
