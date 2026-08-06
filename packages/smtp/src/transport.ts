import { MailConfigurationError, MailProviderError, MailRateLimitError } from '@mailport/core';
import type {
  MailTransport,
  PreparedMessage,
  RecipientOutcome,
  SendContext,
  TransportCapabilities,
  TransportResult,
} from '@mailport/core';
import { createMimeMessage } from '@mailport/mime';
import { SmtpConnection } from './connection.js';
import type { SmtpProviderDetails, SmtpResponse, SmtpTransportOptions } from './types.js';

export class SmtpTransport implements MailTransport<SmtpProviderDetails> {
  readonly name = 'smtp';
  readonly capabilities: Readonly<TransportCapabilities> = {
    unicode: true,
    attachments: true,
    inlineAttachments: true,
    htmlBody: true,
    customHeaders: true,
  };

  readonly #options: SmtpTransportOptions;

  constructor(options: SmtpTransportOptions) {
    if (!options || typeof options !== 'object') {
      throw new MailConfigurationError('SmtpTransport options must be an object');
    }
    if (!options.host || typeof options.host !== 'string') {
      throw new MailConfigurationError('SmtpTransport requires a non-empty string host option');
    }
    this.#options = options;
  }

  async validate(): Promise<void> {
    const connection = new SmtpConnection(this.#options);
    try {
      await connection.connect();
      await connection.upgradeTls();
      await connection.authenticate();
      await connection.quit();
    } catch (err) {
      connection.close();
      throw err;
    }
  }

  async send(
    message: PreparedMessage,
    context: SendContext,
  ): Promise<TransportResult<SmtpProviderDetails>> {
    const connection = new SmtpConnection(this.#options);

    try {
      await connection.connect(context);
      await connection.upgradeTls(context);
      await connection.authenticate(context);

      // Envelope sender
      const fromAddress = message.envelope?.from ?? message.from.address;
      const mailFromResponse = await connection.mailFrom(fromAddress, context);
      if (mailFromResponse.code !== 250) {
        throw new MailProviderError(
          `SMTP sender address rejected (${mailFromResponse.code}): ${mailFromResponse.message}`,
          false,
          'not-sent',
          { code: mailFromResponse.code, fromAddress },
        );
      }

      // Envelope recipients
      const recipients = message.envelope?.to ?? [
        ...message.to.map((a) => a.address),
        ...message.cc.map((a) => a.address),
        ...message.bcc.map((a) => a.address),
      ];

      if (recipients.length === 0) {
        throw new MailConfigurationError('No valid recipients provided in message envelope');
      }

      const acceptedOutcomes: RecipientOutcome[] = [];
      const rejectedOutcomes: RecipientOutcome[] = [];

      for (const address of recipients) {
        const rcptResponse = await connection.rcptTo(address, context);
        const outcome = parseRecipientOutcome(address, rcptResponse);

        if (outcome.status === 'accepted') {
          acceptedOutcomes.push(outcome);
        } else {
          rejectedOutcomes.push(outcome);
        }
      }

      // If zero recipients were accepted, do not send DATA
      if (acceptedOutcomes.length === 0) {
        await connection.quit(context);
        throw new MailProviderError(
          'All recipient addresses were rejected by the SMTP server',
          rejectedOutcomes.some((r) => r.status === 'deferred'),
          'rejected',
          { rejectedRecipients: rejectedOutcomes },
        );
      }

      // Send DATA command
      const dataResponse = await connection.data(context);
      if (dataResponse.code !== 354) {
        await connection.quit(context);
        throw new MailProviderError(
          `SMTP DATA command rejected (${dataResponse.code}): ${dataResponse.message}`,
          dataResponse.code >= 400 && dataResponse.code < 500,
          'not-sent',
          { code: dataResponse.code },
        );
      }

      // Stream MIME body directly to socket
      const mimeStream = createMimeMessage(message);
      const finalResponse = await connection.streamBody(mimeStream, context);

      if (finalResponse.code !== 250) {
        await connection.quit(context);
        const isTransient = finalResponse.code >= 400 && finalResponse.code < 500;
        if (isTransient) {
          throw new MailRateLimitError(
            `SMTP server temporary failure after message body (${finalResponse.code}): ${finalResponse.message}`,
          );
        }
        throw new MailProviderError(
          `SMTP server rejected message body (${finalResponse.code}): ${finalResponse.message}`,
          false,
          'rejected',
          { code: finalResponse.code },
        );
      }

      await connection.quit(context);

      const providerDetails: SmtpProviderDetails = {
        smtpResponse: finalResponse.message,
        enhancedCode: finalResponse.enhancedCode,
      };

      return {
        id: message.messageId ?? context.attemptId,
        accepted: acceptedOutcomes,
        rejected: rejectedOutcomes,
        provider: providerDetails,
      };
    } catch (err) {
      connection.close();
      throw err;
    }
  }

  async close(): Promise<void> {
    // Single-connection model: no persistent connection pool to drain
  }
}

/**
 * Factory helper for constructing an SmtpTransport instance.
 */
export function smtp(options: SmtpTransportOptions): SmtpTransport {
  return new SmtpTransport(options);
}

function parseRecipientOutcome(address: string, response: SmtpResponse): RecipientOutcome {
  if (response.code >= 200 && response.code < 300) {
    return {
      address,
      status: 'accepted',
      code: String(response.code),
      message: response.message,
    };
  }

  if (response.code >= 400 && response.code < 500) {
    return {
      address,
      status: 'deferred',
      code: String(response.code),
      message: response.message,
    };
  }

  return {
    address,
    status: 'rejected',
    code: String(response.code),
    message: response.message,
  };
}
