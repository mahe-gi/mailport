import { execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const rootDir = process.cwd();
const tempDir = join(rootDir, 'temp-verify-pack');

console.log('[Package Verifier] Starting tarball verification process...');

try {
  // 1. Build all packages
  execSync('pnpm build', { cwd: rootDir, stdio: 'inherit' });

  // 2. Clean previous temp dir if exists
  rmSync(tempDir, { recursive: true, force: true });
  mkdirSync(tempDir, { recursive: true });

  // 3. Run pnpm pack across packages
  const packages = [
    { name: '@mailport/core', path: 'packages/core' },
    { name: '@mailport/mime', path: 'packages/mime' },
    { name: '@mailport/smtp', path: 'packages/smtp' },
    { name: '@mailport/testing', path: 'packages/testing' },
    { name: 'mailport', path: 'packages/mailport' },
  ];

  const dependencies = {};
  const overrides = {};
  const createdTarballs = [];

  for (const pkg of packages) {
    const pkgDir = join(rootDir, pkg.path);
    console.log(`[Package Verifier] Packing ${pkg.path}...`);
    const output = execSync('pnpm pack', { cwd: pkgDir, encoding: 'utf8' }).trim();
    const tarballFileName = output.split('\n').pop().trim();
    const fullTarballPath = join(pkgDir, tarballFileName);
    dependencies[pkg.name] = `file:${fullTarballPath}`;
    overrides[pkg.name] = `file:${fullTarballPath}`;
    createdTarballs.push(fullTarballPath);
  }

  // 4. Create clean dummy verification project referencing local tarball files with overrides
  const dummyPkg = {
    name: 'temp-verify-app',
    version: '1.0.0',
    type: 'module',
    dependencies,
    overrides,
    pnpm: {
      overrides,
    },
  };
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify(dummyPkg, null, 2));
  writeFileSync(join(tempDir, 'pnpm-workspace.yaml'), 'packages: []\n');

  // Install packed tarballs locally in isolated project
  console.log('[Package Verifier] Installing tarballs into isolated test project...');
  execSync('npm install --no-package-lock', { cwd: tempDir, stdio: 'inherit' });

  // 5. Create verification test file in dummy project
  const testScript = `
import { createMailer, smtp, InMemoryTransport, createTestMailer } from 'mailport';
import { createMimeMessage } from '@mailport/mime';

console.log('Verifying umbrella imports...');
if (typeof createMailer !== 'function') throw new Error('createMailer export missing');
if (typeof smtp !== 'function') throw new Error('smtp export missing');
if (typeof InMemoryTransport !== 'function') throw new Error('InMemoryTransport export missing');

console.log('Verifying test mailer and inbox execution...');
const mailer = createTestMailer();

const result = await mailer.send({
  from: 'test@example.com',
  to: 'recipient@example.com',
  subject: 'Tarball Verification',
  text: 'Verifying packed tarball execution.',
});

if (result.status !== 'accepted') throw new Error('Mail send failed');
if (mailer.transport.inbox.count !== 1) throw new Error('Inbox count incorrect');

console.log('✅ Pack verification passed successfully!');
`;

  writeFileSync(join(tempDir, 'verify.js'), testScript);

  console.log('[Package Verifier] Running verification test script...');
  execSync('node verify.js', { cwd: tempDir, stdio: 'inherit' });

  // Cleanup created tarball files
  for (const tPath of createdTarballs) {
    rmSync(tPath, { force: true });
  }
  rmSync(tempDir, { recursive: true, force: true });

  console.log('🎉 Tarball verification completed cleanly!');
} catch (err) {
  console.error('❌ Tarball verification failed:', err);
  process.exit(1);
}
