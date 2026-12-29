# Duy trì CodeVision với chi phí dịch vụ 0đ

Website có thể được duy trì lâu dài, nhưng không có cam kết lưu trữ vĩnh viễn. Tài khoản/repository, cấu hình Pages, điều khoản và hạn mức của nhà cung cấp cần tiếp tục phù hợp.

## Những gì không cần duy trì trên máy cá nhân

- Đây là website tĩnh trên GitHub Pages. Tắt máy cá nhân hoặc đóng VS Code/Codex không làm bản đã triển khai ngừng hoạt động.
- C++ chạy trong Worker của trình duyệt người truy cập. Không có server compiler, database hoặc API trả phí phải thuê liên tục.
- Workflow hiện chạy khi push main, mở/cập nhật PR hoặc khởi chạy thủ công. Không cần commit định kỳ để giữ bản website đã triển khai. Quy tắc GitHub vô hiệu hóa scheduled workflow sau 60 ngày không có hoạt động áp dụng cho lịch chạy Actions, không phải một hạn dùng 60 ngày của bản Pages hiện tại.
- AI là tùy chọn. Các phần học C++, test case và hình DSA không phụ thuộc vào việc tải được mô hình từ bên thứ ba.

## Giữ dữ liệu cá nhân

GitHub lưu mã nguồn ứng dụng, **không lưu code/tiến độ của từng người học**. localStorage có thể mất khi xóa dữ liệu website, đổi browser profile hoặc đổi thiết bị.

Mở **Bàn học & công cụ → Sao lưu & duy trì → Xuất toàn bộ dữ liệu .json**. Tệp bao gồm bản nháp, code đã lưu, theme, bộ test, tiến độ, bài đang luyện, binding hình và tối đa 20 phiên bản IndexedDB. Các mục dữ liệu lỗi/kho bản gốc cần xuất riêng trong Phục hồi dữ liệu. Cache mô hình AI không nằm trong tệp. Cất bản JSON ở thư mục/ổ đĩa bạn quản lý, nhất là trước khi xóa dữ liệu hoặc chuyển máy.

Khôi phục kiểm tra định dạng trước khi ghi, gộp code đã lưu theo code + input, đổi ID bị trùng, giữ bản nháp hiện tại thành một snippet và tải lại trang. Trước khi ghi, app cất bản sao workspace/lịch sử vào Kho dữ liệu gốc đã cất (workspace-before-import). Ghi lịch sử dùng một transaction chưa commit cho tới khi ghi localStorage thành công. Nếu một phía lỗi, history abort và các khóa gốc được hoàn tác; khi trình duyệt tiếp tục từ chối ghi, có thể tải bản JSON trước khi nhập từ kho phục hồi. Không có giao dịch nguyên tử chung giữa hai API khi trình duyệt/máy bị tắt đột ngột. Tệp giới hạn 32 MB; dữ liệu lớn cần xuất và dọn theo đợt. Source quá 30.000 ký tự vẫn có thể được sao lưu, nhưng giới hạn thực thi không thay đổi.

## Giữ khả năng chuyển nhà cung cấp

Giữ bản ZIP hoặc bản clone của repository, gồm source, package-lock, scripts, giấy phép và tài liệu. Khi cần chuyển hosting tĩnh, chạy `npm ci` rồi `npm run build`, đưa toàn bộ `dist` lên host HTTPS hỗ trợ module Worker. Base URL tương đối và tài nguyên ứng dụng tự host giúp giảm phụ thuộc đường dẫn hiện tại. Cần kiểm tra lại CSP, service worker và các ca E2E sau khi chuyển.

Không chỉ sao lưu thư mục `dist`: source và lockfile mới là phần cần để sửa, kiểm thử và tạo bản phát hành tiếp theo.

## Bảo trì khi cần cập nhật

1. Giữ repository công khai và kiểm tra Settings → Pages khi website không truy cập được. Xem log Actions trước khi sửa cấu hình.
2. Dependabot đề xuất cập nhật npm/Actions mỗi tháng (không auto-merge); CI chạy đầy đủ trên PR, PR không được deploy. Kiểm tra Security/Dependabot alerts của GitHub khi có thông báo; cập nhật dependency trên nhánh riêng và chạy lint/type-check/unit/native/browser tests trước khi đưa lên main.
3. Khi có thông báo bản mới, nhấn Lưu bài và cập nhật. App giữ bài rồi kích hoạt worker/tải lại tab này; tab khác vẫn chờ người dùng lưu. Khi nâng từ bản cũ chưa có thông báo hoặc worker lỗi, đóng/mở lại các tab. Cache giữ shell hiện tại và một phiên bản trước; không đảm bảo tải lại lazy asset của nhiều phiên bản quá cũ. Đừng xóa dữ liệu trình duyệt trước khi xuất JSON.
4. Nếu phát hành bị lỗi, revert commit lỗi và push main; pipeline kiểm tra và triển khai lại bản trước. Giữ bản dữ liệu cá nhân riêng khi thay đổi storage schema.

Hiện không dùng tên miền riêng phải gia hạn, máy chủ thuê, larger Actions runner, database hoặc quota API AI. Ngân sách 0đ là theo dịch vụ/hạn mức miễn phí hiện hành, không bao gồm điện, thiết bị và kết nối Internet của người dùng.

Nguồn chính thức: [GitHub Pages là dịch vụ tĩnh](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [khả dụng và hạn mức Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [vô hiệu hóa scheduled workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows).

## Lịch sử và dữ liệu lỗi

Sau khi ngừng gõ 1,2 giây, app giữ một phiên bản IndexedDB; trước khi mở code khác cũng cất bản hiện tại. Lịch sử tối đa 20 phiên bản, là kho luân phiên dùng chung, không phải lịch sử từng tệp vĩnh viễn. Khôi phục phiên bản giữ bản đang viết trước. Dữ liệu này có thể mất khi trình duyệt thu hồi/xóa origin.

Schema được kiểm tra lúc khởi động; lỗi JSON hoặc sai kiểu dùng giá trị an toàn, giữ raw nguyên và chặn ghi mục lỗi. Phục hồi cho xuất raw, hoặc cất vào kho bản gốc rồi đặt lại. Kho raw tối đa 10 mục, không nằm trong JSON; hãy tải riêng khi cần. Khi IndexedDB bị chặn/đầy, app báo và không xóa bản gốc để giả vờ phục hồi thành công.

Trạng thái lưu chỉ phản ánh localStorage, không bảo đảm bạn đã có bản sao ngoài thiết bị. Hai tab khác nội dung sẽ cảnh báo và cho giữ bản của tab này hoặc mở bản mới nhất sau khi cất bản còn lại. Không cam kết hòa trộn hai lượt ghi đúng đồng thời; xuất cả hai nếu cần. Dung lượng ước tính gồm cache offline/AI. Nút lưu bền vững có thể được trình duyệt chấp nhận hoặc từ chối; kể cả được cấp, người dùng vẫn có thể xóa dữ liệu. App nhắc xuất JSON sau 7 ngày tính từ lần yêu cầu tải gần nhất, không kiểm tra được tệp đã lưu thực sự.

Lịch sử và kho raw cũng được kiểm tra schema khi đọc IndexedDB. Bản sai kiểu được cất raw rồi mới loại khỏi danh sách hoạt động; nếu không cất được thì không xóa gốc. Nếu lỗi render ngoài dự kiến, màn hình phục hồi cho xuất chuỗi localStorage gốc, không phải JSON học tập có thể nhập trực tiếp.
