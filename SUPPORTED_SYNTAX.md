# C++ được hỗ trợ trong MVP

Đây là **tập con giáo dục**, không phải implementation chuẩn C++17. Chỉ quảng bá C++ đang chạy thật. Python, JavaScript, C, C# chưa hỗ trợ.

## Hỗ trợ

| Nhóm     | Cú pháp                                                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Điểm vào | `int main()` không tham số; main mặc định return 0                                                                                             |
| Header   | `#include <iostream>`, `<string>`, `<algorithm>`; `using namespace std;`; tên `std::cout`, `std::cin`, `std::endl`, `std::string`, `std::swap` |
| Kiểu     | int 32 bit có kiểm tra tràn; double/float; bool; char ASCII; string                                                                            |
| Khai báo | Một biến mỗi câu lệnh; có/không initializer; biến local không khởi tạo bị báo lỗi khi đọc; global zero initialized; string mặc định rỗng       |
| Toán tử  | `+ - * / %`, `== != < > <= >=`, `&&                                                                                                            |     | !`, `= += -= *= /= %=`, prefix/postfix `++ --`, ngoặc |
| Luồng    | `if/else`, `for`, `while`, `break`, `continue`, khối `{}` và scope                                                                             |
| Hàm      | Định nghĩa trước/sau main, tham số scalar theo giá trị, return, void, đệ quy; tối đa 16 tham số                                                |
| Mảng     | Một chiều, kích thước 1–256; `int a[4]={5,3,8,1};`, `int a[]={5,3,8,1};`, `a[i]`, gán phần tử, `swap` hai scalar cùng kiểu                     |
| I/O      | `cin >> x >> y;`, `cout << expression << endl;` với stdin điền trước khi chạy                                                                  |
| Chuỗi    | Literal, biến string, nối string + string, so sánh, cin một từ, cout                                                                           |
| Khác     | Chú thích `//`, `/* */`, escape `\n \t \r \\ \" \' \0`                                                                                         |

## Chưa hỗ trợ

Vector, STL khác, struct/class, template, con trỏ, tham chiếu, cấp phát động, mảng hai chiều, truyền mảng vào hàm, indexing/method string, getline, file I/O, macro, exception, do/while, switch, ternary, bitwise/shift, cast, const, auto, long/short/unsigned, overload/prototype, tham số mặc định, multi-declaration `int a,b`, initializer chỉ bằng `{}` không có `=`, literal số mũ/hex/suffix, Unicode char. Số âm nhỏ nhất int bằng literal `-2147483648` chưa hỗ trợ; có thể biểu diễn `-2147483647 - 1`.

Cú pháp không thuộc phạm vi bị parser/runtime báo lỗi rõ ràng. Editor có kiểm tra tĩnh cơ bản khi đang gõ, bao gồm biến/hàm chưa khai báo ở cả nhánh không chạy, duplicate, scope, số đối số và một số lỗi kiểu. Cảnh báo vàng phân biệt tính năng C++ đã biết nhưng chưa hỗ trợ. Parser báo lỗi cú pháp đầu tiên; sửa lỗi đó để phân tích tiếp. Đây chưa phải clangd/compiler đầy đủ: các lỗi phụ thuộc dữ liệu, khởi tạo, mọi quy tắc kiểu/overload/return và hành vi undefined chưa được kiểm tra tĩnh toàn bộ; runtime vẫn kiểm tra lúc Chạy.

## Khác biệt cần biết

- int division cắt về 0; modulo theo dấu của toán hạng trái. Logic short circuit.
- Interpreter cố định đánh giá trái sang phải, không mô hình hóa mọi quy tắc sequencing của C++. Tránh side effects nhiều lần trên cùng biến trong một expression/đối số; code có undefined behavior không được cam kết.
- Size mảng chấp nhận biểu thức runtime để học tập; đây là mở rộng, không phải VLA trong C++ chuẩn.
- Mảng chưa khởi tạo chứa trạng thái chưa xác định và bị báo lỗi khi đọc. Danh sách initializer thiếu phần tử điền zero. Giới hạn trace khiến dữ liệu lớn có thể bị từ chối dù C++ thực có thể chạy.
- std:: chỉ là qualifier được nhận diện, không có hệ thống namespace tổng quát.
- String chỉ hỗ trợ cùng kiểu trong phép nối/so sánh; string + char chưa hỗ trợ.
- Float dùng Math.fround; double dùng JavaScript Number. Định dạng cout mô phỏng precision 6 và không tương đương mọi formatting/locale của iostream; không hỗ trợ setprecision/fixed/scientific/boolalpha.
- cin số cần token số nguyên/thập phân hợp lệ, bool chỉ 0/1; không mô hình hóa failbit hoặc mọi trường hợp tách token của iostream. Không nhập tương tác giữa chừng.
- Scope bên trong thân hàm có một scope riêng dưới tham số; tránh đặt local trùng tên tham số.
- Địa chỉ bộ nhớ là nhãn minh họa, không thể hiện layout thật.
- Một số sự kiện call/swap/return có nhiều snapshot trên cùng dòng; timeline biểu diễn sự kiện ngữ nghĩa.

## Bài mẫu

Cộng hai số; số chẵn/lẻ; tổng while; giai thừa đệ quy; string; Linear Search; Binary Search; Bubble, Selection, Insertion Sort. Mỗi bài có input, output mong đợi, khái niệm và độ khó trong thư viện. Người dùng sửa code/dữ liệu thì trace được tạo lại từ AST mới.
