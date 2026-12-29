const entries = [
  {
    title: "vector<T>",
    header: "vector",
    example: "vector",
    description:
      "Mảng động, hỗ trợ vector lồng nhau, pair và phần tử kiểu cơ bản. Các hàng được sao chép độc lập.",
    code: "vector<int> v = {3, 1, 4};\nv.push_back(9);\nsort(v.begin(), v.end());\nfor (const auto& x : v) cout << x << ' ';",
    methods:
      "size, empty, push_back, pop_back, front, back, at, begin, end, clear, resize, reserve, capacity, assign, insert, erase",
    note: "v[i] truy cập từ 0. insert(pos, value); erase(pos) hoặc erase(first, last). reserve chỉ cấp dung lượng, không thêm phần tử. Capacity trong hình là mô phỏng. vector<bool> hỗ trợ đọc/ghi, không hỗ trợ tham chiếu proxy.",
  },
  {
    title: "stack<T>",
    header: "stack",
    example: "stack-brackets",
    description:
      "Ngăn xếp LIFO, phù hợp kiểm tra dấu ngoặc và xử lý phần tử gần nhất.",
    code: "stack<int> s;\ns.push(3); s.push(8);\ncout << s.top(); // 8\ns.pop();",
    methods: "push, pop, top, size, empty",
    note: "Kiểm tra !s.empty() trước top/pop. pop() không trả về giá trị.",
  },
  {
    title: "queue<T>",
    header: "queue",
    example: "bfs",
    description: "Hàng đợi FIFO, dùng cho BFS và xử lý theo thứ tự đến.",
    code: "queue<int> q;\nq.push(2); q.push(5);\ncout << q.front(); // 2\nq.pop();",
    methods: "push, pop, front, back, size, empty",
    note: "Không truy cập q[i] hoặc duyệt bằng iterator. Bài BFS danh sách kề dùng vector<vector<int>> và có hình Graph.",
  },
  {
    title: "priority_queue<T>",
    header: "queue",
    example: "heap",
    description:
      "Max heap: phần tử lớn nhất luôn ở đỉnh. Hình cây phản ánh heap thật sau mỗi thao tác.",
    code: "priority_queue<int> pq;\npq.push(4); pq.push(9); pq.push(2);\ncout << pq.top(); // 9\npq.pop();",
    methods: "push, pop, top, size, empty",
    note: "Max heap mặc định; min heap dùng priority_queue<T, vector<T>, greater<T>>. T có thể là pair, so sánh first rồi second. Chưa có comparator class tự định nghĩa.",
  },
  {
    title: "pair<A,B>",
    header: "utility",
    example: "min-heap",
    description:
      "Hai thành phần first/second, dùng trong vector, map và heap. So sánh theo thứ tự từ điển.",
    code: "pair<int,int> p = {3,7};\np.first = 2;\nauto q = make_pair(1,9);",
    methods: "first, second, make_pair, so sánh",
    note: "Chưa có structured binding hoặc std::get. Entry map giữ khóa const cả khi sao chép bằng auto. Chuyển tường minh sang pair<K,V> để có bản sao sửa được khóa.",
  },
  {
    title: "map<K,V>",
    header: "map",
    example: "map-frequency",
    description:
      "Bảng khóa/giá trị có thứ tự, phù hợp đếm tần suất; [] tạo giá trị mặc định nếu chưa có khóa.",
    code: 'map<string,int> counts;\ncounts["cat"]++;\nfor (auto p : counts) cout << p.first << p.second;',
    methods:
      "[], at, size, empty, clear, insert(pair), erase(key), count, find, lower_bound, upper_bound, begin, end",
    note: "insert trả pair<iterator,bool>. at không tạo khóa. Chưa có erase(iterator), custom comparator hoặc tree balancing trace. Invalidation bảo thủ: thay đổi cấu trúc có thể làm iterator/reference mất hiệu lực, khác std::map thật.",
  },
  {
    title: "set<T>",
    header: "set",
    example: "set-unique",
    description:
      "Tập giá trị duy nhất có thứ tự; duyệt tăng dần và không gán qua iterator.",
    code: "set<int> values = {4,1,4};\nvalues.insert(2);\nfor (int x : values) cout << x << ' ';",
    methods:
      "size, empty, clear, insert, erase(key), count, find, lower_bound, upper_bound, begin, end",
    note: "Không có []. insert trả iterator và cờ thêm mới. Hiện mô phỏng bằng dãy có thứ tự, không tuyên bố độ phức tạp cây đỏ đen của implementation STL.",
  },

  {
    title: "Thuật toán STL",
    header: "algorithm",
    example: "stl-sort",
    description:
      "Làm việc trên khoảng [first, last), hỗ trợ iterator của vector, mảng thô và string ASCII.",
    code: "sort(v.begin(), v.end());\nv.erase(unique(v.begin(), v.end()), v.end());\nauto it = lower_bound(v.begin(), v.end(), 5);\ncout << distance(v.begin(), it);",
    methods:
      "sort, stable_sort, reverse, rotate, fill, count, find, lower_bound, upper_bound, binary_search, min_element, max_element, is_sorted, unique, remove, distance, begin, end, swap, min, max",
    note: "sort/stable_sort nhận thêm greater<T>(), less<T>() hoặc hàm so sánh. lower/upper_bound và binary_search yêu cầu dữ liệu đã sắp tăng. unique/remove không tự giảm size; kết hợp erase. sort được ghi thành một bước thư viện, không mô phỏng thuật toán nội bộ của compiler.",
  },
  {
    title: "Tổng, dãy số và toán học",
    header: "numeric / cmath",
    example: "prefix-sum",
    description:
      "Tính tổng chính xác bằng long long, tạo dãy tăng và dùng các hàm toán học cơ bản.",
    code: "vector<long long> a(3, 3000000000LL);\nlong long sum = accumulate(a.begin(), a.end(), 0LL);\ncout << sum; // 9000000000\niota(a.begin(), a.end(), 1LL);",
    methods: "accumulate, iota, gcd, lcm, abs, sqrt, pow",
    note: "Giá trị khởi tạo 0LL giữ phép cộng accumulate ở kiểu long long. long long dùng số nguyên 64 bit chính xác; vượt giới hạn kiểu sẽ được báo lỗi.",
  },
  {
    title: "auto, const và tham chiếu",
    header: "bits/stdc++.h",
    example: "reference",
    description:
      "Truyền vector vào hàm bằng tham chiếu, duyệt range-for và tránh sao chép không cần thiết.",
    code: "void twice(vector<int>& a) {\n    for (auto& x : a) x *= 2;\n}\nint main() {\n    vector<int> a = {1, 2, 3};\n    twice(a);\n    return 0;\n}",
    methods:
      "auto x = expr; const int n = 5; vector<int>&; const vector<int>&; for(auto x : v); for(auto& x : v)",
    note: "Thay đổi kích thước vector có thể làm iterator/tham chiếu mất hiệu lực; web báo lỗi khi dùng lại chúng. Chưa hỗ trợ trả về tham chiếu, con trỏ tổng quát, struct hoặc toàn bộ STL. bits/stdc++.h chỉ mở tập thư viện được liệt kê ở đây.",
  },
  {
    title: "string",
    header: "string",
    example: "stack-brackets",
    description:
      "Đọc/ghi ký tự, lấy chuỗi con và duyệt chuỗi phục vụ các bài DSA cơ bản.",
    code: "string s = \"DSA\";\ns[0] = 'd';\ns.push_back('!');\ncout << s.substr(0, 3); // dSA",
    methods:
      "size, length, empty, front, back, at, begin, end, clear, push_back, pop_back, substr",
    note: "Chỉ số và thuật toán trên string hiện giới hạn ASCII. Nhập/xuất chuỗi Unicode vẫn được; không diễn giải sai chỉ số byte của UTF-8.",
  },
];

export function LibraryReference({
  search,
  onExample,
}: {
  search: string;
  onExample: (id: string) => void;
}) {
  const filtered = entries.filter((e) =>
    `${e.title} ${e.header} ${e.description} ${e.methods}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <div className="reference-list">
      <p className="modal-intro">
        Các thư viện dưới đây chạy trực tiếp trong bộ máy C++ của CodeVision,
        không cần cài thêm hoặc trả phí. Đây là tập con phục vụ học DSA; mỗi
        thao tác thay đổi dữ liệu đều cập nhật lịch sử thực thi.
      </p>
      {filtered.map((e) => (
        <article className="reference-card" key={e.title}>
          <header>
            <h3>{e.title}</h3>
            <span className="type-tag">&lt;{e.header}&gt;</span>
          </header>
          <p>{e.description}</p>
          <pre>{e.code}</pre>
          <p className="reference-methods">{e.methods}</p>
          <p className="container-note">{e.note}</p>
          <button className="secondary" onClick={() => onExample(e.example)}>
            Mở bài mẫu {e.title}
          </button>
        </article>
      ))}
      {!filtered.length && (
        <p className="empty-saved">
          Không tìm thấy thư viện. Thử “vector”, “sort” hoặc “queue”.
        </p>
      )}
    </div>
  );
}
