# Bàn học và công cụ

Mở biểu tượng quyển sách trên thanh công cụ, hoặc **Bàn học & công cụ** trong sidebar. Tất cả phần dưới chạy trong trình duyệt và có thể dùng offline sau khi tài nguyên ứng dụng đã được cache.

## Test case

- Thêm tối đa 10 ca, mỗi ca có tên, stdin và output mong đợi. Chạy từng ca hoặc toàn bộ trên code đang mở.
- Mặc định bỏ khác biệt khoảng trắng như nhiều bài chấm thuật toán. Bỏ chọn để so khớp chính xác sau khi chuẩn hóa CRLF thành LF. Ca chuẩn mới có giải thích trường hợp biên khi chưa đạt; lỗi runtime có gợi ý kiểm tra theo nhóm lỗi (không gọi AI). Kết quả giữ input, output thực tế, lỗi có dòng và vị trí khác biệt đầu tiên trong output gốc.
- Mỗi ca khởi tạo Worker mới. Dừng hủy ca đang chạy; đóng cửa sổ cũng hủy công việc. Các ca chưa chạy không được coi là đạt hoặc sai.
- **Xem trực quan ca này** mở trace của code hiện tại với stdin tương ứng.
- Bộ test công khai cho tự học, không phải hệ thống thi có test bí mật hay cơ chế chống gian lận. Giới hạn engine áp dụng cho từng ca: source 30k ký tự, 2.500 bước, 50k operations, 2,5 giây runtime/watchdog 6 giây, trace 12 MB.

## Bài tập

25 bài thực hành theo 6 chủ đề: nhập môn, vector/STL, cấu trúc dữ liệu, tìm kiếm/kỹ thuật, đồ thị và quy hoạch động. Có BFS/DFS/Dijkstra/Kahn, prefix sum, hai con trỏ, sliding window, Fibonacci/cầu thang/đổi xu/LIS/balo 0/1. Tìm theo tên/đề và lọc theo chủ đề hoặc tiến độ. Mỗi bài có đề, code khởi đầu, 3 mức gợi ý, lời giải tham khảo và 8 test chuẩn: 3 ca cơ bản + 5 input sinh từ seed cố định. Tổng 200 ca được đối chiếu g++ C++17; test công khai không bảo đảm mọi lời giải đều đúng ngoài các ca đã chạy.

**Bắt đầu** sao lưu code đang sửa rồi mở code khởi đầu. Sau khi viết, vào Bộ test case và chọn **Chấm bài**. Tiến độ chỉ cập nhật khi bộ test chuẩn của bài chạy xong, không dựa vào các ca tự chỉnh. Chấm bài chuẩn bỏ khác biệt khoảng trắng. Lời giải xem riêng; mở lời giải không tự đánh dấu hoàn thành. Tiến độ/lần chấm lưu cục bộ và có trong bản JSON sao lưu.

## Debug và dự đoán

Mở **Debug & dự đoán** bên trên timeline. Click gutter bên trái số dòng hoặc dùng nút Đặt/bỏ điểm dừng tại dòng con trỏ.

- Bước vào/qua/thoát hàm dựa trên dòng và ID/depth của call stack thực tế.
- Tới điểm dừng nhảy đến lần đi vào dòng tiếp theo. Phát lại cũng dừng khi gặp điểm dừng. Chạy tới dòng có thể tìm bước kế tiếp ở dòng đó, hoặc quay tới lần đầu nếu không còn bước phía sau.
- Ghim các tên biến để theo dõi; khi ra khỏi scope hiển thị Ngoài phạm vi. Khi đệ quy có nhiều biến cùng tên, các giá trị được liệt kê cùng phạm vi.
- Dự đoán hỏi một giá trị thay đổi ở snapshot tương lai. Câu trả lời và giải thích lấy từ trace thật; có nút chuyển đến bước đó sau khi xem đáp án.

Đây là **debug phát lại lịch sử**, không phải debugger native tạm dừng process C++ để sửa bộ nhớ giữa chừng. Code chạy trong Worker để tạo trace trước. Sửa code xóa các điểm dừng cũ nhằm tránh áp vào dòng đã thay đổi; điểm dừng/watch/prediction hiện là trạng thái của phiên đang mở.

## Gợi ý editor

Ctrl+Space mở gợi ý, Enter chấp nhận. Có tên đã khai báo, API STL với mô tả tham số cơ bản, thuộc tính pair và snippet for/if. Khi code chưa hoàn chỉnh, tên được tìm theo mẫu khai báo; đây không phải language server C++ đầy đủ. Gợi ý không thực thi code; linter là bộ kiểm tra riêng. Tab vẫn ưu tiên thụt lề 4 cột.

## So sánh thuật toán

Chọn Bubble, Insertion, Selection hoặc Merge Sort và nhập cùng một dãy tối đa 16 số int. Hai chương trình C++ được tạo rồi chạy qua cùng interpreter. Xem/mở code để kiểm chứng bộ đếm:

- `comparisons`: số so sánh giữa phần tử/giá trị đang sắp xếp; không đếm điều kiện điều khiển vòng lặp.
- `writes`: số lần ghi vào dãy `a`; không tính biến tạm hay ghi buffer phụ.

Không dùng thời gian trình duyệt để tuyên bố benchmark. Complexity note chỉ mô tả thuật toán mẫu, không suy luận Big O cho code tùy ý. Giới hạn 16 phần tử được kiểm thử với dãy đảo ngược và nhiều giá trị trùng sau khi dùng trace dạng gọn; các guard còn lại vẫn áp dụng.

## Hình cấu trúc dữ liệu

Chọn biến đang xem, rồi **Chế độ hình cấu trúc**:

- Dữ liệu: vector lồng nhau dạng bảng; pair có first/second; map có khóa/giá trị; set là tập có thứ tự; heap có min/max đúng cấu hình.
- Đồ thị: mỗi hàng của vector lồng nhau là danh sách chỉ số nút kề. Mũi tên phản ánh cạnh; chọn mảng visited để tô trạng thái từ snapshot. Không tự suy đoán ma trận kề.
- Linked list: mảng đang xem chứa giá trị; chọn mảng next và biến head. Chỉ số -1 biểu diễn rỗng.
- Cây/BST: chọn mảng giá trị, left/right và root. Hình phản ánh liên kết đã chọn, không tự sửa cây hoặc giả định mọi cây đều có tính chất BST.

Dùng nút +/- để zoom (50–300%), kéo nền để pan hoặc kéo nút đổi bố cục; focus nút rồi dùng phím mũi tên cũng được. Đặt lại hình xóa dịch chuyển/zoom. Cạnh vàng là phần tử danh sách kề vừa được đọc; chọn mảng cha để tô cây khám phá/đường đi có trong snapshot (không tự suy đoán). Binding được nhớ trên thiết bị và có trong JSON.

Các hình liên kết dùng **chỉ số**, chưa thực thi struct/pointer C++ tổng quát. Có 3 bài mẫu riêng cho BFS danh sách kề, Linked List chỉ số và BST chỉ số. Hình tối đa 20 nút/80 cạnh graph, heap 31 nút; cảnh báo liên kết vượt chỉ số hoặc chu trình, dữ liệu đầy đủ vẫn ở bảng Biến. Bảng vector lồng nhau giới hạn 32 hàng × 32 cột khi hiển thị.

## Bàn đồ thị có trọng số

Mở Bàn học → Đồ thị có trọng số. Nhập n, nguồn, đích và các dòng u v w. Mỗi dòng là cạnh có hướng; nhập cả hai chiều nếu muốn vô hướng. Giới hạn 1–8 đỉnh/16 cạnh/trọng số nguyên 0–1000; không cho trọng số âm vì Dijkstra không áp dụng. Nút Mở Dijkstra và trực quan giữ bài đang viết trước khi mở chương trình C++ thật.

Hình nhận vector<vector<pair<int,int>>> với pair<đỉnh, trọng số>, nhãn cạnh, biến nguồn, mảng dist/parent/settled và đích xem đường. Path truy theo parent ở snapshot hiện tại, kiểm tra chu trình và cạnh tồn tại; chưa khẳng định tối ưu ở bước trung gian. Đổi đích xem hình không chạy lại thuật toán; đổi nguồn trong chương trình phải chạy lại. Khoảng cách INF của ví dụ là 1000000. Nút Đến bước cuối rồi Bước trước hai lần quay về local trước khi main kết thúc.
