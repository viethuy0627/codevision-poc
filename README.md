# CodeVision

**Write code. See how it works.** Trực quan hóa quá trình thực thi C++ bằng tiếng Việt, chạy trong trình duyệt.

- Website: https://viethuy0627.github.io/codevision-poc/
- Source: https://github.com/viethuy0627/codevision-poc
- CI/CD: https://github.com/viethuy0627/codevision-poc/actions

MVP dùng interpreter AST cho tập con C++, không phải compiler C++ hoàn chỉnh. Không cần tài khoản, API key, máy chủ thực thi hay database. Chỉ C++ được hỗ trợ. Các mô phỏng thay đổi theo code và dữ liệu thật, không có trace mẫu hard-code.

## Sử dụng

Chọn một trong **28 bài mẫu**, sửa code, nhập stdin rồi nhấn **Chạy code** hoặc Ctrl+Enter. Phát/tạm dừng, tiến/lùi, kéo timeline và chọn tốc độ. Biến, vector, mảng, stack/queue, max heap, console, lịch sử và call stack đồng bộ theo snapshot.

Code được lưu tự động trên trình duyệt; mục Lưu hỗ trợ nhiều đoạn code, đổi tên và xóa. Import/export .cpp để chuyển thiết bị. Không xóa dữ liệu trình duyệt nếu chưa xuất bản sao. Offline hoạt động sau khi service worker cache đầy đủ tài nguyên bản production; lần tải đầu cần mạng.

Editor dùng bảng màu gần VS Code Dark+, font Consolas 16px trên desktop, 14px trên mobile. **Tab** chèn dấu cách tới cột chia hết cho 4; **Shift+Tab** lùi lề; chọn nhiều dòng rồi Tab để thụt cả khối. Enter tự giữ lề. **Esc rồi Tab** chuyển focus ra ngoài editor. **F8** tới lỗi tiếp theo, **Ctrl+Shift+M** mở danh sách lỗi. Gạch đỏ/tooltip và dòng trạng thái tự cập nhật sau khoảng 220ms ngừng gõ; không cần chạy chương trình.

## Học DSA với thư viện C++

**Tra cứu C++ / STL** ngay trong web có ví dụ, phương thức được hỗ trợ và nút mở bài học:

- `vector<T>`: khởi tạo rỗng, danh sách, kích thước/giá trị, bản sao hoặc khoảng iterator; thêm/xóa, resize/reserve, size/capacity, truy cập phần tử và iterator.
- `stack<T>`, `queue<T>`, `priority_queue<T>` max heap: push/pop, đọc đầu/cuối/đỉnh, hình dữ liệu thật theo từng bước.
- `<algorithm>`: sort/stable_sort, reverse, rotate, fill, find/count, lower/upper_bound, binary_search, min/max_element, is_sorted, unique/remove, distance, begin/end, swap/min/max.
- `<numeric>`, `<cmath>`: accumulate, iota, gcd/lcm, abs/sqrt/pow. `long long` dùng số nguyên 64 bit chính xác, `size_t` không dấu 64 bit; hỗ trợ `auto`, `const`, tham chiếu, range-for và khai báo nhiều biến.
- Bài mới: vector động/nhập liệu, sort + unique, prefix sum, two pointers, sliding window, stack dấu ngoặc, queue, heap, BFS, sàng nguyên tố và truyền vector bằng tham chiếu.

Hỗ trợ vector lồng nhau, pair, map/set và min heap; struct/pointer C++ tổng quát chưa có. Capacity là mô phỏng, các overload STL được hỗ trợ có giới hạn, string indexing chỉ ASCII. Xem [SUPPORTED_SYNTAX.md](SUPPORTED_SYNTAX.md). Các thư viện này tích hợp trong interpreter, không tải compiler hoặc dịch vụ bên ngoài. Khi đổi bài mẫu, bản sửa hiện tại được giữ trong Code đã lưu nếu chưa có bản trùng; nếu lưu thất bại thì giữ nguyên editor.

## Bàn học, debug và dữ liệu lâu dài

Mở **Bàn học & công cụ** để chạy tối đa 10 test case, xem diff output, luyện 5 bài có gợi ý/test chuẩn/tiến độ, so sánh 4 thuật toán sắp xếp trên cùng dữ liệu, và xuất/khôi phục dữ liệu JSON. **Debug & dự đoán** có breakpoint trên gutter, bước vào/qua/thoát hàm, chạy tới dòng, theo dõi biến và câu hỏi từ trace. Editor có gợi ý Ctrl+Space và snippet for/if.

Các bài mới có Graph từ danh sách kề thật, Linked List/BST bằng chỉ số, map/set và pair min heap. Website không cần bật máy cá nhân để tồn tại; hosting miễn phí phụ thuộc tài khoản, repository, chính sách và hạn mức. Xem [hướng dẫn học](LEARNING.md) và [duy trì/sao lưu](MAINTENANCE.md).

## Hỏi AI miễn phí về code

Nhấn **Hỏi AI → Tải AI miễn phí**, rồi đặt câu hỏi bằng tiếng Việt. AI có thể đọc code đang sửa, lỗi và snapshot đang xem khi bật ô đính kèm. Có trả lời từng phần, Dừng trả lời, Giải phóng GPU và Xóa mô hình. Đóng khung AI sẽ kết thúc worker và giải phóng bộ nhớ; hội thoại không lưu lên cloud.

Dùng **Qwen2.5-Coder 1.5B + WebLLM/WebGPU** ngay trên thiết bị. Không backend inference, API key, quota API, đăng nhập hay gói dùng thử. Lần đầu tải khoảng **869 MB weights** và một ít tài nguyên runtime từ Hugging Face/MLC; cần mạng, chỗ trống và khoảng 2 GB bộ nhớ GPU khả dụng. Máy/trình duyệt không có WebGPU vẫn dùng đầy đủ phần C++ cơ bản. Khi AI đã nạp, có thể tiếp tục hỏi lúc mất mạng. Khởi động lại offline phụ thuộc việc trình duyệt còn giữ đủ cache.

Mô hình nhỏ có thể sai hoặc chậm, không tương đương các mô hình cloud lớn. Code dài được rút gọn quanh dòng đang xem và ghi rõ trong ngữ cảnh. AI chỉ đề xuất/giải thích; không tự sửa hoặc thực thi code, không thay đổi kết quả trace của interpreter. Model/runtime có giấy phép Apache-2.0 và revision ghim cố định. Chi tiết: [AI_LOCAL.md](AI_LOCAL.md).

## Phát triển

Node.js 24, npm, g++ (tùy chọn để đối chiếu compiler).

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Không cần biến môi trường hay secret cho ứng dụng. CI dùng quyền Pages/OIDC do GitHub cung cấp, không nhúng credential vào build.

## Tài liệu

- [Kiến trúc](ARCHITECTURE.md)
- [Tính năng](FEATURES.md)
- [Cú pháp và khác biệt](SUPPORTED_SYNTAX.md)
- [Kiểm thử thực tế](TEST_REPORT.md)
- [Triển khai, chi phí và rollback](DEPLOYMENT.md)
- [Lộ trình](ROADMAP.md)
- [Giấy phép dependency](THIRD_PARTY_LICENSES.md)

Source dự án phát hành theo MIT. Không bảo đảm tương đương compiler với mọi chương trình C++; tham khảo các giới hạn đã công khai trước khi dùng để học ngữ nghĩa nâng cao.
