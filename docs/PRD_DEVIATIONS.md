# PRD Deviations & Architecture Updates

This document records formal design decisions and architecture updates that refine original PRD assumptions.

---

## Deviation 1: Node.js Minimum Version & ESM-Only Target

- **Original PRD Requirement**: Support Node.js 20+ with dual ESM/CommonJS builds.
- **Update Decision**: Node.js 20 is EOL. Minimum supported version updated to **Node.js 22+** with ESM-only architecture (`"type": "module"`).
- **Rationale**: Simplifies build pipeline, eliminates dual-package hazard, aligns with Node LTS lifecycle (Node 22 & Node 24).

---

## Deviation 2: Package Namespace Migration to `@mailport/*`

- **Original PRD Requirement**: Temporary internal scope `@project-relay/*`.
- **Update Decision**: Package namespace officially migrated to **`@mailport/*`** (`@mailport/core`, `@mailport/mime`, `@mailport/testing`, `@mailport/smtp`). Root monorepo renamed `mailport-monorepo`.
- **Rationale**: Scope owner `mailport` secured on npm. Product brand confirmed as **MailPort**. See [ADR-008](./adr/008-package-renaming-mailport.md).
