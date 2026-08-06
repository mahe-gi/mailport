import { connect as netConnect, isIP, type Socket } from 'node:net';
import { hostname as osHostname } from 'node:os';
import { connect as tlsConnect, type TLSSocket } from 'node:tls';
import {
  MailAuthError,
  MailCancelledError,
  MailConnectionError,
  MailError,
  MailTlsError,
  MailUncertainError,
} from '@mailport/core';
import type { SendContext } from '@mailport/core';
import { buildAuthLoginValue, buildAuthPlainPayload, selectAuthMethod } from './auth.js';
import { SmtpDotStuffer } from './dot-stuffer.js';
import { SmtpResponseParser } from './response-parser.js';
import type {
  SmtpCapabilities,
  SmtpDeliveryPhase,
  SmtpResponse,
  SmtpTransportOptions,
} from './types.js';

export interface SmtpCommandResult {
  readonly response: SmtpResponse;
  readonly command: string;
}

/**
 * Manages a single SMTP connection lifecycle per message send.
 */
export class SmtpConnection {
  readonly #options: SmtpTransportOptions;
  readonly #parser = new SmtpResponseParser();

  #socket: Socket | TLSSocket | null = null;
  #phase: SmtpDeliveryPhase = 'connecting';
  #capabilities: SmtpCapabilities = { starttls: false, authMechanisms: [], helomode: 'ehlo' };

  constructor(options: SmtpTransportOptions) {
    this.#options = options;
  }

  get phase(): SmtpDeliveryPhase {
    return this.#phase;
  }

  /**
   * Connects to the SMTP server (TCP or Implicit TLS), waits for 220 banner, and performs EHLO/HELO.
   */
  async connect(context?: SendContext): Promise<SmtpResponse> {
    this.#checkCancelled(context);
    const host = this.#options.host;
    const tlsMode = this.#options.tls ?? 'starttls';
    const port =
      this.#options.port ?? (tlsMode === 'implicit' ? 465 : tlsMode === 'none' ? 25 : 587);
    const connectionTimeout = this.#options.timeouts?.connectionMs ?? 10000;
    const greetingTimeout = this.#options.timeouts?.greetingMs ?? 10000;

    this.#phase = 'connecting';

    try {
      if (tlsMode === 'implicit') {
        this.#socket = tlsConnect({
          host,
          port,
          servername: isIP(host) ? undefined : host,
          ca: this.#options.ca,
          timeout: connectionTimeout,
        });
      } else {
        this.#socket = netConnect({
          host,
          port,
          timeout: connectionTimeout,
        });
      }

      await this.#waitForSocketConnect(connectionTimeout);

      this.#phase = 'greeted';
      const greetingResponse = await this.#readResponse(greetingTimeout, context);

      if (greetingResponse.code !== 220) {
        throw new MailConnectionError(
          `Invalid SMTP greeting from server: ${greetingResponse.code} ${greetingResponse.message}`,
          { response: greetingResponse },
        );
      }

      await this.#handshake(context);
      return greetingResponse;
    } catch (err) {
      this.#destroySocket();
      throw this.#normalizeError(err, 'Failed to connect to SMTP server');
    }
  }

  /**
   * Upgrades active plaintext connection to TLS via STARTTLS command if in 'starttls' mode.
   */
  async upgradeTls(context?: SendContext): Promise<void> {
    const tlsMode = this.#options.tls ?? 'starttls';
    if (tlsMode !== 'starttls') {
      return;
    }

    if (!this.#capabilities.starttls) {
      throw new MailTlsError('STARTTLS requested but not advertised by SMTP server capabilities');
    }

    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;
    const response = await this.sendCommand('STARTTLS', commandTimeout, context);

    if (response.code !== 220) {
      throw new MailTlsError(
        `STARTTLS failed with response: ${response.code} ${response.message}`,
        {
          response,
        },
      );
    }

    const netSocket = this.#socket;
    if (!netSocket) {
      throw new MailConnectionError('Socket disconnected before TLS upgrade');
    }

    // Perform TLS socket upgrade
    await new Promise<void>((resolve, reject) => {
      const host = this.#options.host;
      const tlsSocket = tlsConnect(
        {
          socket: netSocket,
          host,
          servername: isIP(host) ? undefined : host,
          ca: this.#options.ca,
        },
        () => {
          this.#socket = tlsSocket;
          resolve();
        },
      );

      tlsSocket.once('error', (err) => {
        reject(new MailTlsError('TLS socket handshake failed', { host }, err));
      });
    });

    // Mandatory post-TLS EHLO re-handshake
    this.#capabilities = { starttls: false, authMechanisms: [], helomode: 'ehlo' };
    await this.#handshake(context);
  }

  /**
   * Authenticates caller using configured username & password options.
   */
  async authenticate(context?: SendContext): Promise<void> {
    if (!this.#options.auth) {
      return;
    }

    const tlsMode = this.#options.tls ?? 'starttls';
    const isEncrypted =
      tlsMode === 'implicit' ||
      (this.#socket && 'encrypted' in this.#socket && (this.#socket as TLSSocket).encrypted);

    if (!isEncrypted) {
      throw new MailAuthError(
        'SMTP authentication rejected on unencrypted connection. TLS encryption is required.',
      );
    }

    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;
    const authMethod = selectAuthMethod(this.#options.auth, this.#capabilities.authMechanisms);

    if (authMethod === 'PLAIN') {
      const payload = buildAuthPlainPayload(this.#options.auth.user, this.#options.auth.pass);
      const response = await this.#sendRawString(`AUTH PLAIN ${payload}`, commandTimeout, context);
      if (response.code !== 235) {
        throw new MailAuthError(`SMTP AUTH PLAIN failed: ${response.code} ${response.message}`, {
          code: response.code,
        });
      }
    } else if (authMethod === 'LOGIN') {
      const r1 = await this.#sendRawString('AUTH LOGIN', commandTimeout, context);
      if (r1.code !== 334) {
        throw new MailAuthError(`SMTP AUTH LOGIN challenge failed: ${r1.code} ${r1.message}`);
      }

      const userB64 = buildAuthLoginValue(this.#options.auth.user, 'user');
      const r2 = await this.#sendRawString(userB64, commandTimeout, context);
      if (r2.code !== 334) {
        throw new MailAuthError(`SMTP AUTH LOGIN username prompt failed: ${r2.code} ${r2.message}`);
      }

      const passB64 = buildAuthLoginValue(this.#options.auth.pass, 'pass');
      const r3 = await this.#sendRawString(passB64, commandTimeout, context);
      if (r3.code !== 235) {
        throw new MailAuthError(`SMTP AUTH LOGIN credentials rejected: ${r3.code} ${r3.message}`);
      }
    }

    this.#phase = 'authenticated';
  }

  /**
   * Sends MAIL FROM command.
   */
  async mailFrom(fromAddress: string, context?: SendContext): Promise<SmtpResponse> {
    assertNoCrlf(fromAddress, 'from');
    this.#phase = 'envelope-started';
    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;
    return this.sendCommand(`MAIL FROM:<${fromAddress}>`, commandTimeout, context);
  }

  /**
   * Sends RCPT TO command for a single recipient address.
   */
  async rcptTo(recipientAddress: string, context?: SendContext): Promise<SmtpResponse> {
    assertNoCrlf(recipientAddress, 'recipient');
    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;
    return this.sendCommand(`RCPT TO:<${recipientAddress}>`, commandTimeout, context);
  }

  /**
   * Sends DATA command and prepares socket for body streaming.
   */
  async data(context?: SendContext): Promise<SmtpResponse> {
    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;
    const response = await this.sendCommand('DATA', commandTimeout, context);
    if (response.code === 354) {
      this.#phase = 'data-command-accepted';
    }
    return response;
  }

  /**
   * Streams MIME body directly to socket with backpressure handling and dot-stuffing.
   */
  async streamBody(
    mimeStream: AsyncIterable<Uint8Array>,
    context?: SendContext,
  ): Promise<SmtpResponse> {
    this.#phase = 'body-streaming';
    const socket = this.#socket;
    if (!socket || socket.destroyed) {
      throw new MailConnectionError('Socket closed before MIME streaming completed');
    }

    const stuffer = new SmtpDotStuffer();
    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;

    try {
      for await (const chunk of mimeStream) {
        this.#checkCancelled(context);
        const stuffedChunk = stuffer.transform(chunk);
        if (stuffedChunk.length > 0) {
          const canWrite = socket.write(stuffedChunk);
          if (!canWrite) {
            await this.#waitForDrain(socket);
          }
        }
      }

      this.#phase = 'terminator-writing';
      const terminationBytes = stuffer.finalize();
      const canWriteTerminator = socket.write(terminationBytes);
      if (!canWriteTerminator) {
        await this.#waitForDrain(socket);
      }

      this.#phase = 'awaiting-final-reply';
      const finalResponse = await this.#readResponse(commandTimeout, context);
      if (finalResponse.code === 250) {
        this.#phase = 'accepted';
      }
      return finalResponse;
    } catch (err) {
      throw this.#normalizeError(err, 'Error during SMTP DATA streaming');
    }
  }

  /**
   * Sends QUIT command and closes socket cleanly.
   */
  async quit(context?: SendContext): Promise<void> {
    if (!this.#socket || this.#socket.destroyed) {
      return;
    }
    try {
      const commandTimeout = this.#options.timeouts?.commandMs ?? 5000;
      await this.sendCommand('QUIT', commandTimeout, context);
    } catch {
      // Ignore errors on QUIT teardown
    } finally {
      this.#destroySocket();
    }
  }

  /**
   * Sends a string command to the SMTP server.
   */
  async sendCommand(
    command: string,
    timeoutMs = 10000,
    context?: SendContext,
  ): Promise<SmtpResponse> {
    assertNoCrlf(command, 'command');
    return this.#sendRawString(command, timeoutMs, context);
  }

  /**
   * Destroys underlying socket.
   */
  close(): void {
    this.#destroySocket();
  }

  async #sendRawString(
    dataString: string,
    timeoutMs: number,
    context?: SendContext,
  ): Promise<SmtpResponse> {
    this.#checkCancelled(context);
    const socket = this.#socket;
    if (!socket || socket.destroyed) {
      throw new MailConnectionError('Socket is closed or destroyed');
    }

    this.#parser.reset();
    const payload = dataString.endsWith('\r\n') ? dataString : `${dataString}\r\n`;

    return new Promise<SmtpResponse>((resolve, reject) => {
      let timer: NodeJS.Timeout | null = null;

      const cleanup = (): void => {
        if (timer) clearTimeout(timer);
        socket.off('data', onData);
        socket.off('error', onError);
        socket.off('close', onClose);
      };

      const onData = (chunk: Buffer): void => {
        try {
          const response = this.#parser.push(chunk);
          if (response !== null) {
            cleanup();
            resolve(response);
          }
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      const onError = (err: Error): void => {
        cleanup();
        reject(err);
      };

      const onClose = (): void => {
        cleanup();
        reject(
          new MailConnectionError('Socket connection closed unexpectedly during command execution'),
        );
      };

      timer = setTimeout(() => {
        cleanup();
        reject(
          new MailConnectionError(`SMTP command timed out after ${timeoutMs} ms`, {
            command: dataString,
          }),
        );
      }, timeoutMs);

      socket.on('data', onData);
      socket.on('error', onError);
      socket.on('close', onClose);

      socket.write(payload, 'utf-8', (err) => {
        if (err) {
          cleanup();
          reject(err);
        }
      });
    });
  }

  async #handshake(context?: SendContext): Promise<void> {
    const clientHost = this.#options.clientHostname ?? osHostname();
    const commandTimeout = this.#options.timeouts?.commandMs ?? 10000;

    try {
      const ehloResponse = await this.sendCommand(`EHLO ${clientHost}`, commandTimeout, context);
      if (ehloResponse.code === 250) {
        this.#capabilities = parseCapabilities(ehloResponse.lines, 'ehlo');
        return;
      }
    } catch (err) {
      // HELO Fallback if EHLO yields 500/502
      if (err instanceof MailError || (err && typeof err === 'object' && 'code' in err)) {
        const heloResponse = await this.sendCommand(`HELO ${clientHost}`, commandTimeout, context);
        if (heloResponse.code === 250) {
          this.#capabilities = { starttls: false, authMechanisms: [], helomode: 'helo' };
          return;
        }
      }
      throw err;
    }
  }

  async #readResponse(timeoutMs: number, context?: SendContext): Promise<SmtpResponse> {
    this.#checkCancelled(context);
    const socket = this.#socket;
    if (!socket || socket.destroyed) {
      throw new MailConnectionError('Socket connection is not active');
    }

    this.#parser.reset();

    return new Promise<SmtpResponse>((resolve, reject) => {
      let timer: NodeJS.Timeout | null = null;

      const cleanup = (): void => {
        if (timer) clearTimeout(timer);
        socket.off('data', onData);
        socket.off('error', onError);
        socket.off('close', onClose);
      };

      const onData = (chunk: Buffer): void => {
        try {
          const response = this.#parser.push(chunk);
          if (response !== null) {
            cleanup();
            resolve(response);
          }
        } catch (err) {
          cleanup();
          reject(err);
        }
      };

      const onError = (err: Error): void => {
        cleanup();
        reject(err);
      };

      const onClose = (): void => {
        cleanup();
        reject(new MailConnectionError('Socket connection closed before receiving SMTP response'));
      };

      timer = setTimeout(() => {
        cleanup();
        reject(new MailConnectionError(`SMTP response timed out after ${timeoutMs} ms`));
      }, timeoutMs);

      socket.on('data', onData);
      socket.on('error', onError);
      socket.on('close', onClose);
    });
  }

  async #waitForSocketConnect(timeoutMs: number): Promise<void> {
    const socket = this.#socket;
    if (!socket) return;
    if (!socket.connecting) return;

    return new Promise<void>((resolve, reject) => {
      let timer: NodeJS.Timeout | null = null;

      const cleanup = (): void => {
        if (timer) clearTimeout(timer);
        socket.off('connect', onConnect);
        socket.off('secureConnect', onConnect);
        socket.off('error', onError);
      };

      const onConnect = (): void => {
        cleanup();
        resolve();
      };

      const onError = (err: Error): void => {
        cleanup();
        reject(
          new MailConnectionError(
            `Connection to ${this.#options.host}:${this.#options.port ?? 587} failed`,
            { host: this.#options.host },
            err,
          ),
        );
      };

      timer = setTimeout(() => {
        cleanup();
        reject(
          new MailConnectionError(
            `TCP/TLS connection to ${this.#options.host} timed out after ${timeoutMs} ms`,
          ),
        );
      }, timeoutMs);

      socket.once('connect', onConnect);
      socket.once('secureConnect', onConnect);
      socket.once('error', onError);
    });
  }

  async #waitForDrain(socket: Socket | TLSSocket): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const onDrain = (): void => {
        cleanup();
        resolve();
      };
      const onError = (err: Error): void => {
        cleanup();
        reject(err);
      };
      const onClose = (): void => {
        cleanup();
        reject(new MailConnectionError('Socket closed while waiting for drain'));
      };

      const cleanup = (): void => {
        socket.off('drain', onDrain);
        socket.off('error', onError);
        socket.off('close', onClose);
      };

      socket.once('drain', onDrain);
      socket.once('error', onError);
      socket.once('close', onClose);
    });
  }

  #checkCancelled(context?: SendContext): void {
    if (context?.signal?.aborted) {
      this.#destroySocket();
      const reason = context.signal.reason
        ? String(context.signal.reason)
        : 'SMTP operation cancelled by AbortSignal';
      if (this.#phase === 'terminator-writing' || this.#phase === 'awaiting-final-reply') {
        throw new MailUncertainError(
          `SMTP operation cancelled while delivery state uncertain (${this.#phase}): ${reason}`,
          { host: this.#options.host, phase: this.#phase },
        );
      }
      throw new MailCancelledError(reason);
    }
  }

  #destroySocket(): void {
    if (this.#socket && !this.#socket.destroyed) {
      this.#socket.destroy();
    }
    this.#socket = null;
  }

  #normalizeError(err: unknown, fallbackMessage: string): Error {
    const isUncertain =
      this.#phase === 'terminator-writing' || this.#phase === 'awaiting-final-reply';
    if (isUncertain) {
      if (err instanceof MailUncertainError) return err;
      const msg = err instanceof Error ? err.message : fallbackMessage;
      return new MailUncertainError(msg, { host: this.#options.host, phase: this.#phase }, err);
    }

    if (err instanceof MailError) {
      return err;
    }

    return new MailConnectionError(
      err instanceof Error ? err.message : fallbackMessage,
      { host: this.#options.host },
      err,
    );
  }
}

function assertNoCrlf(value: string, name: string): void {
  if (/[\r\n]/.test(value)) {
    throw new Error(`CR/LF injection detected in SMTP parameter: ${name}`);
  }
}

function parseCapabilities(lines: readonly string[], helomode: 'ehlo' | 'helo'): SmtpCapabilities {
  let starttls = false;
  const authMechanisms: string[] = [];
  let size: number | undefined = undefined;

  for (const line of lines) {
    const upper = line.toUpperCase().trim();
    if (upper === 'STARTTLS') {
      starttls = true;
    } else if (upper.startsWith('AUTH ')) {
      const mechs = upper.substring(5).split(/\s+/);
      authMechanisms.push(...mechs);
    } else if (upper.startsWith('SIZE')) {
      const parts = upper.split(/\s+/);
      if (parts[1] && /^\d+$/.test(parts[1])) {
        size = parseInt(parts[1], 10);
      }
    }
  }

  return { starttls, authMechanisms, size, helomode };
}
