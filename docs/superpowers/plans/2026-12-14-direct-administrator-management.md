# Direct Administrator Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace owner approval with direct, audited administrator grants and revocations from the existing access-levels page.

**Architecture:** Retain the existing Genbookno service/API URL family but replace the request workflow by the direct grant/revoke contract. Use a new independent migration for an InnoDB revision/lock row and audit log; leave prior migration files and history intact. Next.js performs session and same-origin checks and passes the verified actor; the service is the authority.

**Tech Stack:** NestJS, MySQL, Core identity, Next.js App Router, CoreUI/Red Wyvern, AG Grid, Vitest.

**Spec:** [Approved direct-administration design](../specs/2026-12-14-direct-administrator-management-design.md).

## Global Constraints

- Genbook never connects to MySQL. Changes in the sibling service stay inside `genbookno` module areas and its `.env.example` settings. Core identity and CENTRAL remain read-only. No dependencies upgraded, no live migration, no live permission writes, no stop/start or deploy, and no commits without approval.
- Only current active administrators may manage other administrator grants; keep existing identity/role interpretation for other endpoints. No changes to numbering, reading, book type configuration or per-series roles. Do not convert owner-era pending records into grants or delete historical rows.
- Use `GENBOOKNO_DIRECT_ADMIN_WRITES_ENABLED` default false. Neither old enable flag nor old owner configuration may activate the new writer. Quiesce every old writer at rollout; older service binaries must not coexist with any enabled administrator writer.

## Review Focus

- Old `submit`/`edit`/`cancel`/`approve`/`reject` payloads never apply changes, including when the old schema and a valid pending request exist.
- An admin removed while a concurrent mutation waits, or an inactive target, cannot leave an unauthorized new grant.
- Duplicate and collation-equivalent legacy IDs must not remove non-admin rows, affect another person, or count an inactive/different record as the last active administrator.
- A failed audit insert or duplicate retry across sessions leaves exactly one effective mutation and one event.
- The web warns about conflicts before retrying altered intent; a timed-out mutation retains the exact request ID and payload. The former owner has no special menu or service capability.

### Task 1: Direct service contract and independent schema

**Files:** Modify `ronaldo-service/src/modules/genbookno/admin-appointments.ts`, `permissions-read.ts`, service `.env.example` (Genbookno block), and `test/genbookno/{admin-appointments.e2e-spec.ts,permissions-read.e2e-spec.ts}`. Add `database/genbookno/migrations/20261214120000_direct_administrator/{preflight.sql,migration.sql}` under service. Retain `genbookno.module.ts` registrations and old migration files.

**Interfaces:** Service POST `admin-appointments/list` accepts `view:'administrators'|'history'` and existing pagination. Result `{items,total,page,pageSize,ready,version}`; current-admin item `{staffId,displayName}`, history item `{id,action,targetStaffId,targetName,actorStaffId,reason,beforeAdministrator,afterAdministrator,createdAt}`; pre-migration administrators remain readable `ready:false,version:null`, with new audit unavailable rather than a successful empty result. `staff` takes `{q}` as before (exact Core ID plus directory name search). Service POST `admin-appointments/change` takes `{input:{action:'grant'|'revoke',targetStaffId,reason,requestId,expectedVersion}}`, returns `{action,targetStaffId,requestId,version}`. `permissions/access` restores `{administrator,canAccess}` with no owner capability. Version starts at `0` and increments once per committed change.

- [ ] Rewrite e2e assertions first and run RED: current admin gets immediate `true` effective access for an active target, matching history and one event for two identical calls; an unrelated actor, manager, expired session, malformed payload and actor forgery cannot write; stale or different content under same request ID returns 409. Verify old payloads return 400 without changing an existing pending row; test in a fixture with old schema and in one without it. Test a failed audit insert by trigger, assert state/revision unchanged, and retry the identical mutation. Test an inactive target and parallel removes plus a targeted final-active-admin denial even with inactive admin rows present.
- [ ] Design preflight from actual module schema: confirm `userlevel` engine, `STAFF_ID` shape, collisions and valid existing administrators. New migration converts `userlevel` to InnoDB if needed and creates `genbook_direct_admin_revision` (singleton ID 1/version) and `genbook_direct_admin_event` (unique UUID, actor, target, action, before/after booleans, reason, canonical payload hash, UTC timestamp). Use no old request rows or historical migrations as prerequisites; only run against the test fixture in this task.
- [ ] Replace the old server flow and remove obsolete owner capability/key. Preserve established Core/DB helpers. Readiness checks expected transactional storage and unique key; acquire singleton `SELECT ... FOR UPDATE` before checking fresh actor privileges and reading role state. Replay same actor+hash before version check. Validate exact target, refuse ambiguous legacy staff matching, enforce active target on grant and remaining active administrator on revoke. Change only level `1`; commit audit and version with the role change. Fix revoked-self retry behavior explicitly: require current administrator again and deny a now-unauthorized replay without changing data.
- [ ] Run `npx vitest run --config test/genbookno/vitest.config.ts admin-appointments permissions-read` and service typecheck; expect green. Run full Genbookno integration when Task 2 is in place and verify no owner-era writes can occur in the new build.

### Task 2: Existing access-level UI and proxy

**Files:** Modify `app/api/admin/appointments/route.ts` if needed, `lib/genbookno/{admin-appointments.ts,permissions.ts}`, `app/workspace/{workspace-nav.tsx,admin/admin-nav.tsx,admin/page.tsx,admin/access-levels/page.tsx,admin/access-levels/appointments-panel.tsx}` and `tools/admin/master-data-routes.test.mjs`. Reuse AG Grid action-cell keyboard support, decisions and existing pagination patterns.

**Interfaces:** Implement strict parsing of Task 1's direct `action` and history filters; no `operation` approval writes or owner/actor fields from the browser; session supplies actor, mutation POST enforces same origin. `AdminNav` items depend on existing administrator and series access only; keep the route `/workspace/admin/access-levels` and five-item ordering.

- [ ] Add RED proxy cases for successful forwarding of `{action:'grant'|'revoke',targetStaffId,reason,requestId,expectedVersion}` with session actor, shared denial for old commands, extra fields, cross-origin, stale responses, exact retry, and authenticated history. Confirm direct page denies non-admins and the former owner if not an administrator.
- [ ] Render an administrator list with named rows and **เพิ่มผู้ดูแล** / **ถอนสิทธิ์**, and a separate audit grid (not an approval queue). Reuse exact Core ID discovery; confirm target name/code/action and reason before submission. On timeout preserve command/ID; on 409 reload and require review before sending again. Preserve accessible button/focus, keyboard navigation, responsive sizing, Bangkok display time, and readiness messaging. No change to existing book type, book, series or user permissions pages apart from shared capability simplification.
- [ ] Run `node --test tools/admin/*.test.mjs`, `npm run lint`, `npm run typecheck`, `npm run build` in the web checkout. Test keyboard, narrow layout, and accessible controls without changing real grants. Test named administration and read-only mode using synthetic sessions; report blocked authenticated browser checks separately.

### Task 3: Documentation and independent verification

**Files:** Update `docs/specs/admin-permissions.md`, current and historical statements in `docs/tickets/02-identity-permissions.md`, `docs/superpowers/specs/2026-12-14-legacy-master-data-design.md` (mark superseded section), and service `docs/genbookno/master-data-rollout.md`. Link the new design and record cutover sequence, no automatic approval of existing pending items, access/audit checks, and how to disable writes without reversing grants.

- [ ] Run service `npm run lint`, `npm run build`, `npm test`, `npx vitest run --config test/genbookno/vitest.config.ts`. Report pre-existing global-lint failures separately, and run component/type/module-boundary checks if the existing encoding gate still blocks. Record no shared database or production change.
- [ ] Independent QA review focuses on invalid commands, role/race safety and preservation of historical requests; fix important findings with tests and rerun relevant gates. Report files, verified behavior, and rollout prerequisites. Leave local writer off unless separately authorized.
