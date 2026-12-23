## Problem Statement

> หมายเหตุเรื่องรุ่น: เอกสารนี้มีทั้งข้อเสนอเดิมและคำยืนยันตามวัน อ่าน [mapping/read ที่พิสูจน์แล้ว](admin-permissions-read.md), [history ที่รับรอง](admin-permission-history.md), [manager rollout](admin-manager-changes.md) และ [usage writer](admin-usage-changes.md) เฉพาะงานนั้นก่อนใช้ prerequisites/ข้อเสนอเก่า

ผู้ดูแลระบบและผู้จัดการชุดเลขต้องมีหน้าจอสำหรับมอบและถอนสิทธิ์ตามความรับผิดชอบ พร้อมตรวจสอบย้อนหลังได้ว่าใครเปลี่ยนสิทธิ์ของใคร ในชุดเลขใด เพราะเหตุใด ปัจจุบัน genbook มีหน้าปฏิบัติงานหนังสือแล้ว แต่ยังไม่พบหน้าจัดการสิทธิ์โดยเฉพาะ การซ่อนเมนูเพียงอย่างเดียวไม่เพียงพอ ต้องบังคับสิทธิ์ผ่าน API ด้วย

## Solution

เพิ่มพื้นที่จัดการสิทธิ์ในระบบเดิม ใช้บัญชีและ session จาก Core identity ต่อไป ผู้ดูแลระบบมอบ/ถอนผู้จัดการชุดเลข และผู้จัดการชุดเลขมอบ/ถอนผู้ใช้เลขเฉพาะชุดที่ตนดูแล ตามกฎที่ยืนยันใน T02 ทุกการเปลี่ยนสิทธิ์มีประวัติ และตรวจสิทธิ์ปัจจุบันฝั่ง server

ขอบเขตรุ่นแรกที่สังเคราะห์จากบทสนทนาคือ **จัดการสิทธิ์ใช้ชุดเลขและประวัติการมอบ/ถอนสิทธิ์** ส่วนการแก้หน่วยงาน ประเภทหนังสือ และกติกาชุดเลขเป็นงานต่อยอด ขอบเขตรุ่นแรกนี้เป็นข้อเสนอจากบทสนทนา ไม่ใช่หลักฐานว่าผู้ใช้อนุมัติรายละเอียดหน้าจอหรือ schema แล้ว

## User Stories

1. As a system administrator, I want to enter the permissions area using my existing faculty account, so that I do not need another login.
2. As a system administrator, I want to see the number series available for administration, so that I can select the correct series.
3. As a system administrator, I want to see the current managers of a number series, so that I can identify who is responsible for its grants.
4. As a system administrator, I want to assign a manager to an existing number series, so that the designated person can manage its users.
5. As a system administrator, I want to remove a manager from a number series, so that management authority follows current responsibilities.
6. As a system administrator, I want removal of the last manager to take effect, so that the system does not silently preserve revoked authority.
7. As a system administrator, I want to assign a replacement manager after the last manager is removed, so that a series can be administered again.
8. As a series manager, I want to see the series I currently manage, so that I work within my authority.
9. As a series manager, I want to see the current users of my series, so that I can review who may request numbers.
10. As a series manager, I want to identify a person using the existing trusted staff directory, so that I grant access to the intended person.
11. As a series manager, I want to grant number usage to personnel within the faculty, so that authorized staff can request numbers.
12. As a series manager, I want to grant number usage across departments within the faculty, so that department membership does not incorrectly restrict an authorized grant.
13. As a series manager, I want to revoke a usage grant, so that the person can no longer request numbers in that series.
14. As a series manager, I want unauthorized changes to another manager's series to be refused, so that series boundaries remain effective.
15. As an authorized operator, I want the confirmation to identify the person, series and change, so that I can check the intended action before saving.
16. As an authorized operator, I want to record a reason for granting or revoking authority, so that the decision can be explained later.
17. As an authorized operator, I want repeated submissions to leave one effective grant and an accurate history, so that retries do not create duplicate rights or misleading events.
18. As an authorized operator, I want a clear failure message when saving fails, so that I can distinguish a completed change from an unsuccessful request.
19. As an authorized operator, I want to review the permitted grant-change history with actor, subject, series, time, reason and before/after values, so that I can trace decisions.
20. As a staff member, I want a revoked usage grant to be checked on my next request with the same session, so that stale screens do not retain access.
21. As a staff member, I want unrelated series grants to remain effective when one grant is revoked, so that my other authorized work continues.
22. As a document owner, I want my documents, numbers and ownership to remain intact when permissions change, so that administrative changes preserve historical records.
23. As a document owner, I want administrative roles to preserve existing confidentiality and amendment rules, so that role assignment does not expose confidential documents or allow someone to amend my documents.
24. As an ordinary user, I want protected pages and direct API requests to enforce the same permissions, so that administrative functions cannot be accessed by guessing an address.
25. As a system owner, I want users to be unable to appoint themselves as administrators, so that system authority follows the approved appointment process.
26. As a keyboard or mobile user, I want usable forms, grids and feedback, so that I can complete authorized permission changes on my device.
27. As an authorized operator, I want clear loading, empty and expired-session states, so that I understand whether there is no data or the service is unavailable.
28. As a system owner, I want test evidence for allowed and denied actions before release, so that the permissions area can be accepted with observable results.

## Implementation Decisions

- **Architecture:** genbook remains the client, with server-side API calls to the genbookno module in ronaldo-service. Only the service accesses genbookno_db. Identity remains in Core identity; no new password store, CENTRAL access or database connection in genbook. Follow ADR 0004 and T15.
- **Existing rules take precedence:** T02 confirms that administrators manage series managers and series managers manage usage grants in their own series. Do not infer a direct administrator-to-usage-grant bypass or permission to request numbers merely from an administrative role.
- **Role source:** inspect the legacy administrator, manager and usage-grant mappings before implementation. The existing usage check references bookdept_user and also permits series with a global eligibility condition; the spec does not redefine that condition. A grant revocation scenario must use a series where access actually depends on that grant.
- **Trusted identity:** obtain the actor from the verified session and current server-side authority. Reject forged staff identity, department and role fields from the browser. Being able to authenticate or possessing a service integration secret alone does not grant administrator authority.
- **Existing mappings:** inspect and reuse compatible series, personnel and permission mappings; do not interpret a legacy role field without confirming its meaning. No database redesign or specific DDL is approved by this spec. If an additive migration is necessary, propose mapping, uniqueness constraints, audit consistency and rollback before applying it.
- **Service responsibilities:** provide authenticated, authorized operations to list manageable series, list managers or usage grants, assign/revoke managers, assign/revoke usage grants, and read the permitted permission-change history. Service authorization is authoritative even when the UI or Next.js handler has already checked access.
- **API contract:** validate target staff and series identifiers, reason and operation; return a documented result or validation/authentication/authorization/conflict/service error. Denied requests must neither expose protected data nor alter grants. Repeated saves and concurrent conflicting requests must have a defined, observable outcome with no duplicate effective grant or silent overwrite. Endpoint names and payload shapes are implementation details to settle against existing conventions.
- **Current authority:** recheck actor and subject permissions from the current source on protected operations. Removing a manager takes away that manager's grant-management authority on subsequent requests, including requests with an existing session. Do not transfer grants automatically when personnel move departments.
- **Mutation and audit consistency:** a successful permission change must have durable actor ID, target ID, series ID, action, reason, timestamp and before/after values. Do not report success with missing audit. Inspect the existing mix of MyISAM and InnoDB tables before choosing transaction or locking behavior; do not assume rollback is available across all touched tables. Do not repurpose document audit in a way that exposes unrelated document information.
- **History visibility:** administrator visibility is limited to permission-management history within confirmed administrative scope; managers see relevant history for series they currently manage. This does not confer access to document audit. This visibility rule is a proposed default for implementation review, not a previously confirmed business decision.
- **UI:** add a protected permissions area within the existing workspace, with views for series managers, usage grants and permission history. Navigation and actions reflect current capabilities; direct navigation remains protected. The exact page address and layout are proposals, not confirmed requirements.
- **UI behavior:** provide person/series identification, search or filtering suitable for existing data volume, confirmation of the target action, required reason, save feedback, and loading/empty/error/expired-session states. Do not display a successful change before the service confirms it. Refresh affected grants after success.
- **Design system:** use installed CoreUI 5, Red Wyvern classes, Sarabun, CoreUI Icons and AG Grid Community 36 with the kit theme for every data grid. Reuse the application shell and its navigation rules; preserve keyboard access and usable small-screen behavior. Do not upgrade dependencies or edit generated kit assets as part of this feature.
- **Time:** display business timestamps in Asia/Bangkok. Preserve the recorded instant and stable personnel IDs for historical interpretation.
- **Bootstrap:** first-administrator appointment must follow an owner-approved process with audit and no self-service elevation. The concrete identity and appointment mechanism are not established in this conversation. Treat bootstrap as an implementation prerequisite rather than inventing an initial administrator.

## Testing Decisions

- **Confirmed primary seam:** the user confirmed this testing approach with “เอาตามนั้น” on 27 November 2026 (Asia/Bangkok). Exercise externally observable requests at the genbookno HTTP API boundary, using the existing service application, verified synthetic identities and an isolated synthetic database. Prefer this single main seam for authorization, persistence, audit and grant-revocation behavior; do not build a separate authorization model just for tests.
- **Prior art:** the service already has book-read and book-write behavior specifications and SQL integration suites using synthetic data. Reuse their application/database setup where compatible. Those suites include lower-level tests; they provide fixtures and patterns, not evidence that the new HTTP scenarios already pass.
- **Thin client verification:** reuse the existing Next.js route-test pattern used for faculty search and issuance preview to check that session identity is trusted, absent sessions are refused, responses are not cached across users, and failures are surfaced. Such tests supplement rather than replace service authorization tests.
- **UI acceptance:** verify menu visibility, direct navigation, the grant/revoke workflow, confirmation, feedback, accessibility and small-screen behavior through the current UI validation workflow. No new browser-test framework is mandated by this spec.
- **Good tests:** assert status/results, persisted effective permissions, audit output and subsequent authorized behavior; avoid assertions tied to SQL strings, private helper calls, component internals or DOM snapshots that mirror implementation.
- **Modules covered:** genbookno permission operations and their interaction with existing issuance authorization; genbook session/API forwarding and administrative screens. Core identity is reused rather than reimplemented; synthetic identity setup must remain isolated from production.

Acceptance scenarios (Given / When / Then):

1. Given no session, when opening the administrative page or calling its API, then authentication is required and protected data is not returned.
2. Given an ordinary user, when attempting manager or usage-grant mutation by direct API call, then access is denied and effective grants remain unchanged.
3. Given a trusted administrator, when assigning/removing a series manager with a reason, then the change persists with its before/after audit.
4. Given the last manager of a series, when an administrator revokes that manager, then the revocation succeeds with audit, the former manager's next mutation is denied, and the administrator can appoint a replacement.
5. Given a current manager of series A but not B, when granting or revoking a usage grant, then A is allowed and B is denied, including forged role and series payloads.
6. Given personnel from another department within the faculty, when a current manager grants usage in their series, then the grant is allowed without adding confidential-document or amendment access.
7. Given a user whose access to a restricted series depends on a usage grant, when that grant is revoked, then the next issuance request with the same session is denied without allocating a number; an unrelated valid grant continues to work.
8. Given a series with existing global eligibility, when a per-user grant is removed, then eligibility follows the confirmed existing rule and the UI does not falsely promise denial of access.
9. Given invalid staff/series input, a missing reason, lost authority or a failed service/database operation, when saving, then the request has a clear failure outcome and no unaudited successful change is reported.
10. Given duplicate submissions or concurrent contradictory changes, when requests finish, then effective permissions remain unique, acknowledged outcomes match persisted state, and audit accurately represents successful changes.
11. Given a manager or administrator who is not the document owner, when attempting to read a confidential document or amend another person's document, then existing restrictions still apply across search counts, details, PDF and document audit.
12. Given a successful permission change, when permitted history is read, then actor, target, series, reason, Bangkok display time and before/after values are available; users outside its scope cannot read that history.
13. Given an ordinary user's forged administrator claim, when submitted through either client or service boundary, then no administrative appointment or privilege elevation occurs.
14. Given an existing document, when its user's grants change, then document number, ownership and historical records remain intact.

Run lint, typecheck and relevant tests in both repositories after implementation. QA reviews the implementation after these checks. If issuance allocation is changed, run the existing uniqueness and concurrent allocation regressions as well. Report skipped or failed checks explicitly; no runtime result is claimed by this specification.

## Out of Scope

- New login, password management, faculty identity-provider integration changes or CENTRAL writes.
- Self-service administrator appointment, an administrator-appointment UI, or inventing a first administrator.
- Editing departments, document types, series prefixes, year/reset rules, counters or global eligibility; plan these as later work after confirming legacy behavior and permitted changes.
- Reading confidential books, amending another owner's books, changing allocated numbers, cancellation or number reuse because of an administrator role.
- Bulk grant import/export, a new reporting dashboard or new document export functions.
- Destructive migrations, production data writes, deployment or closing existing identity/release tickets.

## Further Notes

- Published tracker issue: [#15 — หน้าแอดมินรุ่นแรก](https://github.com/tomhon444/genbook/issues/15).
- Related tracker context: [system spec #1](https://github.com/tomhon444/genbook/issues/1) and [identity/permissions #3](https://github.com/tomhon444/genbook/issues/3). This is an implementation spec for an administrative permissions area, not a replacement for either issue.
- Confirmed sources: T02 role and grant rules; T01 administrator responsibility for reference data; ADR 0004 service boundary; T15 use of genbookno_db and client-only genbook. Reference-data responsibility does not make reference-data editing part of this first implementation.
- Open prerequisites: concrete approved administrator source/bootstrap, exact legacy manager mapping, and compatibility of permission persistence with durable audit. Investigate these first; do not turn unresolved details into privileged defaults. No legal or retention requirements are invented.
- Proposed implementation sequence: inspect mappings/bootstrap and existing seams; finalize service contracts and any additive persistence proposal; implement service authorization and audit; add client views; run regression/QA; collect release approval separately.
- The user confirmed the testing approach and requested publication through the invoked to-spec workflow. Publish with the ready-for-agent label. This label authorizes work within the stated scope, not unresolved privilege policy or production deployment.
- Specification synthesized on 27 November 2026 (Asia/Bangkok). No feature implementation or test execution has taken place in this task.
