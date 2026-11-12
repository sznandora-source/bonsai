# TypeScript Migration Implementation Plan

**Goal:** Convert the Vue application, Vite configuration and tests to TypeScript while preserving behavior.

**Architecture:** Keep the existing structure. Use strict `vue-tsc --noEmit` checking and `tsx` for the existing Node tests.

**Tech Stack:** Vue 3, Vite 6, TypeScript 5.9, vue-tsc, tsx, Node 18.

**Spec:** User request to migrate this project to TypeScript.

## Tasks

- [x] Run the existing build and seven tests as a behavioral baseline.
- [x] Install TypeScript, vue-tsc, tsx and Node 18 types as development dependencies.
- [x] Rename `src/*.js`, `vite.config.js` and `tests/*.js` to `.ts`; update imports and the HTML entry point.
- [x] Add strict `tsconfig.json`, Vite client types, function parameter types and a typed Vue DOM ref. Keep runtime validation and clipboard fallbacks.
- [x] Add `typecheck: vue-tsc --noEmit`, prepend it to the build, and execute tests with `tsx --test tests/*.test.ts`.
- [x] Document commands in README and run `npm test` to verify types, production assets and all seven existing cases.

No Git repository is present, so work directly in the supplied project directory.

Validation: `npm test` passed strict type checking, production/PWA build and all 7 tests. The tsx CLI needed an unrestricted run because its local IPC socket is blocked by the sandbox.
