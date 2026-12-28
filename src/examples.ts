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
];
