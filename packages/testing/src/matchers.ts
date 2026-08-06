import type { Address, PreparedMessage } from '@project-relay/core';
import type { Inbox } from './inbox.js';

export interface MatchCriteria {
  readonly to?: string;
  readonly subject?: string;
  readonly text?: string;
  readonly html?: string;
}

/**
 * Checks if an inbox contains a message matching criteria.
 */
export function inboxHasMessage(inbox: Inbox, criteria: MatchCriteria): boolean {
  return inbox.all().some((msg: PreparedMessage) => {
    if (
      criteria.to &&
      !msg.to.some((a: Address) => a.address.toLowerCase() === criteria.to?.toLowerCase())
    ) {
      return false;
    }
    if (criteria.subject && msg.subject !== criteria.subject) {
      return false;
    }
    if (criteria.text && msg.text !== criteria.text) {
      return false;
    }
    if (criteria.html && msg.html !== criteria.html) {
      return false;
    }
    return true;
  });
}
