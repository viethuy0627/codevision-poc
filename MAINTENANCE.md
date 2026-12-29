# Duy trì CodeVision với chi phí dịch vụ 0đ

Website có thể được duy trì lâu dài, nhưng không có cam kết lưu trữ vĩnh viễn. Tài khoản/repository, cấu hình Pages, điều khoản và hạn mức của nhà cung cấp cần tiếp tục phù hợp.

## Những gì không cần duy trì trên máy cá nhân

- Đây là website tĩnh trên GitHub Pages. Tắt máy cá nhân hoặc đóng VS Code/Codex không làm bản đã triển khai ngừng hoạt động.
- C++ chạy trong Worker của trình duyệt người truy cập. Không có server compiler, database hoặc API trả phí phải thuê liên tục.
- Workflow hiện chạy khi push main hoặc khởi chạy thủ công. Không cần commit định kỳ để giữ bản website đã triển khai. Quy tắc GitHub vô hiệu hóa scheduled workflow sau 60 ngày không có hoạt động áp dụng cho lịch chạy Actions, không phải một hạn dùng 60 ngày của bản Pages hiện tại.
- AI là tùy chọn. Các phần học C++, test case và hình DSA không phụ thuộc vào việc tải được mô hình từ bên thứ ba.

## Giữ dữ liệu cá nhân

GitHub lưu mã nguồn ứng dụng, **không lưu code/tiến độ của từng người học**. localStorage có thể mất khi xóa dữ liệu website, đổi browser profile hoặc đổi thiết bị.

Mở **Bàn học & công cụ → Sao lưu & duy trì → Xuất toàn bộ dữ liệu .json**. Tệp bao gồm bản nháp, code đã lưu, theme, bộ test, tiến độ và bài đang luyện. Cache mô hình AI không nằm trong tệp. Cất bản JSON ở thư mục/ổ đĩa bạn quản lý, nhất là trước khi xóa dữ liệu hoặc chuyển máy.

Khôi phục kiểm tra định dạng trước khi ghi, gộp code đã lưu theo code + input, đổi ID bị trùng, giữ bản nháp hiện tại thành một snippet và tải lại trang. Nếu ghi storage thất bại, ứng dụng cố khôi phục nguyên các khóa gốc. Tệp giới hạn 8 MB; dữ liệu lớn cần xuất và dọn theo đợt. Source quá 30.000 ký tự vẫn có thể được sao lưu, nhưng giới hạn thực thi không thay đổi.

## Giữ khả năng chuyển nhà cung cấp

Giữ bản ZIP hoặc bản clone của repository, gồm source, package-lock, scripts, giấy phép và tài liệu. Khi cần chuyển hosting tĩnh, chạy `npm ci` rồi `npm run build`, đưa toàn bộ `dist` lên host HTTPS hỗ trợ module Worker. Base URL tương đối và tài nguyên ứng dụng tự host giúp giảm phụ thuộc đường dẫn hiện tại. Cần kiểm tra lại CSP, service worker và các ca E2E sau khi chuyển.

Không chỉ sao lưu thư mục `dist`: source và lockfile mới là phần cần để sửa, kiểm thử và tạo bản phát hành tiếp theo.

## Bảo trì khi cần cập nhật

1. Giữ repository công khai và kiểm tra Settings → Pages khi website không truy cập được. Xem log Actions trước khi sửa cấu hình.
2. Kiểm tra Security/Dependabot alerts của GitHub khi có thông báo; cập nhật dependency trên nhánh riêng và chạy lint/type-check/unit/native/browser tests trước khi đưa lên main.
3. Khi giao diện còn bản cũ, đóng các tab CodeVision rồi mở lại để service worker mới activate. Đừng xóa dữ liệu trình duyệt trước khi xuất JSON.
4. Nếu phát hành bị lỗi, revert commit lỗi và push main; pipeline kiểm tra và triển khai lại bản trước. Giữ bản dữ liệu cá nhân riêng khi thay đổi storage schema.

Hiện không dùng tên miền riêng phải gia hạn, máy chủ thuê, larger Actions runner, database hoặc quota API AI. Ngân sách 0đ là theo dịch vụ/hạn mức miễn phí hiện hành, không bao gồm điện, thiết bị và kết nối Internet của người dùng.

Nguồn chính thức: [GitHub Pages là dịch vụ tĩnh](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [khả dụng và hạn mức Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [vô hiệu hóa scheduled workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).
