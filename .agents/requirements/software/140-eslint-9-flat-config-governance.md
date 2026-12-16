# 140 - ESLint 9 Flat Configuration Governance

- Status: Active
- Nature: NFR (tooling, CI/CD, governance)
- Source: Linear epic "Adopt Airbnb Extended ESLint 9 Flat Configuration"
  (JUM-5…JUM-21, JUM-44, JUM-866…JUM-869), 2026-09-23.
- Relates to: `065` (fail-closed gates), `112` (every package owns its suite),
  `124` (workspace ownership), `130` (measured claims), `137` (suite and
  tooling ownership placement).

This number is `140`. Requirement `138` is mandatory ai-memory and must not
be reused.

## Requirement

Clauses 1–4 are the cutover contract. They are not in force while the Cutover
section says the executing root gate is still `.eslintrc.js` on ESLint 8.
What is in force now is clause 6: `@jumentix/config-eslint` and its contract
suite. A measured strict count on the tree being cut over is the only evidence
that clauses 1–4 have started.

1. **At cutover, one shared flat-config source.** `@jumentix/config-eslint`
   (`packages/config-eslint`) is the only place ESLint rules are defined in
   this repository. Root, `apps/frontend`, `apps/jumentix-website` and the
   `cli-init` frontend template import its profiles (`base`, `typescript`,
   `node`, `vue`, `reactNextA11y`, `test`, `stylistic`, and their `*Strict`
   variants). No workspace may keep an independent hand-rolled ESLint config:
   every `eslint.config.*` file composes the shared profiles; workspace-local
   blocks are limited to `ignores` and `languageOptions.globals` wiring, each
   with a one-line justification comment.

2. **At cutover, one pinned ESLint major.** Every workspace runs the same ESLint version
   (9.x), pinned in each `package.json`; `deps:check-overrides` and
   `bun install --frozen-lockfile` must stay green with zero peer-dependency
   warnings in the ESLint family.

3. **At cutover, Prettier is the sole formatting authority.** Formatting is owned by
   `prettier.config.mjs` and enforced by `bun run format:check`. ESLint never
   fights Prettier: `eslint-config-prettier` closes every consumer's
   flat-config array, `eslint-plugin-prettier` is banned, and formatting-only
   changes land in their own commits, never mixed into behavior fixes.

4. **At cutover, zero-warning gates with false-green proof.** Every `lint` invocation
   (root, frontend, website) runs with `--max-warnings=0`. A lint or format
   gate must be proven to fail: an empty file-discovery glob is a hard
   failure, not "0 problems"; file counts are reported per run so shrinking
   coverage is visible; no `|| true` or swallowed exit code exists anywhere in
   the gate chain (`ci-cd/check-lint-coverage.js` and the
   `ci-cd/test/run-lint*.test.ts` negative fixtures enforce this).

5. **Exception policy.** An exception to an active rule is a narrowly scoped
   `// eslint-disable-next-line <rule> -- <reason>` with a one-line reason,
   reviewed case by case. Whole-file and directory-wide disables are banned
   except the established `/* eslint-disable no-console */` header in pure
   reporter scripts. Scoped rule relaxations (surface-specific rule options in
   a consumer config) must name the surface and the reason in a comment.

6. **Contract tests.** `@jumentix/config-eslint` owns its contract suite
   (positive/negative fixtures per profile, effective-config snapshots,
   export resolution, empty-glob detection, external-consumption fixture).
   A profile change that drops a rule or empties a glob fails the suite
   (`bun run --cwd packages/config-eslint test`, Requirement 112).

## Cutover

PR 545 (tip `4935ff02`, 2026-10-04) is not the cutover. It conflicts with
current `dev` and its requirement file reused `138`. The executing root gate
stays `.eslintrc.js` on ESLint 8 until a strict run of these profiles on
current `dev` reports zero errors. That count is measured on the tree being
cut over. The September count is not evidence. The epic closes only when
that count is zero and the `dev` tip is green.

## Enforcement

- `bun run --cwd packages/config-eslint test` — contract suite for the shared
  profiles, before any consumer cutover.
- `bun run lint` / `bun run format:check` — repository-wide, zero warnings,
  once the cutover above has landed.
- `bun run requirements:check` — registry and ledger consistency.
