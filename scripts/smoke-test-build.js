import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const rootDir = process.cwd();
const distDir = join(rootDir, 'apps/website/dist');

console.log('[Smoke Tester] Starting website static build smoke tests...');

const requiredFiles = [
  'sitemap.xml',
  'robots.txt',
  '_headers',
  '_redirects',
  'og-image.png',
  'index.html',
  'compare/nodemailer/index.html',
  'docs/getting-started/index.html',
  'docs/smtp/index.html',
  'docs/testing/index.html',
  'docs/attachments/index.html',
  'docs/errors/index.html',
  'docs/security/index.html',
  'docs/architecture/index.html',
  'docs/troubleshooting/index.html',
  'guides/express-email/index.html',
  'guides/nextjs-email/index.html',
  'guides/fastify-email/index.html',
  'guides/testing-email-with-vitest/index.html',
  'guides/streaming-large-attachments/index.html',
  'benchmarks/index.html',
  'playground/index.html',
  'changelog/index.html',
];

const errors = [];

// 1. Verify existence of all required build output files
for (const relPath of requiredFiles) {
  const fullPath = join(distDir, relPath);
  if (!existsSync(fullPath)) {
    errors.push(`Missing build output file: apps/website/dist/${relPath}`);
  }
}

// 2. Verify sitemap.xml is valid XML, not HTML fallback
const sitemapPath = join(distDir, 'sitemap.xml');
if (existsSync(sitemapPath)) {
  const sitemapContent = readFileSync(sitemapPath, 'utf8');
  if (!sitemapContent.includes('<urlset') || sitemapContent.includes('<!doctype html>')) {
    errors.push('sitemap.xml is invalid or returned HTML fallback content instead of XML!');
  }
}

// 3. Inspect HTML route files for title, description, canonical link, OG PNG tags
for (const relPath of requiredFiles) {
  if (!relPath.endsWith('.html')) continue;
  const fullPath = join(distDir, relPath);
  if (!existsSync(fullPath)) continue;

  const content = readFileSync(fullPath, 'utf8');

  // Title check
  const titleMatch = content.match(/<title>([^<]+)<\/title>/);
  if (!titleMatch || !titleMatch[1].trim()) {
    errors.push(`${relPath} is missing a non-empty <title> tag`);
  }

  // Meta description check
  const descMatch = content.match(/<meta\s+name="description"\s+content="([^"]+)"\s*\/?>/);
  if (!descMatch || !descMatch[1].trim()) {
    errors.push(`${relPath} is missing a non-empty <meta name="description"> tag`);
  }

  // Canonical link check
  const canonicalMatch = content.match(/<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?>/);
  if (!canonicalMatch || !canonicalMatch[1].trim()) {
    errors.push(`${relPath} is missing a <link rel="canonical"> tag`);
  }

  // Open Graph PNG image check
  if (!content.includes('og:image:type') || !content.includes('og-image.png')) {
    errors.push(`${relPath} is missing og-image.png or og:image:type meta tags`);
  }
}

if (errors.length > 0) {
  console.error('\n❌ Build smoke test failed with errors:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  '🎉 All 18 static routes, sitemap.xml, robots.txt, and headers passed smoke testing cleanly!',
);
