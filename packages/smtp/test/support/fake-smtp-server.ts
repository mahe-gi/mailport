import { readFileSync } from 'node:fs';
import { createServer as createNetServer, type Server as NetServer, type Socket } from 'node:net';
import { join } from 'node:path';
import { createServer as createTlsServer, type Server as TlsServer, TLSSocket } from 'node:tls';

export interface FakeSmtpServerOptions {
  readonly secure?: boolean; // Default false (plain TCP with STARTTLS capability)
  readonly authUser?: string;
  readonly authPass?: string;
  readonly starttlsDisabled?: boolean;
  readonly rcptOutcomes?: Record<string, number>; // address -> 250 | 450 | 550
  readonly dataOutcome?: number; // 354 vs 451 / 554
  readonly bodyOutcome?: number; // 250 vs 451 / 554
  readonly disconnectAtCommand?: string;
  readonly disconnectAtFinalReply?: boolean;
  readonly commandDelayMs?: number;
}

export interface ReceivedMessage {
  readonly from: string;
  readonly recipients: readonly string[];
  readonly body: string;
  readonly bodyBytes: number;
}

const keyPath = join(import.meta.dirname, '../fixtures/test-key.pem');
const certPath = join(import.meta.dirname, '../fixtures/test-cert.pem');

const testKey = readFileSync(keyPath);
const testCert = readFileSync(certPath);

export class FakeSmtpServer {
  readonly options: FakeSmtpServerOptions;
  readonly commands: string[] = [];
  readonly receivedMessages: ReceivedMessage[] = [];

  #server: NetServer | TlsServer | null = null;
  #activeSocket: Socket | TLSSocket | null = null;
  #port = 0;

  constructor(options: FakeSmtpServerOptions = {}) {
    this.options = options;
  }

  get port(): number {
    return this.#port;
  }

  get ca(): Buffer {
    return testCert;
  }

  disconnectActiveSocket(): void {
    if (this.#activeSocket && !this.#activeSocket.destroyed) {
      this.#activeSocket.destroy();
    }
  }

  async start(): Promise<number> {
    return new Promise((resolve, reject) => {
      const handler = (socket: Socket): void => {
        this.#handleConnection(socket);
      };

      if (this.options.secure) {
        this.#server = createTlsServer({ key: testKey, cert: testCert }, handler);
      } else {
        this.#server = createNetServer(handler);
      }

      this.#server.listen(0, '127.0.0.1', () => {
        const addr = this.#server?.address();
        if (addr && typeof addr === 'object') {
          this.#port = addr.port;
          resolve(this.#port);
        } else {
          reject(new Error('Failed to get server port'));
        }
      });

      this.#server.on('error', reject);
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      this.disconnectActiveSocket();
      if (this.#server) {
        this.#server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }

  #handleConnection(rawSocket: Socket): void {
    let buffer = '';
    let state: 'GREET' | 'CMD' | 'AUTH_LOGIN_USER' | 'AUTH_LOGIN_PASS' | 'DATA_BODY' = 'GREET';
    let currentFrom = '';
    const currentRecipients: string[] = [];
    let isTlsActive = this.options.secure ?? false;
    let bodyBytesCount = 0;
    let tailWindow = '';

    const attachListeners = (activeSocket: Socket | TLSSocket): void => {
      this.#activeSocket = activeSocket;

      activeSocket.on('data', async (chunk: Buffer) => {
        if (this.options.commandDelayMs) {
          await new Promise((r) => setTimeout(r, this.options.commandDelayMs));
        }

        if (state === 'DATA_BODY') {
          bodyBytesCount += chunk.length;
          const chunkStr = chunk.toString('utf-8');
          tailWindow += chunkStr;

          if (tailWindow.length > 100) {
            tailWindow = tailWindow.slice(-100);
          }

          const termIndex = tailWindow.indexOf('\r\n.\r\n');
          if (termIndex !== -1) {
            if (this.options.disconnectAtFinalReply) {
              activeSocket.destroy();
              return;
            }

            this.receivedMessages.push({
              from: currentFrom,
              recipients: [...currentRecipients],
              body: '',
              bodyBytes: Math.max(0, bodyBytesCount - 5),
            });

            state = 'CMD';
            buffer = '';
            tailWindow = '';
            bodyBytesCount = 0;

            const bodyRespCode = this.options.bodyOutcome ?? 250;
            if (bodyRespCode === 250) {
              activeSocket.write('250 2.0.0 Message accepted for delivery\r\n');
            } else {
              activeSocket.write(`${bodyRespCode} Message delivery failed\r\n`);
            }
          }
          return;
        }

        buffer += chunk.toString('utf-8');

        while (true) {
          const crlfIndex = buffer.indexOf('\r\n');
          if (crlfIndex === -1) break;

          const line = buffer.substring(0, crlfIndex);
          buffer = buffer.substring(crlfIndex + 2);

          this.commands.push(line);

          if (
            this.options.disconnectAtCommand &&
            line.toUpperCase().startsWith(this.options.disconnectAtCommand.toUpperCase())
          ) {
            activeSocket.destroy();
            return;
          }

          if (state === 'AUTH_LOGIN_USER') {
            const user = Buffer.from(line, 'base64').toString('utf-8');
            const expectedUser = this.options.authUser ?? 'username';

            if (user === expectedUser) {
              activeSocket.write('334 UGFzc3dvcmQ6\r\n');
              state = 'AUTH_LOGIN_PASS';
            } else {
              activeSocket.write('535 5.7.8 Authentication credentials invalid\r\n');
              state = 'CMD';
            }
            continue;
          }

          if (state === 'AUTH_LOGIN_PASS') {
            const pass = Buffer.from(line, 'base64').toString('utf-8');
            const expectedPass = this.options.authPass ?? 'password';

            if (pass === expectedPass) {
              activeSocket.write('235 2.7.0 Authentication successful\r\n');
            } else {
              activeSocket.write('535 5.7.8 Authentication credentials invalid\r\n');
            }
            state = 'CMD';
            continue;
          }

          const upper = line.toUpperCase();

          if (upper.startsWith('EHLO')) {
            const hostname = line.substring(5).trim() || 'localhost';
            const caps = ['250-127.0.0.1 Hello ' + hostname];
            if (!this.options.starttlsDisabled && !isTlsActive) {
              caps.push('250-STARTTLS');
            }
            caps.push('250-AUTH PLAIN LOGIN');
            caps.push('250 8BITMIME');
            activeSocket.write(caps.join('\r\n') + '\r\n');
          } else if (upper.startsWith('HELO')) {
            activeSocket.write('250 127.0.0.1 Hello\r\n');
          } else if (upper === 'STARTTLS') {
            if (this.options.starttlsDisabled) {
              activeSocket.write('502 Command not implemented\r\n');
              continue;
            }
            activeSocket.write('220 2.0.0 Ready to start TLS\r\n');

            const tlsSocket = new TLSSocket(activeSocket, {
              isServer: true,
              key: testKey,
              cert: testCert,
            });

            isTlsActive = true;
            attachListeners(tlsSocket);
            return;
          } else if (upper.startsWith('AUTH PLAIN')) {
            const parts = line.split(' ');
            if (parts[2]) {
              const raw = Buffer.from(parts[2], 'base64').toString('utf-8');
              const tokens = raw.split('\0');
              const user = tokens[1] ?? tokens[0];
              const pass = tokens[2] ?? '';

              const expectedUser = this.options.authUser ?? 'username';
              const expectedPass = this.options.authPass ?? 'password';

              if (user === expectedUser && pass === expectedPass) {
                activeSocket.write('235 2.7.0 Authentication successful\r\n');
              } else {
                activeSocket.write('535 5.7.8 Authentication credentials invalid\r\n');
              }
            } else {
              activeSocket.write('501 Invalid AUTH PLAIN syntax\r\n');
            }
          } else if (upper.startsWith('AUTH LOGIN')) {
            activeSocket.write('334 VXNlcm5hbWU6\r\n');
            state = 'AUTH_LOGIN_USER';
          } else if (upper.startsWith('MAIL FROM:')) {
            const fromMatch = line.match(/MAIL FROM:<(.*)>/i);
            currentFrom = fromMatch && fromMatch[1] ? fromMatch[1] : '';
            currentRecipients.length = 0;
            activeSocket.write('250 2.1.0 Sender OK\r\n');
          } else if (upper.startsWith('RCPT TO:')) {
            const rcptMatch = line.match(/RCPT TO:<(.*)>/i);
            const addr = rcptMatch && rcptMatch[1] ? rcptMatch[1] : '';
            const code = this.options.rcptOutcomes?.[addr] ?? 250;

            if (code === 250) {
              currentRecipients.push(addr);
              activeSocket.write('250 2.1.5 Recipient OK\r\n');
            } else if (code === 450) {
              activeSocket.write('450 4.2.1 Mailbox busy, try again later\r\n');
            } else {
              activeSocket.write('550 5.1.1 User unknown\r\n');
            }
          } else if (upper === 'DATA') {
            const dataCode = this.options.dataOutcome ?? 354;
            if (dataCode === 354) {
              activeSocket.write('354 Start mail input; end with <CRLF>.<CRLF>\r\n');
              state = 'DATA_BODY';
              bodyBytesCount = 0;
              tailWindow = '';
            } else {
              activeSocket.write(`${dataCode} DATA command rejected\r\n`);
            }
          } else if (upper === 'QUIT') {
            activeSocket.write('221 2.0.0 Bye\r\n');
            activeSocket.end();
            return;
          } else if (upper === 'RSET') {
            currentFrom = '';
            currentRecipients.length = 0;
            activeSocket.write('250 2.0.0 OK\r\n');
          } else {
            activeSocket.write('500 Command unrecognized\r\n');
          }
        }
      });

      activeSocket.on('error', () => {
        // Catch connection reset / socket errors in tests silently
      });
    };

    rawSocket.write('220 127.0.0.1 Simple Fake SMTP Server Ready\r\n');
    state = 'CMD';
    attachListeners(rawSocket);
  }
}
