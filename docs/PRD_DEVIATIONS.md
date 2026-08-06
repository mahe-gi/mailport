# PRD Deviations Record

All deviations from the original draft PRD have been explicitly requested or approved:

| PRD Statement                     | Adopted Deviation                                 | Reason / Impact                                                                                                             | Approval                  |
| --------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Node.js LTS support (implicit 20) | Minimum Node.js 22, recommended 24 LTS            | Node 20 is EOL. No support or testing for Node 20.                                                                          | User Correction #1        |
| Dual CJS/ESM module support       | Pure ESM-only package design                      | Project targets modern Node >= 22. CommonJS require() warnings in attw and Node 10 subpath failures are expected by design. | User Correction #4        |
| macOS CI runner                   | `ubuntu-latest` primary CI runner                 | Faster and cheaper for routine PR checks. macOS/Windows tested at checkpoints.                                              | User Correction #2        |
| Immutability / cloning            | Shallow structural copy instead of deep clone     | Preserves binary stream handles and prevents memory inflation.                                                              | User Correction #3        |
| Address parsing                   | Documented safe subset in M1                      | Monolithic RFC regex avoided; full standards research deferred to M2.                                                       | User Correction #5        |
| MSG-10 completeness               | Enforced in M1 validation + M2 streaming          | Recipient/attachment count in M1; streaming memory backpressure in M2.                                                      | User Correction #6        |
| ESLint `.eslintrc`                | `eslint.config.mjs` flat config                   | Current ESLint standard flat configuration format.                                                                          | User Correction #7        |
| `performance.now()`               | Injectable `Clock` abstraction                    | Enables deterministic time/duration testing.                                                                                | User Correction #8        |
| `inbox` as raw array + methods    | Explicit `Inbox` interface                        | Prevents mutation of internal stored state.                                                                                 | User Correction #9        |
| Publication scope                 | Temporary internal placeholder `@project-relay/*` | Prevents unauthorized publishing before final brand decision. `private: true` maintained on all packages.                   | User Correction #11       |
| Extended parameter quotes         | `filename*=utf-8''encoded` without quotes         | Strict RFC 2231 / RFC 5987 Section 3.2.1 compliance (no double quotes around extended values).                              | User Checkpoint Directive |
