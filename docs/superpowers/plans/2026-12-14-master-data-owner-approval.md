# System Owner Approval Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let current administrators request appointments and removals and let a separately configured system owner decide them in the app.

**Architecture:** New, module-local authority and approval API; versioned requests and audit share a MySQL transaction with the existing `userlevel` change. Workspace navigation exposes a separate capability, not a broader administrator role.

**Tech Stack:** NestJS, Core staff directory, MySQL, Next.js App Router, CoreUI 5, Red Wyvern, AG Grid, Vitest.

**Spec:** [Approved design](../specs/2026-12-14-legacy-master-data-design.md). [Plan A](2026-12-14-master-data-types-and-navigation.md) supplies the navigation baseline; service work below can be reviewed independently.

## Global Constraints

- `genbook → lib/genbookno/client.ts → ronaldo-service/src/modules/genbookno → genbookno_db`. CENTRAL is read-only through Core; no Core or other-module changes, dependency upgrades, deploy, staged changes or commits without authorization. Do not use real personnel IDs in examples/tests or edit live configuration.
- No generic CRUD of legacy access codes; only administrator grant/revoke via approved requests. Appointing the first administrator is separate. `STAFF_ID` is an exact Core identifier, not a name, title, department or existing admin role.

## Review Focus

- Unset/invalid owner or missing migration leaves normal admin access and read paths intact but fails closed for approval writes (B1).
- Owner is the requester or target, submits a forged actor, or target loses active status after submission (B1).
- Cancel/edit racing approval, double approval, and parallel revocations of the last two administrators (B1).
- Duplicate or mixed legacy records cannot cause a change to non-`1` rows or hide an already-present administrator (B1).
- Owner-only session sees the approval menu but cannot open configuration, read private documents by role, or inherit issuance (B2).

### B1. Requests, authority, audit and transaction

**Files:** Add service `src/modules/genbookno/admin-appointments.ts`, `database/genbookno/migrations/20261214110000_admin_appointments/{preflight.sql,migration.sql}`, `test/genbookno/admin-appointments.e2e-spec.ts`, `docs/genbookno/admin-appointments.md`; modify `genbookno.module.ts`, `permissions-read.ts`, `test/genbookno/vitest.config.ts` and only `GENBOOKNO_` placeholders in `.env.example`.

**Interfaces:** `permissions/access` is additive: `canAccess` retains its current semantics and new `canAccessAppointments` is true for an administrator or independently verified owner; return false for nonowners without admin authority. Under `admin-appointments`, service POST operations `list`, `staff`, `change` use the established service guard and server-derived actor. `list` takes `{view:'administrators'|'requests',page:string,pageSize:string}` and returns `{items,total,page,pageSize,capabilities:{canRequest:boolean,canDecide:boolean,ready:boolean}}`. `staff` takes `{q:string}` and uses existing Core staff-directory search and active-status semantics. `change` takes `{input: AppointmentChange}` and returns `{request,changed:boolean}`. Use a tagged union with `operation`: `submit` has `kind:'grant'|'revoke',targetStaffId,reason,requestId`; `edit` has `id,expectedVersion,targetStaffId,reason,requestId`; `cancel`, `approve`, `reject` have `id,expectedVersion,requestId` (optional decision reason for reject). Request DTO contains `id,kind,targetStaffId,requesterStaffId,reason,status,version,createdAt,decidedAt,decidedBy,decisionReason`; status is `pending|cancelled|approved|rejected`. `id` identifies persisted request, `requestId` is a mutation UUID. Server enforces valid actor, transition and ownership rather than trusting these IDs. Reject unauthorized 403, invalid shape 400, stale/conflicting change 409 and unready write 503.

- [ ] Write failing API/SQL tests: `owner_is_separate_capability` asserts regular owner-only restrictions and manager/user 403; `unset_invalid_or_disabled_owner_fails_closed` checks existing `canAccess`; `request_transitions_leave_no_unapproved_grant` checks DB and access after submit/edit/cancel/reject; `non_owner_or_self_decision_denied` tests requester, target, forged actor, admin with no owner setting; `inactive_target_rechecked_before_approval`; `grant_and_revoke_preserve_non_admin_rows` includes mixed and duplicate legacy records; `approve_is_idempotent_and_stale_edit_loses`; `final_admin_survives_two_parallel_revokes`; `failed_audit_rolls_back_request_and_authority`. Run selected suite and observe RED.
- [ ] Inspect existing schema/identity and runner. Design preflight for `userlevel` engine, keys, duplicate/mixed roles and `STAFF_ID` shape; use new transactional request/event tables and a singleton mutex row. Convert storage only through the new migration if needed; no silent cleanup of existing duplicate or ambiguous records. Keep current authority query on rows where `userlevel='1'`. A valid revoke removes only that person's administrator grants, counts remaining administrators by distinct effective identities and leaves other rows intact.
- [ ] Implement `GenbooknoAdminAppointments` and controller. Check live Core identity with existing service helpers; parse identifiers strictly and validate the exact target after directory lookup. Read owner from `GENBOOKNO_SYSTEM_OWNER_STAFF_ID` and writer flag from `GENBOOKNO_ADMIN_APPOINTMENT_WRITES_ENABLED` (default false); detect missing schema. Under a mutex, recheck authority, request state/version, and target eligibility; resolve retries before duplicate mutations; write before/after audit with actor and timestamps. Only requester edits/cancels pending requests; prohibit requester/target from deciding the same request. Update permission discovery additively without changing other role checks. Do not add any API accepting client authority or changing `userlevel` outside the decision transaction.
- [ ] Run `npx vitest run --config test/genbookno/vitest.config.ts admin-appointments permissions-read permissions-write`; expect all selected tests green, including races without skips. Document required schema, flags, owner setup, gate behavior and rollback/disable procedure (disabling stops new decisions; it does not revoke approved grants).

### B2. Protected workflow and completed menu

**Files:** Add client `lib/genbookno/admin-appointments.ts`, `app/api/admin/appointments/route.ts`, `app/workspace/admin/access-levels/{page.tsx,appointments-panel.tsx}`. Modify `lib/genbookno/permissions.ts`, `app/workspace/workspace-nav.tsx`, `app/workspace/admin/admin-nav.tsx` using Plan A's navigation.

**Interfaces:** Client mirrors B1's union/DTO, exposes `parseAppointmentChange(value:unknown): AppointmentChange|null` and a strict query parser mapping only `list` and `staff`; proxy POST maps only to service `change`, obtains actor from `getSession()` and uses `isSameLocalOrigin()`. Add optional `canAccessAppointments` to `PermissionsAccess` so older service responses fail closed for the new link. `AdminNav` accepts an appointments capability independent of `administrator` and the existing series-access capability; owner-only default is `/workspace/admin/access-levels`.

- [ ] Capture RED with synthetic users: no owner menu; no protected page; ordinary/owner-only direct URL checks. Use the same test environment to verify GREEN.
- [ ] Implement protected Suspense page and two AG Grids (current administrators and requests). Use CoreUI modals to select active staff, submit or edit own pending request, cancel, request withdrawal, and approve/reject. Distinguish pending, rejected, revoked and operational errors. Keep exact retry UUID after ambiguous network failure; on stale version reload request and require confirmation again. Label confirmation with target name, operation, and outcome. Restore focus after closing; show a disabled setup state if writes are unavailable.
- [ ] Add `ระดับสิทธิ์การใช้งาน` as the first submenu item. Owner-only users see only this authorized link and route; other capabilities control the other four links. Existing permission access-denied events must still reach existing panels and must not disappear merely because appointment access is true.
- [ ] In browser with synthetic sessions verify: administrator submits/edits/cancels, owner reviews then approves/rejects, no self-approval, owner-only menu and direct-URL denial for other admin pages, approved authority visible on refresh, and old manager and usage navigation unchanged. Verify keyboard and narrow layout, back navigation, and denied/expired session. Report unverified visual checks if fixture sessions cannot be established.
- [ ] Run client lint/typecheck/build sequentially and service lint/build/test plus `npx vitest run --config test/genbookno/vitest.config.ts`. Independent QA reviews schema boundaries, authority, transition atomicity and permissions regressions; leave live settings/migrations untouched.
