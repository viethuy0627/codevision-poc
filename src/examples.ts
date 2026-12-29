import { advancedExamples } from "./advanced-examples";
export interface Example {
  id: string;
  name: string;
  category: string;
  difficulty: string;
  description: string;
  concepts: string;
  input: string;
  expected: string;
  complexity?: string;
  code: string;
}
const wrap = (body: string) =>
  `#include <iostream>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}`;
const dsa = (body: string) =>
  `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}`;
export const examples: Example[] = [
  {
    id: "bubble",
    name: "Bubble Sort",
    category: "Sắp xếp",
    difficulty: "Cơ bản",
    description:
      "So sánh hai phần tử liền kề và đổi chỗ khi chúng sai thứ tự. Sau mỗi lượt, phần tử lớn nhất nổi về cuối mảng.",
    concepts: "Mảng · vòng lặp lồng nhau · so sánh · hoán đổi",
    input: "",
    expected: "1 2 3 5 8 ",
    complexity: "Bài mẫu: O(n²) thời gian · O(1) bộ nhớ phụ.",
    code: wrap(
      `    int a[] = {5, 3, 8, 1, 2};\n    int n = 5;\n\n    for (int i = 0; i < n - 1; i++) {\n        for (int j = 0; j < n - i - 1; j++) {\n            if (a[j] > a[j + 1]) {\n                swap(a[j], a[j + 1]);\n            }\n        }\n    }\n\n    for (int k = 0; k < n; k++) {\n        cout << a[k] << " ";\n    }`,
    ),
  },
  {
    id: "sum",
    name: "Cộng hai số",
    category: "Nhập môn",
    difficulty: "Dễ",
    description: "Nhập hai số từ stdin, tính tổng và in kết quả.",
    concepts: "Biến · int · cin · cout",
    input: "12 8",
    expected: "20\n",
    code: wrap(
      "    int a, b;\n    cin >> a >> b;\n    int sum = a + b;\n    cout << sum << endl;",
    ).replace("int a, b;", "int a;\n    int b;"),
  },
  {
    id: "if",
    name: "Số chẵn hay lẻ?",
    category: "Nhập môn",
    difficulty: "Dễ",
    description: "Dùng phép chia lấy dư và if/else để phân loại số.",
    concepts: "Điều kiện · phép % · nhánh rẽ",
    input: "7",
    expected: "Le\n",
    code: wrap(
      '    int n;\n    cin >> n;\n    if (n % 2 == 0) {\n        cout << "Chan" << endl;\n    } else {\n        cout << "Le" << endl;\n    }',
    ),
  },
  {
    id: "while",
    name: "Tổng bằng while",
    category: "Nhập môn",
    difficulty: "Dễ",
    description: "Theo dõi biến đếm và tổng tích lũy qua mỗi vòng lặp.",
    concepts: "while · phép gán · điều kiện dừng",
    input: "",
    expected: "15\n",
    code: wrap(
      "    int i = 1;\n    int total = 0;\n    while (i <= 5) {\n        total += i;\n        i++;\n    }\n    cout << total << endl;",
    ),
  },
  {
    id: "factorial",
    name: "Giai thừa đệ quy",
    category: "Hàm & đệ quy",
    difficulty: "Trung bình",
    description:
      "Mỗi lời gọi tạo một khung riêng. Quan sát quá trình đi xuống và trả kết quả về.",
    concepts: "Tham trị · đệ quy · call stack · return",
    input: "5",
    expected: "120\n",
    code: "#include <iostream>\nusing namespace std;\n\nint factorial(int n) {\n    if (n <= 1) {\n        return 1;\n    }\n    return n * factorial(n - 1);\n}\n\nint main() {\n    int n;\n    cin >> n;\n    cout << factorial(n) << endl;\n    return 0;\n}",
  },
  {
    id: "linear",
    name: "Linear Search",
    category: "Tìm kiếm",
    difficulty: "Cơ bản",
    description: "Duyệt lần lượt từng phần tử để tìm giá trị mục tiêu.",
    concepts: "Mảng · break · tìm kiếm tuyến tính",
    input: "8",
    expected: "2\n",
    complexity: "Bài mẫu: O(n) thời gian · O(1) bộ nhớ phụ.",
    code: wrap(
      "    int a[] = {5, 3, 8, 1, 2};\n    int target;\n    cin >> target;\n    int found = -1;\n    for (int i = 0; i < 5; i++) {\n        if (a[i] == target) {\n            found = i;\n            break;\n        }\n    }\n    cout << found << endl;",
    ),
  },
  {
    id: "binary",
    name: "Binary Search",
    category: "Tìm kiếm",
    difficulty: "Trung bình",
    description:
      "Tìm trên mảng đã sắp xếp bằng cách thu hẹp một nửa khoảng tìm kiếm.",
    concepts: "Chia nguyên · biên trái/phải · if/else",
    input: "7",
    expected: "3\n",
    complexity:
      "Bài mẫu: O(log n) thời gian · O(1) bộ nhớ phụ. Yêu cầu mảng tăng dần.",
    code: wrap(
      "    int a[] = {1, 3, 5, 7, 9, 11};\n    int target;\n    cin >> target;\n    int left = 0;\n    int right = 5;\n    int found = -1;\n    while (left <= right) {\n        int mid = (left + right) / 2;\n        if (a[mid] == target) {\n            found = mid;\n            break;\n        } else if (a[mid] < target) {\n            left = mid + 1;\n        } else {\n            right = mid - 1;\n        }\n    }\n    cout << found << endl;",
    ),
  },
  {
    id: "selection",
    name: "Selection Sort",
    category: "Sắp xếp",
    difficulty: "Cơ bản",
    description:
      "Tìm phần tử nhỏ nhất trong đoạn chưa sắp xếp rồi đưa về đầu đoạn.",
    concepts: "Mảng · chỉ số nhỏ nhất · swap",
    input: "",
    expected: "1 2 3 5 8 ",
    complexity: "Bài mẫu: O(n²) thời gian · O(1) bộ nhớ phụ.",
    code: wrap(
      '    int a[] = {5, 3, 8, 1, 2};\n    for (int i = 0; i < 4; i++) {\n        int minIndex = i;\n        for (int j = i + 1; j < 5; j++) {\n            if (a[j] < a[minIndex]) {\n                minIndex = j;\n            }\n        }\n        swap(a[i], a[minIndex]);\n    }\n    for (int k = 0; k < 5; k++) {\n        cout << a[k] << " ";\n    }',
    ),
  },
  {
    id: "insertion",
    name: "Insertion Sort",
    category: "Sắp xếp",
    difficulty: "Cơ bản",
    description:
      "Chèn mỗi phần tử vào đúng vị trí của đoạn đã sắp xếp phía trước.",
    concepts: "while · dịch phần tử · short circuit",
    input: "",
    expected: "1 2 3 5 8 ",
    complexity: "Bài mẫu: O(n²) thời gian · O(1) bộ nhớ phụ.",
    code: wrap(
      '    int a[] = {5, 3, 8, 1, 2};\n    for (int i = 1; i < 5; i++) {\n        int key = a[i];\n        int j = i - 1;\n        while (j >= 0 && a[j] > key) {\n            a[j + 1] = a[j];\n            j--;\n        }\n        a[j + 1] = key;\n    }\n    for (int k = 0; k < 5; k++) {\n        cout << a[k] << " ";\n    }',
    ),
  },
  {
    id: "string",
    name: "Lời chào với string",
    category: "Nhập môn",
    difficulty: "Dễ",
    description: "Đọc một từ và nối chuỗi để tạo lời chào.",
    concepts: "string · nối chuỗi · nhập/xuất",
    input: "CodeVision",
    expected: "Xin chao, CodeVision!\n",
    code: wrap(
      '    string name;\n    cin >> name;\n    string greeting = "Xin chao, " + name + "!";\n    cout << greeting << endl;',
    ),
  },
  {
    id: "vector",
    name: "Vector động",
    category: "Cấu trúc dữ liệu",
    difficulty: "Cơ bản",
    description:
      "Thêm, chèn, xóa phần tử và quan sát size của vector thay đổi qua từng bước.",
    concepts: "vector · push_back · insert · erase · range-for",
    input: "",
    expected: "3 9 4 \n3\n",
    code: dsa(
      '    vector<int> v = {3, 1, 4};\n    v.push_back(8);\n    v.insert(v.begin() + 1, 9);\n    v.erase(v.begin() + 2);\n    v.pop_back();\n    for (int x : v) cout << x << " ";\n    cout << endl << v.size() << endl;',
    ),
  },
  {
    id: "vector-input",
    name: "Nhập vector từ stdin",
    category: "Nhập môn",
    difficulty: "Cơ bản",
    description:
      "Đọc số lượng phần tử, khởi tạo vector rồi nhập dữ liệu bằng tham chiếu trong range-for.",
    concepts: "vector(n) · cin · auto& · accumulate",
    input: "5\n10 2 7 6 4",
    expected: "29\n",
    code: dsa(
      "    int n;\n    cin >> n;\n    vector<int> a(n);\n    for (auto& x : a) cin >> x;\n    cout << accumulate(a.begin(), a.end(), 0) << endl;",
    ),
  },
  {
    id: "stl-sort",
    name: "Sort, unique & tìm kiếm",
    category: "Thư viện STL",
    difficulty: "Cơ bản",
    description:
      "Sắp xếp, loại phần tử trùng, rồi tìm vị trí bằng lower_bound. unique chỉ dồn dữ liệu; erase mới đổi size.",
    concepts: "sort · unique · erase · lower_bound · iterator",
    input: "",
    expected: "1 2 3 5 \n2\n",
    code: dsa(
      '    vector<int> a = {5, 2, 3, 2, 1, 5};\n    sort(a.begin(), a.end());\n    a.erase(unique(a.begin(), a.end()), a.end());\n    for (int x : a) cout << x << " ";\n    cout << endl;\n    int position = lower_bound(a.begin(), a.end(), 3) - a.begin();\n    cout << position << endl;',
    ),
    complexity: "Bài mẫu: sort O(n log n), unique O(n), lower_bound O(log n).",
  },
  {
    id: "prefix-sum",
    name: "Tổng tiền tố 64 bit",
    category: "Kỹ thuật DSA",
    difficulty: "Cơ bản",
    description:
      "Dùng long long và vector để cộng số lớn chính xác, rồi truy vấn tổng đoạn trong O(1).",
    concepts: "vector<long long> · long long · prefix sum · truy vấn đoạn",
    input: "",
    expected: "9000000000\n",
    code: dsa(
      "    vector<long long> a = {1000000000LL, 2000000000LL, 3000000000LL, 4000000000LL};\n    vector<long long> prefix(a.size() + 1, 0LL);\n    for (int i = 0; i < int(a.size()); i++) {\n        prefix[i + 1] = prefix[i] + a[i];\n    }\n    int left = 1, right = 3;\n    cout << prefix[right + 1] - prefix[left] << endl;",
    ),
    complexity: "Bài mẫu: tiền xử lý O(n), mỗi truy vấn O(1), bộ nhớ phụ O(n).",
  },
  {
    id: "two-pointers",
    name: "Two Pointers",
    category: "Kỹ thuật DSA",
    difficulty: "Trung bình",
    description:
      "Hai con trỏ tiến từ hai đầu của vector đã sắp xếp để tìm cặp có tổng bằng mục tiêu.",
    concepts: "vector · hai con trỏ · khai báo nhiều biến",
    input: "",
    expected: "0 5\n",
    code: dsa(
      '    vector<int> a = {1, 3, 4, 6, 8, 10};\n    int target = 11;\n    int left = 0, right = int(a.size()) - 1;\n    while (left < right) {\n        int sum = a[left] + a[right];\n        if (sum == target) {\n            cout << left << " " << right << endl;\n            break;\n        }\n        if (sum < target) left++;\n        else right--;\n    }',
    ),
    complexity: "Bài mẫu: O(n) trên vector tăng dần, O(1) bộ nhớ phụ.",
  },
  {
    id: "sliding-window",
    name: "Sliding Window",
    category: "Kỹ thuật DSA",
    difficulty: "Trung bình",
    description:
      "Tìm tổng lớn nhất của cửa sổ k phần tử bằng cách thêm phần tử mới và bỏ phần tử rời cửa sổ.",
    concepts: "vector · cửa sổ trượt · max",
    input: "",
    expected: "16\n",
    code: dsa(
      "    vector<int> a = {2, 1, 5, 1, 3, 2, 8, 6};\n    int k = 3, sum = 0;\n    for (int i = 0; i < k; i++) sum += a[i];\n    int best = sum;\n    for (int i = k; i < int(a.size()); i++) {\n        sum += a[i] - a[i - k];\n        best = max(best, sum);\n    }\n    cout << best << endl;",
    ),
    complexity: "Bài mẫu: O(n) thời gian, O(1) bộ nhớ phụ.",
  },
  {
    id: "stack-brackets",
    name: "Stack kiểm tra ngoặc",
    category: "Cấu trúc dữ liệu",
    difficulty: "Trung bình",
    description:
      "Dùng stack để ghép dấu ngoặc đóng với dấu mở gần nhất theo nguyên tắc LIFO.",
    concepts: "stack<char> · push/pop/top · string · LIFO",
    input: "",
    expected: "Hop le\n",
    code: dsa(
      '    string text = "(()())";\n    stack<char> opens;\n    bool valid = true;\n    for (char c : text) {\n        if (c == \'(\') opens.push(c);\n        else {\n            if (opens.empty()) {\n                valid = false;\n                break;\n            }\n            opens.pop();\n        }\n    }\n    if (valid && opens.empty()) cout << "Hop le" << endl;\n    else cout << "Khong hop le" << endl;',
    ),
  },
  {
    id: "queue",
    name: "Queue phục vụ lần lượt",
    category: "Cấu trúc dữ liệu",
    difficulty: "Cơ bản",
    description:
      "Quan sát phần tử vào cuối và rời khỏi đầu hàng đợi theo nguyên tắc FIFO.",
    concepts: "queue<int> · push/pop/front/back · FIFO",
    input: "",
    expected: "12 5 9 \n",
    code: dsa(
      '    queue<int> waiting;\n    waiting.push(12);\n    waiting.push(5);\n    waiting.push(9);\n    while (!waiting.empty()) {\n        cout << waiting.front() << " ";\n        waiting.pop();\n    }\n    cout << endl;',
    ),
  },
  {
    id: "heap",
    name: "Priority Queue · Max Heap",
    category: "Cấu trúc dữ liệu",
    difficulty: "Trung bình",
    description:
      "Mỗi lần pop lấy phần tử lớn nhất; xem cây heap thay đổi khi push và pop.",
    concepts: "priority_queue<int> · max-heap · top · push/pop",
    input: "",
    expected: "9 7 5 2 1 \n",
    code: dsa(
      '    priority_queue<int> heap;\n    heap.push(5);\n    heap.push(1);\n    heap.push(9);\n    heap.push(2);\n    heap.push(7);\n    while (!heap.empty()) {\n        cout << heap.top() << " ";\n        heap.pop();\n    }\n    cout << endl;',
    ),
    complexity:
      "STL priority_queue: top O(1), push/pop O(log n). Chi phí dựng snapshot của trình trực quan không tính vào ghi chú này.",
  },
  {
    id: "bfs",
    name: "BFS với Queue",
    category: "Đồ thị",
    difficulty: "Trung bình",
    description:
      "Duyệt đồ thị bằng BFS. Ma trận kề được lưu phẳng trong vector một chiều; phần tử cạnh (u,v) có chỉ số u*n+v.",
    concepts: "queue · vector · BFS · ma trận kề phẳng · visited",
    input: "",
    expected: "0 1 2 3 4 \n",
    code: dsa(
      '    const int n = 5;\n    vector<int> adjacent = {\n        0, 1, 1, 0, 0,\n        1, 0, 0, 1, 0,\n        1, 0, 0, 0, 1,\n        0, 1, 0, 0, 0,\n        0, 0, 1, 0, 0\n    };\n    vector<int> visited(n, 0);\n    queue<int> frontier;\n    frontier.push(0);\n    visited[0] = 1;\n    while (!frontier.empty()) {\n        int u = frontier.front();\n        frontier.pop();\n        cout << u << " ";\n        for (int v = 0; v < n; v++) {\n            if (adjacent[u * n + v] && !visited[v]) {\n                visited[v] = 1;\n                frontier.push(v);\n            }\n        }\n    }\n    cout << endl;',
    ),
    complexity:
      "Bài mẫu dùng ma trận kề phẳng: O(V²) thời gian và bộ nhớ, không phải O(V+E) của danh sách kề.",
  },
  {
    id: "sieve",
    name: "Sàng số nguyên tố",
    category: "Kỹ thuật DSA",
    difficulty: "Trung bình",
    description:
      "Đánh dấu các bội bằng vector<bool>; dùng chỉ số để đọc/ghi proxy boolean.",
    concepts: "vector<bool> · sàng Eratosthenes · vòng lặp",
    input: "",
    expected: "2 3 5 7 11 13 17 19 \n",
    code: dsa(
      '    const int n = 20;\n    vector<bool> prime(n + 1, true);\n    prime[0] = false;\n    prime[1] = false;\n    for (int p = 2; p * p <= n; p++) {\n        if (prime[p]) {\n            for (int x = p * p; x <= n; x += p) prime[x] = false;\n        }\n    }\n    for (int x = 2; x <= n; x++) {\n        if (prime[x]) cout << x << " ";\n    }\n    cout << endl;',
    ),
    complexity: "Bài mẫu: O(n log log n) thời gian, O(n) bộ nhớ.",
  },
  {
    id: "reference",
    name: "Vector qua tham chiếu",
    category: "Hàm & đệ quy",
    difficulty: "Trung bình",
    description:
      "Hàm nhận vector& có thể sửa dữ liệu của hàm gọi; const vector& chỉ đọc và không tạo bản sao.",
    concepts: "vector& · const vector& · range-for · accumulate",
    input: "",
    expected: "12\n",
    code: "#include <bits/stdc++.h>\nusing namespace std;\n\nvoid doubleValues(vector<int>& values) {\n    for (int& x : values) x *= 2;\n}\n\nint total(const vector<int>& values) {\n    return accumulate(values.begin(), values.end(), 0);\n}\n\nint main() {\n    vector<int> values = {1, 2, 3};\n    doubleValues(values);\n    cout << total(values) << endl;\n    return 0;\n}",
  },
  ...advancedExamples,
];
