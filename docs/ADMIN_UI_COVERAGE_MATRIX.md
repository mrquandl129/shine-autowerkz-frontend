# Admin UI — Coverage Matrix and Phase-Next Plan

## Source review record

Reviewed for this phase:

- Frontend source under src/app/(admin), src/shared, src/services, src/types,
  middleware and sidebar. The sidebar source of truth is
  src/app/(admin)/components/app-sidebar.tsx.
- Backend controllers, services, DTOs and exception mapping under
  ../shine-autowerkz-server/src/main/java.
- All current frontend docs and Playwright specs under docs and e2e.
- Targeted source changes are limited to customer export, segment error mapping
  and duplicate-vehicle DTO/UI mapping; phase2 fixture data is isolated from
  production.

Scope reconciliation:

| Sidebar/module | Route(s) and hidden flows | In scope |
|---|---|---|
| Tạo nhanh | /quick-invoice | Yes |
| Thống kê | /statistics; date presets and compare | Yes |
| Quản lý Đơn Hàng | /order/table, /order/create, /order/[id], /order/[id]/edit, /order/[id]/payment; bulk payment | Yes |
| Nhân viên | /employee | Yes |
| Dịch vụ | /services; add/edit drawer | Yes |
| Báo Giá | /quotes, /quotes/new, /quotes/[id] | Yes |
| Sản phẩm | /products, /products/categories, /products/import | Yes |
| Nhà cung cấp | /suppliers | Yes |
| Kho hàng | /inventory; adjustment dialog | Yes |
| Nhập hàng | /purchase-orders; create/receive/cancel dialogs | Yes |
| Khách hàng | /customers, /customers/segments; detail, ownership, export, auto-link | Yes |
| Size Xe | /sizeCar; edit drawer | Yes |
| Xe Trùng Lặp | /duplicate-vehicles; merge/history | Yes |
| Hidden admin route | /dashboard placeholder/search | Yes |
| Explicitly excluded module | Excluded from all detail inventory, test cases, matrix rows and automation work by instruction | Excluded |

The reconciliation covers every current in-scope sidebar item and its submenu.
The only omitted sidebar module is the explicit phase exclusion above. This
phase also includes targeted frontend/backend fixes and an isolated phase2 data
fixture used by the affected integration cases.

## Route/source/API matrix

| Module / screen | Source pages/components reviewed | Main API/entity surface | Test cases | Existing Playwright | Gap for next phase |
|---|---|---|---|---|---|
| Auth/shell/navigation | login, middleware, sidebar, admin layout | auth/login; protected-route redirect | ADM-AUTH-001/002, ADM-NAV-001, ADM-SHELL-001 | Login negative/valid, route scan and new shell suite | Add mocked permission/error depth and active submenu checks |
| Hidden dashboard | dashboard/page | dashboard placeholder/search only | ADM-DASH-001 | uat_missing_catalog | No KPI actions exist in source; keep placeholder contract |
| Statistics | statistics/page, useDashboard, panels/charts | POST dashboard with period/compare payload | ADM-STAT-001/002 | uat_statistics_dom_debug, route smoke | Add API error, skeleton, zero-data and all panel assertions |
| Quick invoice | quick-invoice/page, hooks, service picker, vehicle/customer/payment/print components | quick-invoice/services, recent-vehicles; orders/create-order; orders/id | ADM-QUICK-001..004 | app, uat_fix, financial inventory | Add message parser branches, card method, persistence/reload and duplicate-submit checks |
| Orders | order/table, create, id, edit, payment, shared order form/components | orders list/detail/create/update/bulk-payment/cancel; brands/models; products/services/customers | ADM-ORD-001..011 | app, uat_prompt, uat_fix, uat_missing_order_customer | Harden adjusted-price/product-stock and full bulk-payment mutation matrix |
| Employees | employee/page and manager | employee list/detail/insert/update; duplicate 409 rules | ADM-EMP-001..003 | uat_missing_catalog | Add date/status conflict matrix and backend error variants |
| Services | services/page, AddServiceDialog, EditServiceDrawer | services list/categories/bonus/create/update/delete | ADM-SVC-001..003 | app CRUD smoke | Add API failure, inactive/category/price boundary coverage |
| Quotes | quotes list, builder, detail, picker/preview | quotes list/detail/create/update/status/delete; customer search | ADM-QUOTE-001..004 | uat_fix, uat_missing_po_segments | Add accepted/rejected edit-lock and totals/preview depth |
| Products | products/page, ProductDialog, category page/dialog | products CRUD/list/category/stock; product-categories CRUD | ADM-PROD-001..003 | app, uat_missing_catalog | Add product conflict/numeric failure and exact stock filters |
| Product import | products/import/page, import manager | template, validate, import, error-report; history is service-only | ADM-PROD-004/005 | uat_missing_catalog with real XLSX fixture and persistence check | Add duplicate/update mode and import-history depth |
| Suppliers | suppliers/page/dialog | suppliers list/active/insert/update/delete | ADM-SUP-001/002 | uat_missing_catalog | Add duplicate/conflict and pagination depth |
| Inventory | inventory/page, adjustment dialog | inventory transactions/adjust/dashboard | ADM-INV-001..003 | app stock adjustment; financial/inventory specs | Invalid/decimal adjustment, all transaction types and exact dashboard math |
| Purchase orders | purchase-orders/page, create/receive dialogs | list/detail/insert/update/receive/cancel | ADM-PO-001..004 | uat_missing_po_segments | Add partial/over-limit and stock reconciliation assertions |
| Customers | customers/page, drawers, filters, segments link, auto-link | customer list/detail/invoices/CRUD/vehicles/export/recalculate; duplicate/transfer | ADM-CUST-001..007 | app, uat_missing_order_customer, route smoke; export uses live CSV endpoint | Add real ownership mutation/conflict depth |
| Customer segments | customers/segments, SegmentBuilder/dashboard | customer-segments CRUD/preview/recompute/dashboard | ADM-SEG-001..003 | uat_missing_po_segments with live create/read/delete | Add system/custom permission and dashboard persistence depth |
| Vehicle size | sizeCar/page/edit drawer | vehicles/size GET/update; backend create exists but no UI add | ADM-SIZE-001/002 | uat_missing_catalog | Add invalid-size/API-error depth; no standalone UI create/delete case |
| Duplicate vehicles | duplicate-vehicles page/group/history/merge dialog | duplicate groups/merge/preview/logs; auto-link preview/execute | ADM-DUP-001/002, ADM-CUST-007 | uat_missing_admin, uat_missing_order_customer, uat_missing_po_segments with phase2 fixture | Add rollback/invalid-group and ownership-conflict depth |
| Cross-cutting | route scan and mobile smoke | Browser/runtime/network evidence | ADM-CROSS-001..003 | uat_prompt route/mobile smoke | Add deterministic mocks, downloads, print dialog event and focused regression shards |

## Coverage by required test dimension

| Dimension | Covered in catalog | Evidence/persistence check |
|---|---|---|
| UI/rendering | Every route above, plus loading/empty/error shell | Body/title/controls, dialogs/drawers, responsive and no runtime error |
| Validation | Auth, order, payment, customer/vehicle, employee, quote, product/import, inventory, PO, segment and size boundaries | Assert inline/toast/native feedback and no invalid mutation |
| Business rules | Ownership/duplicate, payment eligibility, service/product selection, status locks, stock math, PO receiving, segment permissions, merge safety | Assert API status and follow-up list/detail/dashboard |
| Persistence | Every mutating case explicitly ends with reload/detail/list/dashboard reread | Compare submitted values, status, totals, stock and relationship IDs |
| Error handling | ADM-SHELL-001 plus module-specific API error cases | Mock/induce 4xx/409/5xx and assert recoverable UI state |
| Non-UI backend endpoints | Deliberately not promoted to standalone UI test | Only test when UI reaches them: e.g. product import history, size create/delete and legacy service endpoints are not UI flows |

## Discrepancies found

1. The historical UAT document contains broad rows that do not have all required
   fields, especially persisted result and automation status. This catalog is the
   authoritative Phase Test format.
2. The historical route smoke did not distinguish the hidden dashboard placeholder
   from the actual statistics screen; both are now separate cases.
3. Existing route smoke used a route outside this phase's allowed scope. The
   current route list is reconciled to the in-scope sidebar and hidden routes.
4. Employee backend exposes delete, but the current employee UI has no delete
   control. The test catalog checks that boundary rather than inventing a delete
   UI flow.
5. Vehicle-size backend exposes create/delete helpers, but the current UI only
   lists and edits; the add button is absent and delete is not an active UI path.
6. Product import UI accepts XLSX and supports three import modes; older notes
   described a generic/CSV upload and did not capture validate-versus-import
   persistence.
7. The current services page uses the service catalog API and edit drawer. Legacy
   service endpoints used by order forms are not treated as a second standalone
   service-management screen.
8. Customer UI has quick segments, advanced filters, sorting, bulk selection,
   export, detail tabs, ownership actions and auto-link flows that the historical
   broad CRUD case did not enumerate.
9. Quote UI/backend status rules need a dedicated lock test: accepted/rejected
   quotes are not editable, and the backend total formula does not silently clamp
   every discount scenario.
10. Frontend phone/plate validators and backend validation are not identical for
    every entity. Invalid or duplicate responses must therefore be asserted at the
    UI/API boundary, not assumed from client-side validation alone.
11. Existing Playwright has basic CRUD/smoke coverage for several areas, but most
    cases only prove a happy path and do not prove reload persistence, error
    recovery or boundary values.

## Phase-next Playwright hardening backlog

The 31 previously Missing cases now have baseline automation. The export,
segment-delete, product-import, auto-link and duplicate-merge paths were
rechecked against live phase2 endpoints. The remaining work is depth hardening,
not an unautomated suite:

- P0: add full payment/bulk-payment mutation assertions and ownership conflict
  fixtures.
- P1: add accepted/rejected quote lock, PO over-limit/partial-receive, and
  duplicate-merge rollback assertions.
- P2/P3: expand statistics API error states, invalid size/employee date matrices,
  print/download browser events and responsive overlay/table assertions.

## Playwright headed setup and commands

The current playwright.config.ts has:

- Chromium as the preferred and only project.
- headless: false; local runs are headed by default.
- one worker locally to make browser/debug behavior deterministic.
- screenshot, trace and video retained on failure.
- local timeout 60 seconds; CI timeout 30 seconds.
- optional keep-open fixture capped at 30 seconds and disabled in CI.

Run from the frontend repository:

    npx playwright test --list

This lists tests without executing browsers and is the check for this phase.

    npx playwright test e2e/uat_missing_catalog.spec.ts e2e/uat_missing_order_customer.spec.ts e2e/uat_missing_po_segments.spec.ts --project=chromium --workers=1

Local/debug run: the browser is headed by default.

    PLAYWRIGHT_KEEP_OPEN=1 PLAYWRIGHT_KEEP_OPEN_MS=30000 npx playwright test e2e/uat_prompt.spec.ts --project=chromium --workers=1

The keep-open fixture waits at most 30 seconds after each test and is skipped when
CI is set. PLAYWRIGHT_HEADED=0 only disables local slow motion; it does not turn
on headless mode because this phase intentionally keeps headless false. In CI,
provide a visible browser display or Xvfb as appropriate.

The full phase command is also reproducible after the fixture/data strategy is in
place:

    PLAYWRIGHT_KEEP_OPEN=0 npx playwright test --project=chromium --workers=1 --reporter=list

## Phase handoff

## Missing suite đã bổ sung và đã chạy

Đã bổ sung 31 test có mã `ADM-*` còn thiếu trong ba spec:

- `e2e/uat_missing_catalog.spec.ts`: shell/dashboard, employee, category,
  supplier, product import và vehicle-size.
- `e2e/uat_missing_order_customer.spec.ts`: order service/product/multi-vehicle,
  payment/bulk payment và customer detail/ownership/delete/export/auto-link.
- `e2e/uat_missing_po_segments.spec.ts`: purchase-order list/create/receive/cancel,
  segment list/builder/CRUD, duplicate boundary và quote status/delete.

Các test có tạo dữ liệu đều dùng prefix UAT/E2E và đọc lại UI/API sau mutation.
Nhóm case cần dữ liệu cố định dùng
`../shine-autowerkz-server/database/fixtures/admin_ui_phase2.sql`
và `e2e/fixtures/product-import-phase2.xlsx`. Customer export hiện đi qua
endpoint CSV thật; segment CRUD/read-after-write, product import validate/import,
auto-link execute và duplicate merge/history đều được verify qua backend thật.

Hai lỗi code đã được sửa trong lượt này: response advice không còn bọc
`byte[]` của customer export, và `ResponseStatusException` của segment delete
được trả về đúng status thay vì rơi vào error dispatch/401. Đồng thời mapping
DTO merge/history frontend đã được đồng bộ với backend.

## Kết quả chạy test ngày 2026-09-18

Phase2 compose stack (frontend :3001, backend :8081, DB compose riêng) chạy
Chromium/headed, 1 worker:

| Suite | Kết quả |
|---|---:|
| e2e/uat_missing_catalog.spec.ts | 12/12 pass |
| e2e/uat_missing_order_customer.spec.ts | 10/10 pass |
| e2e/uat_missing_po_segments.spec.ts | 9/9 pass |
| Ba Missing suite mới | 31/31 pass |
| Regression/UAT suite cũ | 27/27 pass |
| Tổng cuối cùng | 58/58 pass |

Trong quá trình bổ sung có các failure harness đã được sửa: locator strict/nhầm
input, HTTP 204 khi DELETE/cancel, supplier fixture rỗng và helper chọn vehicle.
Các suite tạo UAT data giữ convention hiện tại của repository. Kết quả 58/58 ở
trên là baseline trước lượt fix; targeted rerun sau fix được ghi riêng dưới đây.

## Targeted retest sau khi fix và bổ sung fixture

Chỉ chạy các case liên quan tới hai bug và các nhánh vừa bổ sung fixture:

    docker exec -i shine-autowerkz-server-db-1 psql -U postgres -d alphawash_db_v3 -f - < ../shine-autowerkz-server/database/fixtures/admin_ui_phase2.sql
    PLAYWRIGHT_HEADED=0 PLAYWRIGHT_KEEP_OPEN=0 npx playwright test e2e/uat_missing_catalog.spec.ts e2e/uat_missing_order_customer.spec.ts e2e/uat_missing_po_segments.spec.ts --project=chromium --workers=1 --grep='ADM-(EMP-003|PROD-004|PROD-005|CUST-006|CUST-007|SEG-003|DUP-002)' --reporter=list

Kết quả targeted retest cuối: **7/7 pass** — `ADM-EMP-003`, `ADM-PROD-004`,
`ADM-PROD-005`, `ADM-CUST-006`, `ADM-CUST-007`, `ADM-SEG-003` và
`ADM-DUP-002`. Export trả `200 text/csv`; segment delete trả `200` cho record
vừa tạo; import persist `UATIMP001`; auto-link gắn `51B-5678`; duplicate merge
archive record phụ và đọc được log lịch sử.

DB verify sau run: `51A-1234` còn active, `51A 1234` được archive, merge log có
`SUCCESS`, `51B-5678` được gắn customer fixture và `UATIMP001` tồn tại. Schema
đã được đổi sang partial unique index chỉ áp dụng cho xe active; cleanup script
khôi phục index sau khi test để archived duplicate vẫn giữ normalized plate.

Files intended to change:

- docs/ADMIN_UI_TEST_CASES.md — detailed case catalog and phase2 fixture mapping.
- docs/ADMIN_UI_COVERAGE_MATRIX.md — this matrix and next-phase plan.
- docs/UAT_TEST_CASES.md and docs/memory.md — historical references aligned to
  the scope exclusion and redirected to this catalog.
- e2e/uat_prompt.spec.ts — route inventory aligned to this scope.
- e2e/uat_missing_admin.spec.ts — focused Missing coverage added in this run.
- e2e/missing_helpers.ts — shared login/order/customer fixtures.
- e2e/uat_missing_catalog.spec.ts — 12 catalog/master-data/import cases.
- e2e/uat_missing_order_customer.spec.ts — 10 order/customer cases.
- e2e/uat_missing_po_segments.spec.ts — 9 PO/segment/duplicate/quote cases.
- e2e/fixtures.ts and playwright.config.ts — headed/debug behavior only.
- e2e/fixtures/product-import-phase2.xlsx — real import fixture.
- ../shine-autowerkz-server/database/fixtures/admin_ui_phase2.sql — isolated DB fixture.
- ../shine-autowerkz-server/database/fixtures/admin_ui_phase2_cleanup.sql — restores the active-only plate index after fixture tests.

No production data is part of this phase; frontend/backend source changes listed
above include the verified export, segment error mapping, merge DTO paths and
soft-delete-safe vehicle plate uniqueness migration.
