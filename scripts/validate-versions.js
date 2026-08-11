import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const rootDir = process.cwd();

// Read canonical version from root packages/mailport/package.json
const mailportPkgPath = join(rootDir, 'packages/mailport/package.json');
const mailportPkg = JSON.parse(readFileSync(mailportPkgPath, 'utf8'));
const canonicalVersion = mailportPkg.version;

console.log(`[Version Validator] Canonical Version: v${canonicalVersion}`);

const errors = [];

// 1. Verify all workspace package.json files match canonical version
const workspacePackages = [
  'packages/core/package.json',
  'packages/mime/package.json',
  'packages/smtp/package.json',
  'packages/testing/package.json',
  'packages/mailport/package.json',
  'apps/website/package.json',
];

for (const pkgRelPath of workspacePackages) {
  const pkgPath = join(rootDir, pkgRelPath);
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (pkg.version !== canonicalVersion) {
      errors.push(
        `${pkgRelPath} specifies version "${pkg.version}", expected "${canonicalVersion}"`,
      );
    }
  } catch (err) {
    errors.push(`Failed to read ${pkgRelPath}: ${err.message}`);
  }
}

// 2. Check root README.md version references
const rootReadmePath = join(rootDir, 'README.md');
const rootReadme = readFileSync(rootReadmePath, 'utf8');

if (rootReadme.includes('`0.0.1`') || rootReadme.includes('`0.0.2`')) {
  errors.push(
    `README.md contains stale version reference (0.0.1 or 0.0.2) instead of '${canonicalVersion}'`,
  );
}

// 3. Scan website HTML files for stale version badges (excluding dist/ and node_modules/)
function checkHtmlFiles(dir) {
  const entries = readdirSync(dir);
  for (const entry of entries) {
    if (entry === 'dist' || entry === 'node_modules') continue;
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      checkHtmlFiles(fullPath);
    } else if (fullPath.endsWith('.html')) {
      const content = readFileSync(fullPath, 'utf8');
      // Check header brand badge and status tag
      const brandBadgeMatch = content.match(/<span class="badge">([^<]+)<\/span>/);
      if (brandBadgeMatch && !brandBadgeMatch[1].includes(canonicalVersion)) {
        errors.push(
          `${fullPath.replace(rootDir + '/', '')} brand badge shows "${brandBadgeMatch[1]}", expected "${canonicalVersion}"`,
        );
      }
    }
  }
}
checkHtmlFiles(join(rootDir, 'apps/website'));

// 4. Check CHANGELOG.md contains canonical version header
const changelogPath = join(rootDir, 'CHANGELOG.md');
const changelog = readFileSync(changelogPath, 'utf8');

if (!changelog.includes(`[${canonicalVersion}]`)) {
  errors.push(`CHANGELOG.md missing release section header for version [${canonicalVersion}]`);
}

if (errors.length > 0) {
  console.error('\n❌ Version validation failed with errors:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('✅ All package manifests, READMEs, website tags, and changelogs are consistent.');
