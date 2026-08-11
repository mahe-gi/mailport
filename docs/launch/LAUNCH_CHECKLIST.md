# MailPort Maintainer Launch Checklist

Use this checklist when authorized to execute the public launch of MailPort v0.0.3.

---

## 1. Local Pre-Flight Verification

- [ ] Run version validation: `pnpm validate:versions`
- [ ] Run full build: `pnpm build`
- [ ] Run typecheck: `pnpm typecheck`
- [ ] Run linting: `pnpm lint`
- [ ] Run test suite: `pnpm test`
- [ ] Run test coverage: `pnpm test:coverage`
- [ ] Run format check: `pnpm format:check`
- [ ] Run multi-pass MIME benchmark: `node --expose-gc --import tsx packages/mime/src/benchmark.ts`
- [ ] Run tarball pack verification: `node scripts/verify-packages.js`
- [ ] Run website build: `pnpm --filter @mailport/website build`
- [ ] Run static route smoke tests: `node scripts/smoke-test-build.js`

---

## 2. Safe Public Release Execution Sequence

```bash
# 1. Create release branch
git switch -c release/v0.0.3

# 2. Inspect working tree status
git status --short
git diff --check
git diff --stat

# 3. Stage reviewed changes interactively or by explicit paths (avoid generic git add .)
git add -p

# 4. Review cached diff prior to committing
git diff --cached --check
git diff --cached --stat
git diff --cached

# 5. Commit release preparation
git commit -m "chore(release): prepare MailPort v0.0.3"

# 6. Push release branch to trigger GitHub Actions CI verification
git push -u origin release/v0.0.3

# 7. Open PR and merge into main after branch CI passes
git switch main
git pull --ff-only origin main

# 8. Wait for main-branch CI to pass, then tag annotated release
git tag -a v0.0.3 -m "MailPort v0.0.3"
git push origin v0.0.3

# 9. Verify version 0.0.3 does NOT exist on npm for all 5 workspace packages (expect E404 for each)
npm view mailport@0.0.3 version
npm view @mailport/core@0.0.3 version
npm view @mailport/mime@0.0.3 version
npm view @mailport/smtp@0.0.3 version
npm view @mailport/testing@0.0.3 version

# 10. Perform package-scoped publish dry run with --fail-if-no-match flag
pnpm --filter "./packages/**" --fail-if-no-match -r publish --access public --dry-run

# 11. Publish packages from exact tagged commit (no --force or --no-git-checks)
pnpm --filter "./packages/**" --fail-if-no-match -r publish --access public

# 12. Deploy static website output directory (apps/website/dist) to Cloudflare Pages
```

---

## 3. Post-Deployment Verification

- [ ] `https://mailport-site.pages.dev/sitemap.xml`
- [ ] `https://mailport-site.pages.dev/compare/nodemailer/`
- [ ] `https://mailport-site.pages.dev/docs/getting-started/`
- [ ] `https://mailport-site.pages.dev/guides/express-email/`
- [ ] `https://mailport-site.pages.dev/playground/`
- [ ] `https://mailport-site.pages.dev/og-image.png`
