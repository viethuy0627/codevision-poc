# Triển khai và vận hành

Hướng dẫn tồn tại lâu dài, xuất/khôi phục dữ liệu và chuyển hosting: [MAINTENANCE.md](MAINTENANCE.md). Website tĩnh không cần máy cá nhân chạy liên tục; dữ liệu học tập trong localStorage cần bản JSON riêng.

- Website đã triển khai và xác minh: https://viethuy0627.github.io/codevision-poc/
- Repository riêng public: https://github.com/viethuy0627/codevision-poc
- Workflow: `.github/workflows/pages.yml`.
- Nguồn triển khai: GitHub Actions → artifact `dist` → GitHub Pages, HTTPS, không phụ thuộc máy cá nhân.
- AI tùy chọn chạy bằng GPU của người đang truy cập, không phải backend trên máy chủ hoặc máy tác giả. Không phí inference/API; weights tải trực tiếp từ kho công khai và cache trình duyệt. Xem AI_LOCAL.md về điều kiện thiết bị, tải lần đầu và giấy phép.
- Vite dùng base `./`; module/worker và service worker resolve cùng thư mục dự án, phù hợp `/codevision-poc/`.

## Chi phí và hạn mức đã kiểm tra 2026-12-28

GitHub Free hỗ trợ Pages cho public repository. Runner GitHub-hosted tiêu chuẩn miễn phí cho public repository. Chỉ dùng `ubuntu-latest` tiêu chuẩn; không dùng larger runner, paid environment, domain riêng, database hay API AI. Không giao dịch tài chính, không thêm thẻ, không bật gói trả phí. Dự kiến 0 đồng trong chính sách và hạn mức miễn phí còn được cung cấp.

Nguồn chính thức:

- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://docs.github.com/en/actions/concepts/billing-and-usage
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

Pages có giới hạn website 1 GB, soft bandwidth 100 GB/tháng và timeout deployment 10 phút theo tài liệu. Không dùng như dịch vụ thương mại giao dịch hay thực thi backend. Build hiện nhỏ hơn nhiều so với 1 GB. Free service không có cam kết miễn phí vĩnh viễn/SLA; nếu nhà cung cấp đổi chính sách cần đánh giá lại. Website không có server phải duy trì; Dependabot kiểm tra dependency hàng tháng bằng dịch vụ GitHub.

## Pipeline

Push main / PR / workflow_dispatch → npm ci từ lockfile → lint → type-check → unit/integration + g++ → audit mức high → build (license notices + offline cache) → Chromium desktop/mobile E2E trên production preview → upload Pages artifact → deploy. Chỉ deploy khi các kiểm tra trước vượt qua. Actions pin commit SHA chính thức; không dùng action deploy bên thứ ba. PR chỉ kiểm tra và không upload/deploy Pages. Job kiểm tra chỉ có contents read; quyền pages write/id-token write chỉ cấp cho job deploy main, token OIDC không đi vào ứng dụng.

## Rollback

Revert commit lỗi và push main để pipeline kiểm tra rồi triển khai lại. Có thể chạy lại workflow của commit đã biết tốt qua Actions. Khi file `sw.js` thay đổi, service worker mới cache tài nguyên theo hash; đóng các tab cũ và mở lại để activate bản mới. Cache cũ chỉ bị dọn sau khi worker mới activate thành công. IndexedDB mới dùng schema v1; bản nháp cũ được đọc tương thích và gắn revision khi thay đổi, backup cũ không có history vẫn nhập được.

## Kiểm tra sau triển khai

HTTP 200, asset/worker tải từ `/codevision-poc/`, chạy nhập/xuất, sort, đệ quy, tiến/lùi, lưu/reload, mobile không tràn, không request ra ngoài origin, không pageerror. Kết quả thực tế và link workflow ghi tại TEST_REPORT.md. Không đặt credential trong repository, file env, artifact hoặc log.
