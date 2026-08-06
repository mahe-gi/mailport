/**
 * Core type definitions for Project Relay email SDK.
 */

/**
 * Address represented as a name and an email address.
 */
export interface Address {
  readonly name?: string;
  readonly address: string;
}

/**
 * Flexible input format for email addresses.
 * Accepts "Name <email@example.com>", "email@example.com", or an Address object.
 */
export type AddressInput = string | Address;

/**
 * Outcome for an individual recipient.
 */
export interface RecipientOutcome {
  readonly address: string;
  readonly status: 'accepted' | 'rejected' | 'deferred';
  readonly code?: string;
  readonly message?: string;
}

/**
 * Attachment defined by buffer content.
 */
export interface BufferAttachment {
  readonly type: 'buffer';
  readonly filename: string;
  readonly content: Uint8Array;
  readonly contentType?: string;
  readonly contentId?: string;
  readonly disposition?: 'attachment' | 'inline';
}

/**
 * Attachment defined by local filesystem path.
 */
export interface PathAttachment {
  readonly type: 'path';
  readonly filename: string;
  readonly path: string;
  readonly contentType?: string;
  readonly contentId?: string;
  readonly disposition?: 'attachment' | 'inline';
}

/**
 * Attachment defined by a readable stream handle.
 */
export interface StreamAttachment {
  readonly type: 'stream';
  readonly filename: string;
  readonly stream: AsyncIterable<Uint8Array>;
  readonly contentType?: string;
  readonly contentId?: string;
  readonly disposition?: 'attachment' | 'inline';
}

/**
 * Discriminated union of supported attachment sources.
 */
export type Attachment = BufferAttachment | PathAttachment | StreamAttachment;

/**
 * Alternative body content (e.g., calendar invite, text/plain fallback).
 */
export interface AlternativeBody {
  readonly contentType: string;
  readonly content: string | Uint8Array;
}

/**
 * Separate SMTP envelope abstraction for explicit routing.
 */
export interface MailEnvelope {
  readonly from: string;
  readonly to: readonly string[];
}

/**
 * Input message provided by caller to `mailer.send()`.
 */
export interface MailMessage {
  readonly from?: AddressInput;
  readonly to: AddressInput | readonly AddressInput[];
  readonly cc?: AddressInput | readonly AddressInput[];
  readonly bcc?: AddressInput | readonly AddressInput[];
  readonly replyTo?: AddressInput | readonly AddressInput[];
  readonly subject: string;
  readonly text?: string;
  readonly html?: string;
  readonly alternatives?: readonly AlternativeBody[];
  readonly headers?: Readonly<Record<string, string>>;
  readonly attachments?: readonly Attachment[];
  readonly envelope?: MailEnvelope;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly messageId?: string;
}

/**
 * Validated, normalized, immutable message prepared for transport delivery.
 */
export interface PreparedMessage {
  readonly from: Address;
  readonly to: readonly Address[];
  readonly cc: readonly Address[];
  readonly bcc: readonly Address[];
  readonly replyTo: readonly Address[];
  readonly subject: string;
  readonly text?: string;
  readonly html?: string;
  readonly alternatives: readonly AlternativeBody[];
  readonly headers: Readonly<Record<string, string>>;
  readonly attachments: readonly Attachment[];
  readonly envelope?: MailEnvelope;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly messageId?: string;
}

/**
 * Default options applied to messages when unspecified.
 */
export interface MailDefaults {
  readonly from?: AddressInput;
  readonly replyTo?: AddressInput | readonly AddressInput[];
  readonly headers?: Readonly<Record<string, string>>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

/**
 * Overall status of a mail send result.
 */
export type MailResultStatus = 'accepted' | 'partially-accepted' | 'deferred';

/**
 * Result object returned after a send attempt.
 */
export interface MailResult<TProviderDetails = unknown> {
  readonly id: string;
  readonly status: MailResultStatus;
  readonly transport: string;
  readonly accepted: readonly RecipientOutcome[];
  readonly rejected: readonly RecipientOutcome[];
  readonly durationMs: number;
  readonly provider?: TProviderDetails;
}

/**
 * Delivery state classification for error tracking.
 */
export type DeliveryState = 'not-sent' | 'rejected' | 'uncertain';

/**
 * Error category classification.
 */
export type ErrorCategory =
  | 'configuration'
  | 'authentication'
  | 'authorization'
  | 'validation'
  | 'connection'
  | 'tls'
  | 'protocol'
  | 'rate-limit'
  | 'provider'
  | 'content'
  | 'cancelled'
  | 'uncertain';

/**
 * Serializable error representation.
 */
export interface MailErrorShape {
  readonly name: string;
  readonly code: string;
  readonly category: ErrorCategory;
  readonly retryable: boolean;
  readonly deliveryState: DeliveryState;
  readonly retryAfter?: Date;
  readonly cause?: unknown;
  readonly details?: Readonly<Record<string, unknown>>;
}

/**
 * Machine-readable capabilities declared by transports.
 */
export interface TransportCapabilities {
  readonly unicode: boolean;
  readonly attachments: boolean;
  readonly inlineAttachments: boolean;
  readonly htmlBody: boolean;
  readonly customHeaders: boolean;
  readonly maxRecipients?: number;
  readonly maxAttachmentCount?: number;
  readonly maxAttachmentSize?: number;
  readonly maxHeaderSize?: number;
}

/**
 * Structured logger interface for non-leaking operational logging.
 */
export interface Logger {
  debug(message: string, details?: Readonly<Record<string, unknown>>): void;
  info(message: string, details?: Readonly<Record<string, unknown>>): void;
  warn(message: string, details?: Readonly<Record<string, unknown>>): void;
  error(message: string, details?: Readonly<Record<string, unknown>>): void;
}

/**
 * Context passed to `MailTransport.send()`.
 */
export interface SendContext {
  readonly attemptId: string;
  readonly signal?: AbortSignal;
  readonly logger?: Logger;
}

/**
 * Output returned by a transport to the mailer engine.
 */
export interface TransportResult<TRaw = unknown> {
  readonly id: string;
  readonly accepted: readonly RecipientOutcome[];
  readonly rejected: readonly RecipientOutcome[];
  readonly provider?: TRaw;
}

/**
 * Contract for all Project Relay transports.
 */
export interface MailTransport<TRaw = unknown> {
  readonly name: string;
  readonly capabilities: Readonly<TransportCapabilities>;
  validate?(): Promise<void>;
  send(message: PreparedMessage, context: SendContext): Promise<TransportResult<TRaw>>;
  close?(): Promise<void>;
}

/**
 * Lifecycle hook callback definitions.
 */
export interface MailerLifecycleHooks {
  readonly onBeforeSend?: (message: PreparedMessage, context: SendContext) => void | Promise<void>;
  readonly onAfterSend?: (
    result: MailResult,
    message: PreparedMessage,
    context: SendContext,
  ) => void | Promise<void>;
  readonly onError?: (
    error: Error,
    message: PreparedMessage | undefined,
    context: SendContext,
  ) => void | Promise<void>;
}
