# Workspace visual reference history

สถานะ: **Historical** — รวมเอกสารเดิมเมื่อ 3 ธันวาคม 2026 (Asia/Bangkok) คงรายละเอียด เงื่อนไข คำสั่ง และผลตรวจตามรุ่นเดิมทั้งหมด ผลทดสอบในนี้ไม่ใช่ผลทดสอบรอบปัจจุบันหรือการอนุมัติ production

อ่านเฉพาะหัวข้อที่เกี่ยวข้อง: [สารบัญและกฎปัจจุบัน](../README.md) · [ADR 0004](../adr/0004-client-api-database-layers.md) · [สิทธิ์อ่านปัจจุบัน](../specs/document-read-permissions.md) · [runtime ปัจจุบัน](../specs/ronaldo-auth.md) · [T15](../tickets/15-genbookno-db-consolidation.md)

ข้อความเรื่อง direct DB, genbook_db, local runner, publication, cancellation และสี UI ด้านล่างเป็นหลักฐานตามช่วงเวลา ให้ตรวจข้อกำหนดปัจจุบันก่อนนำไปใช้ ไม่รันคำสั่งซ้อม/นำเข้าหรือใช้พอร์ตและ instance เก่าตามประวัตินี้โดยอัตโนมัติ

## สารบัญต้นฉบับ

- [docs/ui-style.md](#ui-style)
- [docs/ui-theme.md](#ui-theme)

<a id="ui-style"></a>

## ui-style.md

ต้นฉบับ: `docs/ui-style.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="ui-style--workspace-ui-style"></a>
### Workspace UI style

The correspondence workspace follows the supplied exam-management screenshots as a visual reference. Correspondence content, navigation, permissions, and numbering workflows remain the source of product behavior.

<a id="ui-style--shared-styles"></a>
#### Shared styles

Defined in `app/globals.css`, imported after CoreUI in the root layout:

| Element | Style |
| --- | --- |
| Header and primary actions | Muted red `#b53639` |
| Main text | Navy `#172b42` |
| Secondary text | Slate `#64758a` |
| Page background | Neutral `#fafafa` |
| Panels | White, 8px corners, subtle border |
| Borders | Cool gray `#d6e0ea` |
| Table header and alternate rows | Light gray `#f4f7f9` |
| Small positive indicators | Green background and dark green text |
| Inputs and action buttons | 5–6px corners, minimum 40px height |

The red header contains the product identity, current user, and logout. Navigation stays below it with an underline on the current page. Mobile uses two header rows; filters change from three columns to two on tablets and one on mobile. Wide document tables scroll inside their own container.

The home page starts directly with the search panel. Its search title is the page's main heading; the redundant home title, description, and personal-workspace badge are omitted to leave more room for document results.

Keep factual statuses visible, including read-only historical records and successful issuance messages. Green indicators must describe existing product state; do not infer document status from its origin or type. Selected radio options use a red outline and pale red fill, with the native radio indicator retained.

Keyboard focus, loading and disabled states, semantic form labels, and reduced-motion support remain available. No database migration is required.

<a id="ui-style--login"></a>
#### Login

The login screen follows the supplied centered split-card reference: a 772px-wide white card on `#dfe6e9`, a white form on the left, and red product branding on the right. The supplied PSU engineering logo is served from `public/psu-engineer.webp` through Next.js Image. The submit button uses faculty navy `#063e70`.

At 640px and below, the form stacks above the branding panel and controls use a minimum 44px height. Input labels remain available to assistive technology while placeholders match the compact reference. The blue information notice describes the actual local-test environment; university-account integration, exam dates, and support contact details are not inferred from the visual reference. Authentication, session handling, and error dialogs are unchanged.


<a id="ui-theme"></a>

## ui-theme.md

ต้นฉบับ: `docs/ui-theme.md` — คงข้อความตาม baseline ก่อนรวม; วันที่และสถานะใช้ตามที่ต้นฉบับระบุ

<a id="ui-theme--workspace-appearance"></a>
### Workspace appearance

The login and workspace share a burgundy primary color (`#800020`) with pale rose surfaces and neutral text. Warning, error, and success alerts keep their semantic colors.

Workspace navigation sits at the top with two links: Home (`/workspace`) and document issuance (`/workspace/issuance`). The same two links remain visible on narrow screens. The header displays the signed-in name, department, and logout without a profile link.

Home combines search and historical records in one table and loads readable records immediately. The issuance form follows the legacy field order and radio choices, with add/remove recipient rows and an account-scoped series selector. See [the confirmed requirements](../specs/workspace-legacy-layout.md). Issuance rules, permissions, and API behavior are unchanged.

Theme and responsive styles live in `app/globals.css`; navigation links live in `app/workspace/workspace-nav.tsx`.

