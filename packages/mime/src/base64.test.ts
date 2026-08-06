import { describe, expect, it } from 'vitest';
import { Base64StreamEncoder } from './base64.js';

describe('Base64StreamEncoder', () => {
  function testStreamingChunks(originalData: Uint8Array, chunkSize: number): void {
    const encoder = new Base64StreamEncoder();
    const parts: Uint8Array[] = [];

    for (let i = 0; i < originalData.length; i += chunkSize) {
      const slice = originalData.subarray(i, i + chunkSize);
      const encodedChunk = encoder.encodeChunk(slice);
      if (encodedChunk.length > 0) {
        parts.push(encodedChunk);
      }
    }

    const finalChunk = encoder.flush();
    if (finalChunk.length > 0) {
      parts.push(finalChunk);
    }

    // Concatenate emitted Base64 output bytes
    const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
    const combined = new Uint8Array(totalLen);
    let offset = 0;
    for (const p of parts) {
      combined.set(p, offset);
      offset += p.length;
    }

    const base64Str = new TextDecoder('utf-8').decode(combined).replace(/[\r\n]/g, '');
    const decodedBuffer = Buffer.from(base64Str, 'base64');

    expect(decodedBuffer).toEqual(Buffer.from(originalData));
  }

  it('correctly streams Base64 with 1-byte chunks', () => {
    const data = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    testStreamingChunks(data, 1);
  });

  it('correctly streams Base64 with 2-byte chunks', () => {
    const data = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    testStreamingChunks(data, 2);
  });

  it('correctly streams Base64 with 3-byte chunks', () => {
    const data = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    testStreamingChunks(data, 3);
  });

  it('correctly streams Base64 with 4-byte chunks', () => {
    const data = new Uint8Array([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    testStreamingChunks(data, 4);
  });

  it('correctly streams Base64 with 7-byte irregular chunks', () => {
    const data = new Uint8Array(Array.from({ length: 250 }, (_, i) => i % 256));
    testStreamingChunks(data, 7);
  });

  it('formats Base64 lines into <= 76 character lines with CRLF', () => {
    const data = new Uint8Array(500);
    const encoder = new Base64StreamEncoder();
    const encoded = encoder.encodeChunk(data);
    const text = new TextDecoder('utf-8').decode(encoded);

    const lines = text.split('\r\n').filter(Boolean);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(76);
    }
  });
});
