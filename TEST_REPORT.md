# Báo cáo kiểm thử

Ngày thực hiện: 2026-12-28. Mọi kết quả dưới đây chỉ được cập nhật sau khi lệnh chạy thật.

## Engine và compiler

Lần chạy đầu: **49/49 test pass**, Vitest 5.1.2, gồm unit/integration, thay đổi dữ liệu Bubble Sort, control flow, short circuit, phạm vi biến, input/output, string/scalar, tham trị, đệ quy, snapshot độc lập, parser và các guard/error.

10/10 bài mẫu đã compile với g++ C++17 và đối chiếu stdout thành công (một integration test duyệt cả 10). g++ chạy trên máy local; CI chạy lại nếu g++ có sẵn. Không suy rộng kết quả này thành tương đương toàn bộ C++.

## Browser

Lần đầu: 4/6 pass. Phát hiện draft lưu có độ trễ gây mất stdin khi reload ngay; đã sửa sang lưu tức thời. Một lần điều hướng dev server đầu tiên timeout khi khởi động; đang kiểm tra lại bằng production build. Không đánh dấu các ca thất bại này thành thành công.

Các ca: timeline/tiến-lùi/play/pause/tốc độ/output/input/reload; snippet CRUD/theme/hướng dẫn; sửa code/lỗi vượt chỉ số/reset/private requests. Chạy trên Chromium desktop và mobile giả lập iPhone 13; không tương đương kiểm thử Safari/iOS vật lý.

## Chất lượng và bảo mật

Lint và type-check/build đã chạy thành công trước khi bổ sung offline. Dependency audit sau nâng cấp Vitest: **0 vulnerabilities**. Không eval/Function, không expose host API cho C++; worker watchdog và guard có test. Kiểm tra request ngoài origin và pageerror được đưa vào E2E. Chưa có pentest độc lập hoặc fuzzing diện rộng.

## Kết quả trước triển khai

- **51/51** unit/integration pass; bổ sung ca từ chối Unicode char và tràn float.
- **10/10** Chromium E2E pass trên production preview, 5 desktop + 5 mobile: các ca trên, import/export, tìm bài mẫu, vòng lặp vô hạn/phục hồi, offline reload rồi chạy code.
- Lỗi offline do cache Vary/Origin đã sửa và kiểm thử lại thành công.
- Lint, type-check và build production thành công; audit **0 vulnerabilities**.
- Đã xem screenshot desktop/mobile và xác nhận trang không tràn ngang. Chưa kiểm thử trình duyệt Safari/Firefox hoặc thiết bị vật lý.

Kết quả workflow và smoke test website công khai sẽ được cập nhật sau triển khai; không coi phần trước triển khai là bằng chứng URL đã hoạt động.
