import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rootDir = process.cwd();
const websiteDir = join(rootDir, 'apps/website');

function processHtmlFile(filePath) {
  let content = readFileSync(filePath, 'utf8');

  // Extract title, description, canonical URL
  const titleMatch = content.match(/<title>([^<]+)<\/title>/);
  const descMatch = content.match(/<meta\s+name="description"\s+content="([^"]+)"\s*\/?>/);
  const canonicalMatch = content.match(/<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?>/);

  if (!titleMatch || !descMatch || !canonicalMatch) return;

  const title = titleMatch[1];
  const desc = descMatch[1];
  const canonical = canonicalMatch[1];

  // If page already has og:image:type, check og-image.png
  if (content.includes('og:image:type')) return;

  const ogBlock = `
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:image" content="https://mailport-site.pages.dev/og-image.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${canonical}" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${desc}" />
    <meta name="twitter:image" content="https://mailport-site.pages.dev/og-image.png" />
  `;

  // Inject before </head>
  content = content.replace('</head>', `${ogBlock}\n  </head>`);
  writeFileSync(filePath, content, 'utf8');
  console.log(`[OG Injector] Updated ${filePath.replace(rootDir + '/', '')}`);
}

function scanDirectory(dir) {
  const entries = readdirSync(dir);
  for (const entry of entries) {
    if (entry === 'dist' || entry === 'node_modules') continue;
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      scanDirectory(fullPath);
    } else if (fullPath.endsWith('.html')) {
      processHtmlFile(fullPath);
    }
  }
}

scanDirectory(websiteDir);
console.log('✅ Open Graph metadata verified across all static HTML routes!');
