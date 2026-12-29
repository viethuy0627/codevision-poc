# C++ và thư viện DSA được hỗ trợ

CodeVision là **interpreter cho tập con giáo dục**, không phải implementation đầy đủ của C++17 hoặc toàn bộ STL. Chỉ C++ có bộ máy thực thi; không có compiler/backend bên ngoài. Header được chấp nhận không có nghĩa mọi API của header đó đều được hỗ trợ.

## Ngôn ngữ

| Nhóm        | Phạm vi                                                                                                                                |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Điểm vào    | `int main()` không tham số; main mặc định return 0                                                                                     |
| Kiểu        | `int` 32 bit; `long long` có dấu và `size_t` không dấu 64 bit; `double`, `float`, `bool`, `char` ASCII, `string`                       |
| Khai báo    | `int a=1,b=2;`, `const int n=5;`, `auto x=expr;`, `int& ref=x;`, `const int& ref=expr;`; khởi tạo scalar bằng `=value` hoặc `(value)`  |
| Toán tử     | `+ - * / %`, so sánh, logic AND/OR/NOT, `= += -= *= /= %=`, prefix/postfix `++ --`, `?:`, `&                                           | ^ ~ << >>` và các gán bit, ngoặc; dấu phẩy trong phần cập nhật for |
| Luồng       | `if/else`, `for`, `while`, `break`, `continue`, khối/scope; `for(int x : v)`, `for(auto& x : v)`, `for(const auto& x : v)`             |
| Hàm         | Trước/sau main, return/void/đệ quy, scalar/container truyền theo giá trị hoặc tham chiếu/const tham chiếu; tối đa 16 tham số           |
| Mảng thô    | Một chiều, 1–256 phần tử; `int a[4]={1,2};`, `int a[]={3,1};`; chỉ số, range-for, `begin(a)`, `end(a)`, `a+n` cho khoảng thuật toán    |
| Iterator    | `auto it=v.begin();`, `++it`, `--it`, `it+n`, `it-n`, `it1-it2`, so sánh, `*it` đọc/ghi; end không được giải tham chiếu                |
| Chuyển kiểu | Functional cast: `int(v.size())`, `long long(x)`; chưa có C-style/static_cast                                                          |
| I/O         | `cin >> x >> v[i];`, `cout << expr << endl;`; stdin điền trước khi chạy, string đọc một từ với >>; `getline(cin,s[,char])` đọc cả dòng |
| Literal     | Thập phân, suffix `LL`/`ULL`; `INT_MIN`, `INT_MAX`, `LLONG_MIN`, `LLONG_MAX`; string/char với escape cơ bản                            |
| Namespace   | `using namespace std;` hoặc các tên `std::` trong tập được hỗ trợ; không có namespace tổng quát                                        |

`long long` dùng BigInt nội bộ để giữ chính xác cả ngoài ±2^53; snapshot lưu chuỗi thập phân và UI hiển thị theo kiểu số. Tràn int/long long bị báo lỗi; `size_t` wrap theo 64 bit không dấu. So sánh số âm với `v.size()` áp dụng chuyển kiểu unsigned; tránh viết `int i = v.size()-1` với vector rỗng. Không suy rộng mô hình này sang mọi ABI/compiler. Dùng `LLONG_MIN` cho giá trị âm nhỏ nhất thay vì literal dương vượt miền trước khi áp dấu trừ.

## Bí danh, điều kiện và bit

`using ll = long long;`, `typedef vector<int> Numbers;` ở toàn cục hoặc trong khối; scope bí danh không rò ra ngoài khối. Chưa có alias template hoặc cú pháp using để import một tên từ namespace.

`condition ? yes : no` chỉ đánh giá nhánh được chọn; lấy kiểu số chung trước khi tính, ví dụ `(true ? 1 : 2.5) / 2` là 0.5. Đây là biểu thức giá trị, chưa cho dùng kết quả làm lvalue/tham chiếu, iterator hoặc void. Một số biểu thức iterator phức tạp ở nhánh chưa suy ra được kiểu và báo giới hạn hỗ trợ.

Toán tử bit dùng số nguyên, bool/char được promote; int 32 bit, long long/size_t 64 bit. Dịch bit lấy kiểu của toán hạng trái sau promotion, số bit dịch phải trong [0,width). Dịch trái số âm hoặc vượt miền unsigned tương ứng bị từ chối. size_t wrap, dịch phải số có dấu âm dùng arithmetic shift theo mô hình máy thông dụng; trong C++17 đây là implementation-defined. Literal hex/binary chưa được hỗ trợ. Khi xuất phép dịch bit, dùng ngoặc như `cout << (1LL << 40);` để phân biệt với toán tử stream.

## Header

`<iostream>`, `<string>`, `<algorithm>`, `<vector>`, `<stack>`, `<queue>`, `<numeric>`, `<cmath>`, `<functional>`, `<utility>`, `<cstddef>`, `<climits>`, `<bits/stdc++.h>`.

`bits/stdc++.h` là tiện ích phổ biến trên GCC, không phải header chuẩn ISO. Trong CodeVision nó chỉ mở các API liệt kê ở đây. Interpreter chưa bắt buộc từng include theo tên API; nên viết include đúng để code chạy được với compiler thật.

## Container, pair và dữ liệu lồng nhau

T có thể là kiểu cơ bản hoặc compound được hỗ trợ, gồm vector lồng nhau và pair. Tối đa 256 phần tử mỗi container, 2.000 ô dữ liệu tổng và giới hạn kiểu lồng nhau. Sao chép compound tạo dữ liệu độc lập; tham chiếu tới phần tử lồng nhau kiểm tra cả invalidation của container cha. Struct/pointer tổng quát chưa hỗ trợ.

### vector<T>

```cpp
vector<int> a;
vector<int> b(5);        // 5 phần tử zero
vector<int> c(3, 7);     // 7 7 7
vector<int> d = {3, 1, 4};
vector<int> e = d;       // bản sao độc lập
vector<int> f(d.begin(), d.end());
```

- Đọc/ghi: `v[i]`, `v.at(i)`, `v.front()`, `v.back()`.
- Thông tin: `size()`, `empty()`, `capacity()`; iterator: `begin()`, `end()`.
- Thay đổi: `push_back(value)`, `pop_back()`, `clear()`, `resize(n)`, `resize(n,value)`, `reserve(n)`.
- `assign(n,value)` hoặc `assign(first,last)`; `insert(pos,value)`; `erase(pos)` hoặc `erase(first,last)`. insert/erase trả iterator.
- Gán và so sánh lexicographic các container cùng kiểu; sao chép không alias dữ liệu. `swap` hiện chỉ hỗ trợ hai scalar/phần tử cùng kiểu, chưa hoán đổi toàn container.
- `vector<bool>` hỗ trợ chỉ số đọc/ghi và duyệt theo giá trị, chưa mô hình hóa proxy đầy đủ; không gắn `bool&`/`auto&` tới phần tử.

Capacity được **mô phỏng** bằng chiến lược tăng gấp đôi/reserve, không phải allocator thật và không cam kết giống libstdc++/MSVC. Không dùng giá trị capacity để đối chiếu compiler. Thay đổi kích thước, reserve, insert/erase, assign có thể làm iterator/tham chiếu phần tử mất hiệu lực; dùng lại sẽ báo lỗi. Duyệt range-for rồi thêm/xóa phần tử có thể làm end iterator mất hiệu lực. Không tự động sửa code có undefined behavior.

### stack<T>, queue<T>, priority_queue<T>

| Container      | API                                             | Hình                              |
| -------------- | ----------------------------------------------- | --------------------------------- |
| stack          | `push`, `pop`, `top`, `size`, `empty`           | Dọc, top ở trên, LIFO             |
| queue          | `push`, `pop`, `front`, `back`, `size`, `empty` | Ngang, front/back, FIFO           |
| priority_queue | `push`, `pop`, `top`, `size`, `empty`           | Cây max heap từ dữ liệu heap thật |

Khởi tạo rỗng, bản sao/gán cùng kiểu. priority_queue có max heap mặc định và min heap với `priority_queue<T,vector<T>,greater<T>>` (hoặc less<T> cho max heap); T có thể là pair. top không ghi được. pop không trả giá trị. Adapter không có chỉ số/iterator/range-for. Mô hình reference của adapter bảo thủ: chưa cam kết giữ reference qua thay đổi cấu trúc dù một implementation C++ thật có thể giữ. Hình heap tối đa 31 nút đầu, bảng Biến vẫn có tất cả phần tử.

## pair, map, set

- `pair<A,B> p={a,b};`, constructor hai đối số, copy, `make_pair(a,b)`, đọc/ghi first/second và so sánh từ điển. Iterator có `*it`, `it->first/second`. Chưa có structured binding/std::get.
- `map<K,V>`: initializer list, copy, `m[key]` chèn mặc định khi thiếu; `at(key)` không chèn; size/empty/clear, insert(pair), erase(key), count/find/lower_bound/upper_bound, begin/end và range-for. Khóa entry là const, kể cả sao chép bằng auto; chuyển tường minh sang pair<K,V> để có bản sao sửa được khóa.
- `set<T>`: initializer list/copy, insert(value), erase(key), count/find/lower_bound/upper_bound, begin/end, size/empty/clear/range-for. Không có [] hoặc gán qua iterator. insert của map/set trả pair<iterator,bool>.
- Map/set mô phỏng bằng dãy có thứ tự, chưa có tree balancing hoặc bảo đảm chi phí O(log n) của STL thực. Invalidation bảo thủ: thay đổi cấu trúc có thể làm iterator/reference cũ mất hiệu lực, khác std::map/std::set. Chưa có erase(iterator), comparator class, multimap/multiset, allocator hoặc node handles. Không sort/ghi lại khoảng map/set bằng thuật toán.

## Thuật toán và hàm số

Khoảng `[first,last)` dùng iterator cùng container/mảng/string ASCII, `last` không nằm trong khoảng. Mảng thô dùng `a, a+n` hoặc `begin(a), end(a)`.

| Nhóm     | Overload được hỗ trợ                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Sắp xếp  | `sort(first,last[,comp])`, `stable_sort(first,last[,comp])`; comp là `greater<T>()`, `less<T>()` hoặc tên hàm `bool compare(T a,T b)` |
| Biến đổi | `reverse(first,last)`, `rotate(first,middle,last)`, `fill(first,last,value)`                                                          |
| Tìm kiếm | `find(first,last,value)`, `count(first,last,value)`, `lower_bound`, `upper_bound`, `binary_search` với 3 đối số                       |
| Kiểm tra | `min_element(first,last)`, `max_element(first,last)`, `is_sorted(first,last)`                                                         |
| Thu gọn  | `unique(first,last)`, `remove(first,last,value)` trả logical end; không tự giảm size                                                  |
| Iterator | `begin(sequence)`, `end(sequence)`, `distance(first,last)`; distance có thể âm với random-access iterator                             |
| Số học   | `accumulate(first,last,initial)`, `iota(first,last,initial)`, `gcd(a,b)`, `lcm(a,b)`                                                  |
| Tiện ích | `min(a,b)`, `max(a,b)` cùng kiểu; `swap(a,b)` scalar/phần tử; `abs(x)`, `sqrt(x)`, `pow(a,b)`                                         |

```cpp
sort(v.begin(), v.end());
v.erase(unique(v.begin(), v.end()), v.end());
auto it = lower_bound(v.begin(), v.end(), 5);
cout << distance(v.begin(), it);
long long total = accumulate(a.begin(), a.end(), 0LL);
```

lower/upper_bound và binary_search yêu cầu dữ liệu sắp tăng trước. Comparator phải thỏa strict weak ordering; không sửa container trong comparator. Chưa có lambda, execution policy, comparator overload của các hàm ngoài sort/stable_sort, accumulate binary-op hoặc initializer-list min/max. sort/stable_sort là một bước gọi thư viện; không mô phỏng các microstep/chiến lược sort nội bộ của từng compiler. Hàm comparator do người học định nghĩa vẫn được thực thi và ghi call stack. Với accumulate, kiểu của initial quyết định kiểu tổng; dùng `0LL` để tránh tràn int.

## string

Nối string/string hoặc string/char, so sánh, nhập/xuất; `s[i]`, `at`, `front`, `back`, `size`, `length`, `empty`, `begin/end`, `clear`, `push_back`, `pop_back`, `substr(pos[,count])`. Indexing/size/iterator/thuật toán hiện giới hạn ASCII, không giả định số ký tự JavaScript tương đương byte UTF-8. Chuỗi Unicode vẫn có thể nhập/xuất và nối. Có `getline(cin,s)` và `getline(cin,s,delimiter)` cho char ASCII. Input giữ con trỏ ký tự: `cin >>` bỏ whitespace đầu và để lại xuống dòng; `getline` không bỏ whitespace, đọc bỏ delimiter và trả trạng thái stream dùng trực tiếp hoặc trong điều kiện. Dòng rỗng có delimiter vẫn thành công; EOF không đọc được ký tự thì false và xóa chuỗi đích. CRLF được chuẩn hóa thành LF. Chưa có cin.ignore/cin.fail, thao tác stream tổng quát, find method, c_str hoặc format iostream tùy biến.

## Lỗi, giới hạn và khác biệt

Editor phân tích AST trong Worker riêng, không chạy code để kiểm tra. Runtime thực hiện cùng preflight trước khi phát sinh bước đầu tiên; lỗi tĩnh ở nhánh chết/hàm chưa gọi cũng chặn chạy. Bộ kiểm tra hỗ trợ: báo cú pháp đầu tiên, scope/tên biến-hàm, số đối số, API không tồn tại, const và một số lỗi kiểu/tham chiếu. Đây chưa phải clangd; khởi tạo, mọi phép chuyển kiểu, lifetime và lỗi phụ thuộc dữ liệu chưa được kiểm tra tĩnh toàn bộ. Runtime vẫn kiểm tra uninitialized, tràn số, chia 0, phạm vi chỉ số, container rỗng và iterator mất hiệu lực.

Chưa hỗ trợ unordered_map/deque, struct/class, template tùy ý, pointer tổng quát/new/delete, truyền mảng thô vào hàm, mảng hai chiều, trả tham chiếu, unsigned int/long/short độc lập, overload/prototype, tham số mặc định, macro, exception, do/while, switch, literal hex/exponent hoặc char Unicode. Dùng vector để truyền dãy số vào hàm.

- 30.000 ký tự nguồn, parser depth 100, 2.500 bước, 50.000 operations, 2,5 giây runtime, watchdog Worker 6 giây, 40 call frames, 256 phần tử/container, 2.000 cell dữ liệu, trace 12 MB, output 10k và string 2.048 ký tự.
- int division cắt về 0, modulo theo dấu toán hạng trái; logic short circuit. float dùng Math.fround, double dùng Number; cout mô phỏng precision 6, chưa có fixed/setprecision/boolalpha/locale đầy đủ.
- Đánh giá trái sang phải; tránh thay đổi cùng biến nhiều lần trong biểu thức/đối số. Hành vi undefined của C++ không thuộc cam kết.
- Mảng thô chấp nhận kích thước biểu thức runtime như tiện ích giáo dục; C++ chuẩn cần constant expression. Biến local chưa khởi tạo bị báo lỗi khi đọc, global zero-initialized, initializer thiếu phần tử điền zero.
- Scope thân hàm riêng dưới scope tham số; tránh đặt local trùng tên tham số. Địa chỉ bộ nhớ là nhãn minh họa, không phải ABI/layout thật.

## Bài học

29 bài có input/output, chủ đề, độ khó và khái niệm. 12 bài mới: vector động/nhập liệu, sort + unique, prefix sum 64 bit, two pointers, sliding window, stack dấu ngoặc, queue, heap, BFS, sàng nguyên tố và vector qua tham chiếu. BFS cũ dùng ma trận phẳng O(V²); BFS danh sách kề mới dùng vector lồng nhau, O(V+E) và có hình Graph. Linked List và BST có bài mẫu liên kết bằng chỉ số, chưa dùng pointer C++. Mỗi lần sửa code/dữ liệu đều tạo lại trace từ AST thật.

## Stream và độ ưu tiên

cin/cout là biểu thức stream trong AST; << và >> giữ độ ưu tiên/associativity như toán tử dịch của C++17. `cout << true ? 4 : 9;` in 1, còn `cout << (true ? 4 : 9);` in 4. Biểu thức xuất như `cout << (a < b)` cần ngoặc theo C++. Mỗi lần chèn/xuất là một sự kiện trace, nên số bước có thể tăng so với bản cũ.

Có `if(cin >> x)` / `while(cin >> x)` và stream trong điều kiện/!/&&/||. Hết input đặt cin false và kết thúc vòng đọc; getline cũng cập nhật trạng thái cin. Đọc thiếu dữ liệu trong câu lệnh cin độc lập vẫn báo lỗi rõ như tiện ích học tập; chưa mô phỏng đầy đủ failbit/eofbit/clear/ignore, numeric prefix parsing, exception hoặc định dạng iostream. Không sao chép/gán luồng.
