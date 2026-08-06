/**
 * Monotonic clock abstraction for deterministic time measurement.
 */
export interface Clock {
  /**
   * Returns current high-resolution time in milliseconds.
   */
  now(): number;
  /**
   * Returns current Date object.
   */
  date(): Date;
}

/**
 * System clock implementation using Node.js performance and Date APIs.
 */
export class SystemClock implements Clock {
  now(): number {
    return performance.now();
  }

  date(): Date {
    return new Date();
  }
}
