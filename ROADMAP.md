# Lộ trình

1. Nâng độ chính xác C++: semantic pass toàn AST, thứ tự đánh giá, string, typedef/const, integer literals và formatting iostream; thêm differential/property-based testing.
2. Tách adapter/parser/runtime/explanation thành package, mô hình trace delta + checkpoint để giảm dung lượng; tăng dữ liệu sau khi đo hiệu năng.
3. Vector lồng nhau, pair, map/set và min heap đã có runtime/diagnostics/test. Tiếp theo là thêm overload và chuẩn hóa CV/type system, iterator map/set ổn định hơn, struct và mảng thô nhiều chiều; pointer chỉ sau khi có lifetime/ownership rõ và kiểm thử phù hợp.
4. Graph danh sách kề, Linked List/BST bằng chỉ số đã có hình từ trace. Tiếp theo là runtime struct/pointer, đồ thị có trọng số và Hash Table; không suy diễn pointer từ hình chỉ số.
5. Đã có 5 bài thực hành và so sánh Bubble/Insertion/Selection/Merge bằng số đếm trong C++. Tiếp theo mở rộng đề DFS, shortest path, quy hoạch động và nhiều bộ test; không suy đoán Big O cho code tùy ý.
6. Đã có prediction, replay debugger/breakpoint/watch, test suite và JSON backup. Tiếp theo là accessibility audit/focus trap sâu hơn, phiên debug có lưu trạng thái và tối ưu trace để tăng dữ liệu.
7. Python/JavaScript adapter chỉ khi có interpreter thật, guard, test và license phù hợp. C/C# sau cùng theo nguồn lực.

Hosting static miễn phí vẫn là mặc định. Không thêm dịch vụ thu phí hoặc API key như điều kiện để học. Xem xét compiler WASM đầy đủ khi đã đo download size, khả năng trace và giấy phép; không quảng cáo C++ hoàn chỉnh trước khi có kiểm chứng.
