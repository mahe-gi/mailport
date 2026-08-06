# ADR 001: ESM-First Module Format

## Status

Accepted

## Context

Node.js 22+ fully supports ECMAScript Modules (ESM). Modern TypeScript ecosystems benefit significantly from pure ESM (clean imports, top-level await, standard tree-shaking, package exports).

## Decision

Project Relay will target ESM-first (`"type": "module"`) using `NodeNext` module resolution. CommonJS will not be built in initial milestones.

## Consequences

- Requires Node.js 22 or newer.
- All internal import paths must specify explicit `.js` extensions.
- Package exports map exclusively to `.js` ESM builds.
