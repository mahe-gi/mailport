import { createReadStream } from 'node:fs';
import {
  MailCancelledError,
  MailContentError,
  SystemClock,
  SystemIdSource,
} from '@project-relay/core';
import type { Attachment, PreparedMessage } from '@project-relay/core';
import { Base64StreamEncoder } from './base64.js';
import { lookupContentType } from './content-type.js';
import {
  assertHeaderNoCrlf,
  encodeHeaderValue,
  foldHeader,
  formatAddress,
  formatAddressList,
  formatParameter,
} from './header.js';
import { QuotedPrintableEncoder } from './quoted-printable.js';
import { SystemBoundarySource } from './types.js';
import type { BoundarySource, MimeGenerationOptions } from './types.js';

/**
 * Generates an AsyncIterable<Uint8Array> streaming MIME message from a PreparedMessage.
 */
export async function* createMimeMessage(
  message: PreparedMessage,
  options?: MimeGenerationOptions,
): AsyncIterable<Uint8Array> {
  const signal = options?.signal;
  checkAborted(signal, 'before generation');

  const clock = options?.clock ?? new SystemClock();
  const idSource = options?.messageIdSource ?? new SystemIdSource();
  const boundarySource: BoundarySource = options?.boundarySource ?? new SystemBoundarySource();

  const encoder = new TextEncoder();

  // Categorize attachments into inline and regular
  const inlineAttachments: Attachment[] = [];
  const regularAttachments: Attachment[] = [];

  for (const att of message.attachments) {
    if (att.disposition === 'inline' || (att.contentId && att.disposition !== 'attachment')) {
      inlineAttachments.push(att);
    } else {
      regularAttachments.push(att);
    }
  }

  const hasRegularAttachments = regularAttachments.length > 0;
  const hasInlineAttachments = inlineAttachments.length > 0;
  const hasText = Boolean(message.text);
  const hasHtml = Boolean(message.html);

  // Derive boundaries
  const mixedBoundary = hasRegularAttachments ? boundarySource.next('mix') : undefined;
  const altBoundary = hasText && hasHtml ? boundarySource.next('alt') : undefined;
  const relBoundary = hasHtml && hasInlineAttachments ? boundarySource.next('rel') : undefined;

  // 1. Emit Top-Level Headers
  const topHeaders: string[] = [];

  // Date
  const dateStr = (clock.date ? clock.date() : new Date()).toUTCString();
  topHeaders.push(foldHeader('Date', dateStr));

  // Message-ID
  const msgId = message.messageId || `<${idSource.generateId()}@relay.internal>`;
  assertHeaderNoCrlf(msgId, 'messageId');
  topHeaders.push(foldHeader('Message-ID', msgId));

  // From
  topHeaders.push(foldHeader('From', formatAddress(message.from)));

  // To
  if (message.to.length > 0) {
    topHeaders.push(foldHeader('To', formatAddressList(message.to)));
  }

  // Cc
  if (message.cc.length > 0) {
    topHeaders.push(foldHeader('Cc', formatAddressList(message.cc)));
  }

  // Reply-To
  if (message.replyTo.length > 0) {
    topHeaders.push(foldHeader('Reply-To', formatAddressList(message.replyTo)));
  }

  // NOTE: Bcc is intentionally OMITTED from MIME headers per RFC 5322 security requirements!

  // Subject
  topHeaders.push(foldHeader('Subject', encodeHeaderValue(message.subject)));

  // MIME-Version
  topHeaders.push('MIME-Version: 1.0');

  // Custom headers
  for (const [key, rawVal] of Object.entries(message.headers)) {
    const val = String(rawVal);
    assertHeaderNoCrlf(key, `headers key '${key}'`);
    assertHeaderNoCrlf(val, `headers value for '${key}'`);
    topHeaders.push(foldHeader(key, encodeHeaderValue(val)));
  }

  // Outer Content-Type
  if (hasRegularAttachments) {
    topHeaders.push(foldHeader('Content-Type', `multipart/mixed; boundary="${mixedBoundary}"`));
  } else if (hasText && hasHtml) {
    topHeaders.push(foldHeader('Content-Type', `multipart/alternative; boundary="${altBoundary}"`));
  } else if (hasHtml && hasInlineAttachments) {
    topHeaders.push(foldHeader('Content-Type', `multipart/related; boundary="${relBoundary}"`));
  } else if (hasHtml) {
    topHeaders.push('Content-Type: text/html; charset=utf-8');
    topHeaders.push('Content-Transfer-Encoding: quoted-printable');
  } else {
    topHeaders.push('Content-Type: text/plain; charset=utf-8');
    topHeaders.push('Content-Transfer-Encoding: quoted-printable');
  }

  yield encoder.encode(`${topHeaders.join('\r\n')}\r\n\r\n`);
  checkAborted(signal, 'after top headers');

  // 2. Emit Body / Multipart Structure
  if (hasRegularAttachments) {
    // Inside multipart/mixed: emit inner body structure first
    yield encoder.encode(`--${mixedBoundary}\r\n`);
    yield* emitBodyStructure(
      message,
      hasText,
      hasHtml,
      hasInlineAttachments,
      inlineAttachments,
      altBoundary,
      relBoundary,
      boundarySource,
      signal,
    );

    // Emit regular attachments
    for (const att of regularAttachments) {
      checkAborted(signal, 'before attachment part');
      yield encoder.encode(`\r\n--${mixedBoundary}\r\n`);
      yield* emitAttachmentPart(att, signal);
    }

    yield encoder.encode(`\r\n--${mixedBoundary}--\r\n`);
  } else {
    // No regular attachments
    yield* emitBodyStructure(
      message,
      hasText,
      hasHtml,
      hasInlineAttachments,
      inlineAttachments,
      altBoundary,
      relBoundary,
      boundarySource,
      signal,
    );
  }
}

async function* emitBodyStructure(
  message: PreparedMessage,
  hasText: boolean,
  hasHtml: boolean,
  hasInlineAttachments: boolean,
  inlineAttachments: readonly Attachment[],
  altBoundary: string | undefined,
  relBoundary: string | undefined,
  boundarySource: BoundarySource,
  signal?: AbortSignal,
): AsyncIterable<Uint8Array> {
  const encoder = new TextEncoder();

  if (hasText && hasHtml) {
    // multipart/alternative
    if (!hasRegularAttachmentsCheck(altBoundary)) {
      yield encoder.encode(
        `Content-Type: multipart/alternative; boundary="${altBoundary}"\r\n\r\n`,
      );
    }

    // 1. Text part
    yield encoder.encode(`--${altBoundary}\r\n`);
    yield encoder.encode('Content-Type: text/plain; charset=utf-8\r\n');
    yield encoder.encode('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
    yield* emitQpText(message.text || '', signal);

    // 2. HTML part (or multipart/related if inline attachments present)
    yield encoder.encode(`\r\n--${altBoundary}\r\n`);
    if (hasInlineAttachments && relBoundary) {
      yield* emitRelatedStructure(message.html || '', inlineAttachments, relBoundary, signal);
    } else {
      yield encoder.encode('Content-Type: text/html; charset=utf-8\r\n');
      yield encoder.encode('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
      yield* emitQpText(message.html || '', signal);
    }

    yield encoder.encode(`\r\n--${altBoundary}--\r\n`);
  } else if (hasHtml && hasInlineAttachments && relBoundary) {
    // HTML with inline attachments (no text body)
    yield* emitRelatedStructure(message.html || '', inlineAttachments, relBoundary, signal);
  } else if (hasHtml) {
    // Pure HTML
    if (hasRegularAttachmentsCheck(altBoundary)) {
      yield encoder.encode('Content-Type: text/html; charset=utf-8\r\n');
      yield encoder.encode('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
    }
    yield* emitQpText(message.html || '', signal);
  } else {
    // Pure text
    if (hasRegularAttachmentsCheck(altBoundary)) {
      yield encoder.encode('Content-Type: text/plain; charset=utf-8\r\n');
      yield encoder.encode('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
    }
    yield* emitQpText(message.text || '', signal);
  }
}

async function* emitRelatedStructure(
  htmlText: string,
  inlineAttachments: readonly Attachment[],
  relBoundary: string,
  signal?: AbortSignal,
): AsyncIterable<Uint8Array> {
  const encoder = new TextEncoder();

  yield encoder.encode(`Content-Type: multipart/related; boundary="${relBoundary}"\r\n\r\n`);
  yield encoder.encode(`--${relBoundary}\r\n`);
  yield encoder.encode('Content-Type: text/html; charset=utf-8\r\n');
  yield encoder.encode('Content-Transfer-Encoding: quoted-printable\r\n\r\n');
  yield* emitQpText(htmlText, signal);

  for (const att of inlineAttachments) {
    checkAborted(signal, 'before inline attachment');
    yield encoder.encode(`\r\n--${relBoundary}\r\n`);
    yield* emitAttachmentPart(att, signal);
  }

  yield encoder.encode(`\r\n--${relBoundary}--\r\n`);
}

async function* emitQpText(text: string, signal?: AbortSignal): AsyncIterable<Uint8Array> {
  const qp = new QuotedPrintableEncoder();
  const chunkSize = 4096;
  const encoder = new TextEncoder();

  for (let i = 0; i < text.length; i += chunkSize) {
    checkAborted(signal, 'during text encoding');
    const segment = text.slice(i, i + chunkSize);
    const encoded = qp.encodeChunk(segment);
    if (encoded) {
      yield encoder.encode(encoded);
    }
  }

  const final = qp.flush();
  if (final) {
    yield encoder.encode(final);
  }
}

async function* emitAttachmentPart(
  att: Attachment,
  signal?: AbortSignal,
): AsyncIterable<Uint8Array> {
  const encoder = new TextEncoder();
  const headers: string[] = [];

  const contentType = att.contentType || lookupContentType(att.filename);
  assertHeaderNoCrlf(contentType, 'attachment contentType');

  const paramFilename = formatParameter('filename', att.filename);
  headers.push(foldHeader('Content-Type', `${contentType}; ${paramFilename}`));
  headers.push('Content-Transfer-Encoding: base64');

  const disposition = att.disposition || (att.contentId ? 'inline' : 'attachment');
  const paramName = formatParameter('filename', att.filename);
  headers.push(foldHeader('Content-Disposition', `${disposition}; ${paramName}`));

  if (att.contentId) {
    assertHeaderNoCrlf(att.contentId, 'contentId');
    const cid = att.contentId.startsWith('<') ? att.contentId : `<${att.contentId}>`;
    headers.push(foldHeader('Content-ID', cid));
  }

  yield encoder.encode(`${headers.join('\r\n')}\r\n\r\n`);
  checkAborted(signal, 'after attachment headers');

  // Stream Base64 content
  const b64 = new Base64StreamEncoder();

  if (att.type === 'buffer') {
    const chunk = b64.encodeChunk(att.content);
    if (chunk.length > 0) {
      yield chunk;
    }
    const final = b64.flush();
    if (final.length > 0) {
      yield final;
    }
  } else if (att.type === 'path') {
    let fileStream: ReturnType<typeof createReadStream> | undefined;
    try {
      fileStream = createReadStream(att.path);
      for await (const chunk of fileStream) {
        checkAborted(signal, 'during file attachment stream');
        const encodedChunk = b64.encodeChunk(chunk as Uint8Array);
        if (encodedChunk.length > 0) {
          yield encodedChunk;
        }
      }
      const final = b64.flush();
      if (final.length > 0) {
        yield final;
      }
    } catch (err: unknown) {
      if (fileStream) {
        fileStream.destroy();
      }
      if (err instanceof MailCancelledError) {
        throw err;
      }
      throw new MailContentError(
        `Failed to read attachment file at path '${att.path}'`,
        undefined,
        err,
      );
    }
  } else if (att.type === 'stream') {
    try {
      for await (const chunk of att.stream) {
        checkAborted(signal, 'during stream attachment');
        const encodedChunk = b64.encodeChunk(chunk);
        if (encodedChunk.length > 0) {
          yield encodedChunk;
        }
      }
      const final = b64.flush();
      if (final.length > 0) {
        yield final;
      }
    } catch (err: unknown) {
      if (err instanceof MailCancelledError) {
        throw err;
      }
      throw new MailContentError('Failed to read attachment stream', undefined, err);
    }
  }
}

function hasRegularAttachmentsCheck(val: unknown): boolean {
  return val !== undefined;
}

function checkAborted(signal?: AbortSignal, phase = 'processing'): void {
  if (signal?.aborted) {
    throw new MailCancelledError(`MIME generation cancelled ${phase}`, signal.reason);
  }
}
