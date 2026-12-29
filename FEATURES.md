# Tính năng

## Đã triển khai

- Giao diện tiếng Việt, dark/light, responsive, split editor/visualization có thể kéo thay đổi tỷ lệ trên desktop.
- CodeMirror: highlight cú pháp, số dòng, thụt lề, đóng ngoặc, tìm kiếm, dòng thực thi và dòng lỗi; Ctrl+Enter chạy.
- Bảng màu theo VS Code trong ảnh tham chiếu, font Consolas dễ đọc, indent guides, Tab/Shift+Tab với lề 4 dấu cách, Enter giữ lề và Esc rồi Tab thoát editor.
- Kiểm tra tĩnh khi gõ: gạch đỏ đúng token, tooltip, dấu ở gutter, danh sách lỗi, F8 điều hướng; cú pháp, biến/hàm chưa khai báo, duplicate, arity và một số lỗi kiểu/lvalue/scope. Tính năng C++ đã biết nhưng ngoài MVP hiển thị cảnh báo vàng. Không chạy code để lấy diagnostics.
- C++ interpreter AST trong Worker, có guard và terminate.
- Run, Stop, Reset, tiến/lùi, Phát/Tạm dừng, tốc độ, timeline, bộ đếm bước.
- Cột/ô mảng, index/value, trạng thái truy cập/ghi, scalar cards; thay đổi dựa theo trace thật.
- Biến, scope, bộ nhớ mô phỏng, khung hàm/tham số/local, lịch sử có thể chọn lại.
- Giải thích tiếng Việt từ dữ liệu; kết quả đúng/sai của điều kiện; trace loop updates và return.
- stdin điền trước; stdout tại bước đang chọn; lỗi có dòng/cột và trace từng phần.
- 29 bài mẫu có mô tả, chủ đề, độ khó, input/output và kiến thức; tìm kiếm thư viện. Thêm 12 bài DSA với vector/STL, prefix sum, two pointers, sliding window, BFS, heap và sàng nguyên tố.
- vector lồng nhau và pair/map/set với iterator, tham chiếu, size/capacity mô phỏng; stack LIFO, queue FIFO và priority_queue max heap có hình riêng từ snapshot thật.
- Tập con algorithm/numeric/cmath; long long chính xác bằng BigInt nội bộ, size_t 64 bit, const/auto, range-for, nhiều biến trong một khai báo. Tra cứu C++ / STL có ví dụ và giới hạn từng thư viện.
- Tự giữ bản sửa hiện tại vào Code đã lưu trước khi mở code khác; không đổi bài nếu lưu thất bại.
- Draft tự lưu, nhiều snippet, đổi tên/xóa, import/export .cpp, sao chép code, theme nhớ qua reload.
- Thống kê số sự kiện điều kiện, swap và ghi mảng. Complexity note chỉ cho bài mẫu đã biết.
- Offline sau khi service worker production đã cache đầy đủ. Không API AI bên ngoài, tài khoản, backend hoặc database máy chủ.
- Hỏi AI 0 đồng phí inference bằng WebLLM + Qwen2.5-Coder 1.5B trên WebGPU: câu hỏi tiếng Việt, đính kèm code/lỗi/snapshot tùy chọn, stream, dừng, xóa model cache. Chỉ tải khi chọn; không API key hoặc gửi code lên máy chủ. Cần thiết bị hỗ trợ và tải khoảng 869 MB lần đầu; không bảo đảm chất lượng như model cloud lớn.

## Chưa triển khai

Ngôn ngữ khác, đầy đủ C++/STL, struct/class, comparator class tùy biến, Beginner/Advanced Mode, suy luận Big O cho mã tùy ý, con trỏ C++ tổng quát, input tương tác lúc đang chạy, đồng bộ cloud, debugger native sửa process giữa chừng và lỗi semantic tĩnh toàn chương trình. Graph từ danh sách kề và Linked List/BST bằng chỉ số đã có; chưa có runtime struct/pointer tổng quát.

## Bàn học và công cụ

- Replay debugger: breakpoint gutter, chạy tới dòng/điểm dừng, step into/over/out dựa trên call stack, watch và dự đoán giá trị từ snapshot.
- Bộ test tối đa 10 ca, output diff, so khớp exact/token whitespace, hủy Worker, mở trực quan một ca.
- 25 bài thực hành với starter, gợi ý, lời giải, ca chuẩn và tiến độ local.
- So sánh Bubble/Insertion/Selection/Merge trên cùng tối đa 16 số, bộ đếm minh bạch trong C++ và mở code để kiểm chứng.
- Gợi ý CodeMirror, snippet, API STL và tên khai báo; Ctrl+Space/Enter; giữ Tab thụt lề.
- JSON backup/restore cho draft/snippet/theme/test/progress; kiểm tra schema, giữ bản nháp và rollback storage nếu lỗi.

Chi tiết và giới hạn: [LEARNING.md](LEARNING.md), [MAINTENANCE.md](MAINTENANCE.md).

## Độ bền và học DSA mở rộng

- 20 phiên bản trong IndexedDB; mọi đường mở tài liệu đều giữ code hiện tại; JSON kèm lịch sử và binding.
- Kiểm tra schema ngay khi đọc storage; dữ liệu lỗi được giữ nguyên và có xuất/cất bản gốc riêng. Không tự xóa bài khi storage lỗi.
- Trạng thái đã lưu/chưa lưu/xung đột; cảnh báo hai tab, chọn bản và giữ bản còn lại trong lịch sử khi có thể.
- Dung lượng ước tính, yêu cầu persistent storage theo khả năng trình duyệt và nhắc sao lưu sau một tuần; không coi lịch sử cục bộ là bản sao ngoài thiết bị.
- Focus trap, Escape và trả focus cho modal; graph kéo nền/nút, zoom, self-loop, cạnh vừa đọc và mảng cha, nhớ binding.
- Bí danh using/typedef, biểu thức điều kiện dạng giá trị, bitwise 32/64 bit, getline có delimiter ASCII; công khai giới hạn trong SUPPORTED_SYNTAX.md.
- Trace delta + checkpoint mỗi 64 bước, chia sẻ snapshot không đổi; giữ ngưỡng thực thi và tăng so sánh lên 16 phần tử sau kiểm thử.
- CI chạy cho PR; chỉ job deploy main có quyền Pages/OIDC. Dependabot kiểm tra npm và Actions mỗi tháng, không auto-merge.

## Sửa lỗi và bổ sung lần tiếp theo

- Preflight dùng chung diagnostics/runtime, chặn lỗi tĩnh trước khi chạy kể cả nhánh chết/hàm chưa gọi. Stream AST theo độ ưu tiên C++17; đọc cin đến EOF trong điều kiện.
- Khôi phục JSON dùng transaction lịch sử và hoàn tác localStorage; giữ bản trước khi nhập để tải về khi cần. Dữ liệu IndexedDB được kiểm tra schema/cách ly; Error Boundary tránh trang trắng và có xuất raw localStorage khẩn cấp.
- Thông báo bản mới, lưu bài trước khi kích hoạt service worker, không tự reload các tab còn lại; giữ cache shell bản hiện tại và một bản trước.
- 200 ca chuẩn cho 25 bài, input sinh có seed cố định, oracle độc lập và đối chiếu compiler.
- Bàn đồ thị có trọng số: 1–8 đỉnh, tối đa 16 cạnh, trọng số 0–1000; chương trình Dijkstra C++ có thể chỉnh, có parent/dist/nguồn/đích. Hình hỗ trợ pair adjacency, nhãn trọng số và tô đường từ snapshot.
