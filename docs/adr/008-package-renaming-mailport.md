# 8. Package Renaming: Migration from Project Relay to MailPort

- Status: Accepted
- Date: 2026-08-06

## Context & Problem Statement

During early development (Milestones 1 2), the workspace used `Project Relay` and `@project-relay/*` as a temporary internal brand and package namespace while evaluating trademark availability and public npm scope ownership (ADR-005).

The npm username `mailport` has been created, securing `@mailport` as the official scoped package namespace. We now need to transition the codebase from the temporary internal name `Project Relay` (`@project-relay/*`) to the permanent public brand name `MailPort` (`@mailport/*`).

## Decision Drivers

1. **Public Brand Alignment**: `MailPort` clearly communicates the product's function as a developer-friendly Node.js email gateway and SDK.
2. **Scope Ownership**: Owning the `mailport` npm user account enables publishing under `@mailport/*`.
3. **Modular Package Design**: Maintaining focused packages (`@mailport/core`, `@mailport/mime`, `@mailport/testing`, `@mailport/smtp`) keeps consumer bundles lightweight and decoupled.

## Considered Options

- **Option 1**: Retain `@project-relay/*` temporary internal scope.
- **Option 2**: Migrate entire workspace to `@mailport/*` modular scope.

## Decision Outcome

Chosen Option: **Option 2**.

The workspace and package manifests are renamed from `@project-relay/*` to `@mailport/*`:

- `@mailport/core`
- `@mailport/mime`
- `@mailport/testing`
- `@mailport/smtp`

Root monorepo manifest is named `mailport-monorepo` (`"private": true`).

### Future Umbrella Package

An unscoped `mailport` package may later be published to provide a simple unified import alias wrapping `@mailport/core` and default transports. The umbrella package is not part of this rename task.

### Publication State

No packages have been published to npm yet. Package publication will occur in a separate release step.
