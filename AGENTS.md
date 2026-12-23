<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Guidance — Government Correspondence Numbering System

## Core rules
- Stack: installed Next.js App Router + TypeScript, CoreUI React and MySQL behind the API service. Follow installed versions; dependency upgrades require approval.
- Inspect existing conventions and the legacy evidence relevant to the task before proposing changes. Read only the task-relevant documents in [docs/README.md](docs/README.md); archive material is versioned evidence, not current runtime guidance.
- genbook is client-only: UI, Route Handlers and server-only API clients. Data flows through `lib/genbookno/client.ts` → `/api/v1/genbookno/*` → ronaldo-service → `genbookno_db`. No DB connection, `mysql2`, SQL, DB/CENTRAL credentials or password verification in genbook.
- Build new data endpoints first in `ronaldo-service/src/modules/genbookno/` (sibling service checkout). Login uses shared Core identity `/api/v1/identity/authenticate` and `/status` → CENTRAL (read-only). [ADR 0004](docs/adr/0004-client-api-database-layers.md) defines the boundary for every agent profile.
- Keep service secrets server-side, including `GENBOOKNO_API_SECRET`; never use `NEXT_PUBLIC_`. Put placeholders in `.env.example`, never real secrets in Git.
- Keep Server Components by default; use small interactive CoreUI `'use client'` boundaries. Validate input and authorize every protected operation on the server. In the service, use parameterized SQL or the existing safe ORM/query builder.

## Domain and data integrity
- Confirm numbering scope, department, document type, year basis, prefix, reset and cancellation rules; never invent business, legal or retention requirements.
- Allocation must be concurrency-safe and backed by MySQL uniqueness constraints; `SELECT MAX(number) + 1` alone is insufficient. Preserve audit history for issuance, amendments, cancellations and privileged changes. Never silently reuse cancelled/failed numbers.
- Display business time in Asia/Bangkok unless the owner specifies otherwise.
- Read [current read permissions](docs/specs/document-read-permissions.md) for search/detail/PDF/security work and [T15](docs/tickets/15-genbookno-db-consolidation.md) for current database scope. Earlier publication/cancellation/runtime descriptions are dated history; preserve unresolved conflicts and report them rather than invent a resolution.
- Before domain terminology or architecture work, read relevant entries in [GLOSSARY.md](GLOSSARY.md), relevant ADRs and [domain guidance](docs/agents/domain.md). For issue-tracker work, use GitHub `tomhon444/genbook` and [tracker conventions](docs/agents/issue-tracker.md).

## Delivery and collaboration
- Requirements and acceptance criteria must be clear. Add tests for behavior changes; run lint, typecheck and relevant tests, reporting failures and checks not run. Numbering changes require uniqueness, concurrency and rollback coverage. Update relevant documentation/migration notes.
- Destructive migrations, production writes and deployment require explicit approval.
- The primary thread coordinates; custom agent profiles are dispatched subagents. Use parallel agents for independent discovery/review, with non-overlapping edit ownership. Database owns schema/migrations; Backend owns server/API; Frontend owns UI; QA owns tests/review. All profiles follow the client/service boundary above.
- Reports include assumptions, decisions, files changed, risks, tests and blockers. QA reviews after implementation; completion requires no unresolved critical security/data-integrity findings. Never claim failed or unrun checks passed.

<!-- red-wyvern-ui-kit:start -->
## UI — Red Wyvern UI Kit v0.5.0 (บังคับ)

โปรเจคนี้ใช้ Theme และ Style จาก **Red Wyvern UI Kit** ที่ `node_modules/red-wyvern-ui-kit`
ก่อนสร้างหรือแก้ UI ใดๆ ให้อ่าน `node_modules/red-wyvern-ui-kit/AGENTS.md` และทำตามกฎในนั้น

- ฟอนต์: **TH Sarabun** ในรูปแบบ `'Sarabun'` จาก `public/red-wyvern-ui-kit/css/font.css` (family เดียว เลือกน้ำหนักด้วย font-weight)
- Component: **CoreUI 5** (`@coreui/coreui` / `@coreui/react`) + class `.x-*` จาก `kit.css`
- ตาราง: **ทุก section ใน Content ที่แสดงข้อมูลแบบตารางใช้ AG Grid Community 36** ใน `.x-grid` + `gridTheme()` ของ kit (รวมตารางเล็ก/สรุป) — ห้าม `<table>` / `.table` / `CTable` / DataTables
- ไอคอน: **CoreUI Icons**
- App shell: เมนูหลัก ≤ 3 หน้า → ไม่มี Left Sidebar ใช้ top-nav `.x-topnav` · มากกว่า 3 หน้า → Sidebar สี primary `.sidebar.x-sidebar` + header `.x-appbar` · แถบบนทั้งสองแบบแสดงรูป + ชื่อ + หน่วยงานผู้ login (`.x-account`) ไม่แสดงตำแหน่ง · หน่วยงาน ≤ 25 ตัวอักษร เกินให้ตัดแล้วต่อ `...`
- สีหลัก `#b33939`, พื้นแอปเทา `#f1f4f6`, การ์ด/ตารางขาว
- Assets ของ kit อยู่ที่ `public/red-wyvern-ui-kit` — เป็นสำเนาจาก kit ที่ `npx red-wyvern-ui-kit init` เขียนทับได้ทุกครั้ง จึงแก้ style ที่ repo ของ kit แล้วอัปเดตเวอร์ชัน
<!-- red-wyvern-ui-kit:end -->
