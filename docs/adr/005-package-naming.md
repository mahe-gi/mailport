# ADR 005: Package Naming and Monorepo Structure

## Status

Accepted

## Context

Project Relay is an open-source package ecosystem. Until the final npm brand name is confirmed, workspace packages need an internal namespace.

## Decision

Use `@project-relay/*` as temporary internal package scope (`@project-relay/core`, `@project-relay/testing`, etc.). Root workspace remains private.

## Consequences

- Clean workspace organization.
- Prevent accidental npm publication during development.
