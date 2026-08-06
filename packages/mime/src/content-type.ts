const EXTENSION_MAP: Record<string, string> = {
  txt: 'text/plain',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  csv: 'text/csv',
  js: 'text/javascript',
  json: 'application/json',
  pdf: 'application/pdf',
  zip: 'application/zip',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  xml: 'application/xml',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
};

/**
 * Derives content type from filename extension or returns fallback.
 */
export function lookupContentType(filename: string, fallback = 'application/octet-stream'): string {
  if (!filename) {
    return fallback;
  }
  const parts = filename.split('.');
  if (parts.length < 2) {
    return fallback;
  }
  const ext = parts[parts.length - 1]?.toLowerCase() ?? '';
  return EXTENSION_MAP[ext] ?? fallback;
}
