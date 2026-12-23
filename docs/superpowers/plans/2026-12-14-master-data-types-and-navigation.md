# Master Data Navigation and Book Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the existing master-data destinations and ship book-type CRUD without changing legacy document policy.

**Architecture:** Implement type writes in the existing service configuration transaction and expose them through its existing authenticated Next.js proxy. Keep three top-level workspace entries and put the legacy destinations under one master-data group.

**Tech Stack:** NestJS, MySQL, Next.js App Router, CoreUI 5, Red Wyvern, AG Grid, Vitest.

**Spec:** [Approved design](../specs/2026-12-14-legacy-master-data-design.md). [Plan B](2026-12-14-master-data-owner-approval.md) adds the separate owner workflow and completes the fifth destination.

## Global Constraints

- `genbook → lib/genbookno/client.ts → ronaldo-service/src/modules/genbookno → genbookno_db`. CENTRAL via Core is read-only. No upgrades, no deployment or shared-database writes, no staging or commits without explicit approval. Service changes are module-local; only documented `GENBOOKNO_` placeholders in `.env.example`.
- Client uses installed Next.js route/page/Suspense docs and kit docs; current search, issuance and account chrome remain. Keep old URLs and `seriesId` links. Tests use synthetic identities and DB only.

## Review Focus

- A legacy type with an unrecognized `typesecret` remains unchanged on rename (A1).
- Concurrent book create/retype and type delete or classification update cannot leave a dangling reference or change an in-use rule (A1).
- Configuration writes still work for books and series without installing the new migration or enabling the type writer (A1).
- Opening the old `seriesId` URL still opens the manager view unless the user explicitly selected the user-list destination (A2).
- A user who loses access during navigation cannot keep the submenu visible after recheck or read via direct URL (A2).

### A1. Type CRUD on the service

**Files:** Modify service `src/modules/genbookno/configuration.ts`, `genbookno.module.ts`, `.env.example` (module block), and `test/genbookno/vitest.config.ts`. Add `database/genbookno/migrations/20261214100000_book_types/{preflight.sql,migration.sql}`, `test/genbookno/book-types.e2e-spec.ts`, and `docs/genbookno/book-types-schema.md`.

**Interfaces:** Configuration `list`/`detail`/`change` accept the new entity `types`; `references` retains its existing shape. Type list item `{id:string,name:string,confidentiality:string,used:boolean}`; create data `{name:string,confidentiality:'n'|'y'}`; update data `{name:string,confidentiality:string}`. On update the service accepts `n`/`y` or an exact echo of the stored legacy value, subject to the in-use lock; the editor must not offer any legacy value as a new selection. Keep existing expected-version/UUID/change-result/error conventions.

- [ ] Write and run RED e2e tests: `type_crud_is_admin_only` asserts 403 for manager/user and 200 for admin with `n` and `y`; `rename_retains_legacy_flag` asserts read-back keeps the original value; `type_in_use_cannot_be_deleted_or_reclassified` asserts 409 and unchanged row; `book_type_race_has_one_winner` races delete/classification with book create/retype and checks end state; `type_change_retry_is_atomic` asserts one audit event, stale version 409, and rollback on forced audit failure; `legacy_configuration_writes_unchanged` exercises books/series with type feature disabled and schema absent.
- [ ] Inspect `SHOW CREATE TABLE` from the synthetic fixture and read-only metadata/shareable schema evidence before choosing column widths/engines. Add migration/preflight for transactional `typebook` and required indexes. Preserve IDs, bytes and all existing references, flag unresolved rows before any constraint rollout, and do not rewrite old migration files.
- [ ] Extend `GenbooknoConfiguration` and its DTO to `types`. Reuse the configuration revision lock for both type mutations and book create/retype; validate referenced type inside the same lock and transaction. Include historical references required by the schema; persist audit and idempotency in the same transaction. Add `GENBOOKNO_BOOK_TYPE_WRITES_ENABLED` (default false); type readiness also requires transactional schema. Match compatibility behavior in the RED tests.
- [ ] Run `npx vitest run --config test/genbookno/vitest.config.ts book-types configuration`; expect all selected tests green, no skipped race cases. Record migration assumptions and rollout order in module documentation.

### A2. Configuration UI and master-data navigation

**Files:** Modify client `lib/genbookno/configuration.ts`, `app/workspace/workspace-nav.tsx`, `app/workspace/admin/{admin-nav.tsx,page.tsx,permissions-panel.tsx}`; add `app/workspace/admin/types/{page.tsx,type-panel.tsx}`. Reuse `app/api/admin/configuration/route.ts`, `configurationAccess()` and kit table/pager; only edit the proxy if the new contract actually needs it.

**Interfaces:** Export `BookTypeConfiguration` with the A1 shape and extend `ConfigurationEntity`/parser to `types`; keep all current types and proxy behavior. `AdminNav` adds current key `types`. Add URL `?view=users` to the existing permissions route and `initialKind?: 'managers'|'users'` to `PermissionsPanel` (default `managers`); preserve its panel-key reset when either selected `seriesId` or view changes. Render links in desired order, reserving the first position for Plan B rather than adding a dead link.

- [ ] Capture RED with the browser against local test fixtures: administrator cannot currently follow `ประเภทหนังสือ`; `/workspace/admin?view=users&seriesId=<fixture>` opens with managers selected. Record desktop/narrow checks and current direct-URL permission behavior.
- [ ] Extend query/POST parsers for type actions and keep session, same-origin and error flow. Render protected types page under Suspense. Render AG Grid and labeled CoreUI modal; disable incompatible classification/delete for referenced types with an explanation; confirm delete and rename impact; preserve retry request ID and restore focus on close. When type data is unavailable, show the error, not a misleading empty success state.
- [ ] Use **ข้อมูลหลัก** on the existing management entry; use the spec's menu copy and ordering in `AdminNav`. Link `เลขที่หนังสือ-ผู้ใช้งาน` to `/workspace/admin?view=users`; preserve both tabs and manager access restrictions. Preserve direct access checks, existing access rechecks and no-prefetch on protected links.
- [ ] Run client `npm run lint`, `npm run typecheck`, `npm run build` (sequential with no dev build collision). Browser: create, rename and delete an unused type; decline delete; referenced controls disabled; open existing routes and both `seriesId` views; verify allowed/denied paths and access recheck. Use keyboard on desktop and at phone width, and verify pending/error/no-permission states. If test sessions unavailable, report the browser blocker separately; do not claim visual verification.
- [ ] Service final gates: `npm run lint`, `npm run build`, `npm test`, `npx vitest run --config test/genbookno/vitest.config.ts`. QA reviews type lifecycle and regressions. Report evidence and leave rollout off.
