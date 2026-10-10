---
name: API generation pitfalls
description: Non-obvious Orval generation constraints seen in this workspace.
---

When an operation has both path and query parameters, Orval can emit a path Zod schema and query TypeScript type with the same exported name. Avoid colliding exports when choosing how to express new API parameters; do not manually patch generated code.

**Why:** Code generation can succeed while the subsequent shared-library typecheck fails from duplicate barrel exports.

**How to apply:** Check generated export names after changing the contract and resolve collisions in the spec or generator configuration.

The generated fetch client uses iterable Headers methods. The client library must enable DOM iterable types, not merely DOM types.

**Why:** The runtime API exists, but the compiler otherwise rejects generated Headers.entries calls.

**How to apply:** Preserve the iterable DOM library when modifying TypeScript configurations or upgrading the generator.
