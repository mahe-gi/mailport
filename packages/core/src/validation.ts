import { MailValidationError } from './errors.js';
import type {
  Address,
  AddressInput,
  Attachment,
  MailDefaults,
  MailMessage,
  PreparedMessage,
  TransportCapabilities,
} from './types.js';

/**
 * Checks string for CR or LF characters to prevent header injection.
 */
function assertNoCrlf(value: string, fieldName: string): void {
  if (/[\r\n]/.test(value)) {
    throw new MailValidationError(
      `CR/LF injection detected in ${fieldName}: header values must not contain line breaks`,
      { fieldName },
    );
  }
}

/**
 * Validates and normalizes an email address input.
 * Supports a clearly documented safe subset:
 * - "email@example.com"
 * - "Display Name <email@example.com>"
 * - { name: "Display Name", address: "email@example.com" }
 */
export function parseAddress(input: AddressInput, fieldName = 'address'): Address {
  if (typeof input === 'object' && input !== null) {
    if (!input.address || typeof input.address !== 'string') {
      throw new MailValidationError(
        `Invalid address object in ${fieldName}: missing address string`,
        {
          fieldName,
          input,
        },
      );
    }
    assertNoCrlf(input.address, `${fieldName}.address`);
    if (input.name !== undefined) {
      assertNoCrlf(input.name, `${fieldName}.name`);
    }
    const cleanAddress = input.address.trim();
    validateEmailFormat(cleanAddress, fieldName);
    return Object.freeze({
      name: input.name?.trim(),
      address: cleanAddress,
    });
  }

  if (typeof input !== 'string' || input.trim() === '') {
    throw new MailValidationError(
      `Invalid address input in ${fieldName}: must be a non-empty string or Address object`,
      {
        fieldName,
      },
    );
  }

  assertNoCrlf(input, fieldName);
  const trimmed = input.trim();

  // Pattern: "Display Name <email@domain>"
  const angleMatch = /^([^<]+)<([^>]+)>$/.exec(trimmed);
  if (angleMatch && angleMatch[1] && angleMatch[2]) {
    const name = angleMatch[1].trim();
    const address = angleMatch[2].trim();
    validateEmailFormat(address, fieldName);
    return Object.freeze({ name, address });
  }

  // Pure email address
  validateEmailFormat(trimmed, fieldName);
  return Object.freeze({ address: trimmed });
}

/**
 * Conservative email address format validation.
 * Rejects whitespace, control chars, missing @, missing domain, or double @.
 */
function validateEmailFormat(email: string, fieldName: string): void {
  if (!email.includes('@')) {
    throw new MailValidationError(
      `Invalid email format in ${fieldName}: missing '@' symbol in address '${email}'`,
      {
        fieldName,
        email,
      },
    );
  }

  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new MailValidationError(
      `Invalid email format in ${fieldName}: multiple '@' symbols or empty local/domain part in '${email}'`,
      {
        fieldName,
        email,
      },
    );
  }

  const [local, domain] = parts;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    throw new MailValidationError(
      `Invalid email format in ${fieldName}: invalid local-part dots in '${email}'`,
      {
        fieldName,
        email,
      },
    );
  }

  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    throw new MailValidationError(
      `Invalid email format in ${fieldName}: domain must contain at least one dot and valid segments in '${email}'`,
      {
        fieldName,
        email,
      },
    );
  }
}

/**
 * Normalizes one or many address inputs into an immutable array of Address objects.
 */
export function normalizeAddresses(
  input: AddressInput | readonly AddressInput[] | undefined,
  fieldName: string,
): readonly Address[] {
  if (input === undefined) {
    return Object.freeze([]);
  }
  const array = Array.isArray(input) ? input : [input];
  return Object.freeze(array.map((item) => parseAddress(item, fieldName)));
}

/**
 * Merges caller message with defaults, validates fields, and creates a PreparedMessage.
 * Does NOT deep-clone streams or binary buffers. Uses shallow structural copies.
 */
export function prepareMessage(
  message: MailMessage,
  defaults?: MailDefaults,
  capabilities?: TransportCapabilities,
): PreparedMessage {
  if (!message || typeof message !== 'object') {
    throw new MailValidationError('Message must be an object');
  }

  // Subject validation
  if (typeof message.subject !== 'string') {
    throw new MailValidationError('Message subject is required and must be a string');
  }
  assertNoCrlf(message.subject, 'subject');

  // Resolve sender (message.from overrides defaults.from)
  const rawFrom = message.from ?? defaults?.from;
  if (!rawFrom) {
    throw new MailValidationError(
      'Message must have a "from" sender address (specified in message or mailer defaults)',
    );
  }
  const from = parseAddress(rawFrom, 'from');

  // Resolve recipients
  const to = normalizeAddresses(message.to, 'to');
  if (to.length === 0) {
    throw new MailValidationError('Message must specify at least one recipient in "to"');
  }

  const cc = normalizeAddresses(message.cc, 'cc');
  const bcc = normalizeAddresses(message.bcc, 'bcc');

  // Resolve replyTo
  const rawReplyTo = message.replyTo ?? defaults?.replyTo;
  const replyTo = normalizeAddresses(rawReplyTo, 'replyTo');

  // Headers (merge defaults with message headers, message wins)
  const combinedHeaders: Record<string, string> = {};
  if (defaults?.headers) {
    for (const [key, value] of Object.entries(defaults.headers)) {
      assertNoCrlf(key, `defaults.headers key '${key}'`);
      assertNoCrlf(value, `defaults.headers value for '${key}'`);
      combinedHeaders[key] = value;
    }
  }
  if (message.headers) {
    for (const [key, value] of Object.entries(message.headers)) {
      assertNoCrlf(key, `headers key '${key}'`);
      assertNoCrlf(value, `headers value for '${key}'`);
      combinedHeaders[key] = value;
    }
  }

  // Metadata
  const combinedMetadata: Record<string, unknown> = {
    ...defaults?.metadata,
    ...message.metadata,
  };

  // Content validation
  if (
    !message.text &&
    !message.html &&
    (!message.alternatives || message.alternatives.length === 0)
  ) {
    throw new MailValidationError(
      'Message must contain at least text, html, or alternative content',
    );
  }

  // Attachments shallow copy
  const attachments: Attachment[] = [];
  if (message.attachments) {
    for (const att of message.attachments) {
      if (!att || typeof att !== 'object' || !att.filename || !att.type) {
        throw new MailValidationError('Invalid attachment object: must specify filename and type');
      }
      assertNoCrlf(att.filename, 'attachment.filename');
      attachments.push(att);
    }
  }

  // Enforce capability limits if specified (partial MSG-10)
  if (capabilities) {
    const totalRecipients = to.length + cc.length + bcc.length;
    if (capabilities.maxRecipients !== undefined && totalRecipients > capabilities.maxRecipients) {
      throw new MailValidationError(
        `Recipient count (${totalRecipients}) exceeds transport maximum limit (${capabilities.maxRecipients})`,
      );
    }
    if (
      capabilities.maxAttachmentCount !== undefined &&
      attachments.length > capabilities.maxAttachmentCount
    ) {
      throw new MailValidationError(
        `Attachment count (${attachments.length}) exceeds transport maximum limit (${capabilities.maxAttachmentCount})`,
      );
    }
    if (!capabilities.htmlBody && message.html) {
      throw new MailValidationError('Transport does not support HTML bodies');
    }
    if (!capabilities.attachments && attachments.length > 0) {
      throw new MailValidationError('Transport does not support attachments');
    }
  }

  return Object.freeze({
    from,
    to,
    cc,
    bcc,
    replyTo,
    subject: message.subject,
    text: message.text,
    html: message.html,
    alternatives: Object.freeze(message.alternatives ? [...message.alternatives] : []),
    headers: Object.freeze(combinedHeaders),
    attachments: Object.freeze(attachments),
    envelope: message.envelope ? Object.freeze({ ...message.envelope }) : undefined,
    metadata: Object.freeze(combinedMetadata),
    messageId: message.messageId,
  });
}
