# Tích hợp staging vào feature — 09/10/2026

Nhánh `integration/staging-production-20261009` được tạo từ feature và lấy chọn lọc phần bổ sung của staging. Không merge nguyên snapshot production.

Trạng thái: **review vòng 1, chưa sẵn sàng merge vào feature cho đến khi hoàn tất browser/UAT trên frontend đã khởi động sau build cuối**.

Base feature: `43f34234916cf615b1dc7508ca97d69693c40fc9`. Staging: `5800806bd85117b5aa5a24bde49f9adbd26f1c6a`.

## Đã tích hợp

- Quản lý danh mục dịch vụ, hiển thị danh mục động và bật lại dịch vụ đã ẩn. Mã danh mục không đổi khi sửa để giữ tham chiếu của dịch vụ.
- Quản lý hãng/dòng xe, tạo và sửa cỡ xe S/M/L/XL, sửa hãng/dòng xe khách hàng; các hook tương thích ApiResponse của feature, hook CarSize hỗ trợ thêm response raw.
- Sửa hóa đơn nhiều xe, giữ riêng thông tin và dịch vụ từng xe; cho phép thêm/xóa xe nháp chưa lưu.
- Chọn dịch vụ UUID cùng catalog cũ; gửi `serviceItemId`, đọc lại mã `SI_` và chặn chọn trùng UUID sau khi tải lại hóa đơn.
- Giữ giá ngoại lệ, ngày/giờ địa phương, trạng thái `PENDING` và bản in chưa thanh toán khi chọn Unpaid.
- Giữ appointments/blog, unwrap thống kê và phân nhóm khách hàng, cấu hình Docker/env/ignore, dependency và bộ kiểm thử của feature.

## Phần hoãn

- Phân trang staging chưa đưa vào: giữ tải đầy đủ để tìm kiếm/lọc và thanh toán hàng loạt tiếp tục xét toàn bộ hóa đơn.
- Backend chưa có hợp đồng xóa xe đã lưu trong hóa đơn. UI chỉ xóa xe nháp và không hiển thị thao tác xóa giả cho xe đã lưu.

## Kiểm tra

- Build production, TypeScript toàn dự án và ESLint các file sửa: đạt.
- 4 test contract: đạt; kiểm tra UUID create/update, giá ngoại lệ, catalog cũ, nhiều xe/sản phẩm, ngày địa phương, HH:mm:ss và Unpaid.
- Backend đối ứng: 34 test Java, 10 ca API thật và kiểm tra PostgreSQL/integrity đã đạt trên môi trường cô lập của task.
- 5/6 ca browser mới đã đạt khi đọc trực tiếp static assets của build cuối: UUID invoice M/XL (giá, Unpaid, ngày và bản in), tạo danh mục/hãng + mã danh mục không đổi, sửa size XL từ ApiResponse, bật lại dịch vụ ẩn/danh mục động. Mock dùng endpoint chính xác để không nhầm `/services` với `/quick-invoice/services`.
- Harness chỉ khi `PLAYWRIGHT_FRESH_STATIC=1` đọc file có thật trong `.next/static`, kiểm tra đường dẫn nằm trong thư mục này; HTML/API vẫn lấy từ server thử nghiệm. Đây là kiểm tra build artifact, không xác nhận triển khai server bình thường đã đạt.
- Ca multi-vehicle browser và retained UAT còn bị chặn: tiến trình Next cổng 3001 khởi chạy trước build cuối, trả 404 cho chunk mới; HTML dynamic còn tham chiếu chunk cũ không có trong build cuối. Guard dừng fallback khi không có file, không thay thế bằng chunk đoán.
- Retained run mới: **4 đạt, 1 chủ động bỏ qua, 2 bị chặn runtime, 28 chưa chạy**. Ca đạt: `AUTH-02` đăng nhập trống; `BLOG-04` malformed generation; `app` màn hình đăng nhập; `app` đăng nhập và dashboard API thật. Hai ca bị chặn: `app` tải orders/services; `app` tải model sau chọn hãng. `API-05` database outage bỏ qua vì ngoài phạm vi môi trường này. Cần chạy lại đủ 35 ca sau khi frontend khởi động sau build cuối.

## Lệnh kiểm tra và chạy lại

Đã chạy các file `staging-contracts.spec.ts`, `staging-ui.spec.ts` và 6 suite retained: `app.spec.ts`, `uat_fix.spec.ts`, `uat_financial_inventory.spec.ts`, `uat_missing_order_customer.spec.ts`, `uat_missing_po_segments.spec.ts`, `acceptance/release-regressions.spec.ts`. Bộ retained được dừng khi HTML dynamic tham chiếu chunk cũ không có thật; chưa xác nhận finance/inventory/order/customer/PO/segments.

Thiết lập browser cache của môi trường thử nghiệm trong PowerShell:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $env:TEMP 'shine-integration-20261009\browsers'
```

Các lệnh đã chạy:

```powershell
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/eslint.cmd e2e/fresh-static.ts e2e/fixtures.ts e2e/integration/staging-ui.spec.ts e2e/acceptance/release-regressions.spec.ts
node_modules/.bin/playwright.cmd test e2e/integration/staging-contracts.spec.ts --config=playwright.integration.config.ts --output=test-results/frontend-contract-final --reporter=list
$env:PLAYWRIGHT_FRESH_STATIC = '1'
node_modules/.bin/playwright.cmd test e2e/integration/staging-ui.spec.ts --config=playwright.integration.config.ts --output=test-results/frontend-mock-fresh-final --reporter=list --max-failures=3
node_modules/.bin/playwright.cmd test e2e/app.spec.ts e2e/uat_fix.spec.ts e2e/uat_financial_inventory.spec.ts e2e/uat_missing_order_customer.spec.ts e2e/uat_missing_po_segments.spec.ts e2e/acceptance/release-regressions.spec.ts --config=playwright.integration.config.ts --output=test-results/frontend-retained-fresh --reporter=list --max-failures=8
```

Sau khi frontend cổng 3001 khởi động sau build cuối, chạy bình thường, bỏ fallback:

```powershell
Remove-Item Env:PLAYWRIGHT_FRESH_STATIC -ErrorAction SilentlyContinue
node_modules/.bin/playwright.cmd test e2e/integration/staging-ui.spec.ts --config=playwright.integration.config.ts --output=test-results/frontend-mock-normal --reporter=list
node_modules/.bin/playwright.cmd test e2e/app.spec.ts e2e/uat_fix.spec.ts e2e/uat_financial_inventory.spec.ts e2e/uat_missing_order_customer.spec.ts e2e/uat_missing_po_segments.spec.ts e2e/acceptance/release-regressions.spec.ts --config=playwright.integration.config.ts --output=test-results/frontend-retained-normal --reporter=list
```

Không dùng env/API production. Nhánh này phục vụ review; chưa merge vào feature khi browser/UAT còn chưa hoàn tất.
