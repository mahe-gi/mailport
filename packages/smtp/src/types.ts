/**
 * Supported TLS operating modes for SMTP connections.
 * - 'implicit': Connect via TLS immediately (default port 465).
 * - 'starttls': Connect via TCP, require STARTTLS capability, upgrade to TLS (default port 587).
 * - 'none': Connect via plaintext TCP without TLS upgrade (default port 25).
 */
export type SmtpTlsMode = 'implicit' | 'starttls' | 'none';

/**
 * SASL authentication options.
 */
export interface SmtpAuthOptions {
  readonly user: string;
  readonly pass: string;
  readonly method?: 'auto' | 'plain' | 'login';
}

/**
 * Socket and operation timeout configurations in milliseconds.
 */
export interface SmtpTimeoutOptions {
  readonly connectionMs?: number;
  readonly greetingMs?: number;
  readonly commandMs?: number;
  readonly overallMs?: number;
}

/**
 * Configuration options for `SmtpTransport`.
 */
export interface SmtpTransportOptions {
  readonly host: string;
  readonly port?: number;
  readonly tls?: SmtpTlsMode;
  readonly clientHostname?: string;
  readonly auth?: SmtpAuthOptions;
  readonly timeouts?: SmtpTimeoutOptions;
  readonly ca?: string | Buffer | (string | Buffer)[];
}

/**
 * SMTP provider-specific details returned in `TransportResult.provider`.
 */
export interface SmtpProviderDetails {
  readonly smtpResponse: string;
  readonly enhancedCode?: string;
}

/**
 * Internal capability map parsed from EHLO response.
 */
export interface SmtpCapabilities {
  readonly starttls: boolean;
  readonly authMechanisms: readonly string[];
  readonly size?: number;
  readonly helomode: 'ehlo' | 'helo';
}

/**
 * Parsed multi-line or single-line SMTP response object.
 */
export interface SmtpResponse {
  readonly code: number;
  readonly enhancedCode?: string;
  readonly lines: readonly string[];
  readonly message: string;
}

/**
 * Internal delivery phase tracker for failure classification.
 */
export type SmtpDeliveryPhase =
  | 'connecting'
  | 'greeted'
  | 'authenticated'
  | 'envelope-started'
  | 'recipients-selected'
  | 'data-command-accepted'
  | 'body-streaming'
  | 'terminator-writing'
  | 'awaiting-final-reply'
  | 'accepted';
