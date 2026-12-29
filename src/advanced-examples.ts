import type { Example } from "./examples";
import { dijkstraCode, graphInput } from "./graph-lab";
const wrap = (body: string) =>
  `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}`;
export const advancedExamples: Example[] = [
  {
    id: "dijkstra-graph",
    name: "Dijkstra · đường đi có trọng số",
    category: "Đồ thị",
    difficulty: "Trung bình",
    description:
      "Chạy min heap C++ với nguồn/đích, parent/dist và hình có trọng số. Dùng Bàn học → Đồ thị có trọng số để tự nhập cạnh.",
    concepts: "Dijkstra · pair min heap · parent · dist · weighted graph",
    input: graphInput(5, 0, 4, "0 1 8\n0 2 2\n2 1 1\n1 3 4\n3 4 1\n2 4 20"),
    expected: "8\n0 2 1 3 4 ",
    complexity: "O((V+E) log V) với min heap; chỉ dùng trọng số không âm.",
    code: dijkstraCode,
  },
  {
    id: "graph-list",
    name: "BFS · danh sách kề",
    category: "Đồ thị",
    difficulty: "Trung bình",
    description:
      "Vector lồng nhau lưu danh sách kề thật. Chọn Đồ thị, visited và mảng parent để theo dõi BFS/cây đường đi; có thể phóng và kéo nút.",
    concepts: "vector<vector<int>> · queue · BFS · graph",
    input: "5 4\n0 1\n0 2\n1 3\n2 4",
    expected: "0 1 2 3 4 ",
    complexity: "Bài mẫu: O(V + E) thời gian và bộ nhớ.",
    code: wrap(`    int n, m; cin >> n >> m;
    vector<vector<int>> graph(n);
    for (int i=0; i<m; i++) {
        int u, v; cin >> u >> v;
        graph[u].push_back(v); graph[v].push_back(u);
    }
    vector<int> visited(n, 0);
    vector<int> parent(n, -1);
    queue<int> frontier; frontier.push(0); visited[0]=1;
    while (!frontier.empty()) {
        int u=frontier.front(); frontier.pop(); cout << u << ' ';
        for (int v : graph[u]) {
            if (!visited[v]) { visited[v]=1; parent[v]=u; frontier.push(v); }
        }
    }`),
  },
  {
    id: "linked-index",
    name: "Linked List · chỉ số",
    category: "Cấu trúc dữ liệu",
    difficulty: "Trung bình",
    description:
      "Danh sách liên kết bằng mảng values/next, -1 là null. Chọn values, hình Linked list, next và head; quan sát thao tác chèn.",
    concepts: "linked list · liên kết bằng chỉ số · insert",
    input: "",
    expected: "10 15 20 30 ",
    complexity: "Chèn sau vị trí đã biết: O(1); duyệt danh sách O(n).",
    code: wrap(`    vector<int> values={10,20,30};
    vector<int> next={1,2,-1};
    int head=0;
    int added=int(values.size());
    values.push_back(15);
    next.push_back(next[head]);
    next[head]=added;
    int current=head;
    while (current!=-1) { cout << values[current] << ' '; current=next[current]; }`),
  },
  {
    id: "bst-index",
    name: "BST · liên kết chỉ số",
    category: "Cây",
    difficulty: "Trung bình",
    description:
      "BST thật với values, left, right, root là các chỉ số. Chọn values và hình Cây để xem từng lần chèn. Không dùng con trỏ C++.",
    concepts: "BST · chèn · inorder · đệ quy · chỉ số",
    input: "",
    expected: "1 2 3 4 5 6 7 ",
    complexity: "Mỗi lần chèn O(h); inorder O(n). Cây mẫu không tự cân bằng.",
    code: `#include <bits/stdc++.h>
using namespace std;
void inorder(const vector<int>& values,const vector<int>& left,const vector<int>& right,int node) {
    if (node==-1) return;
    inorder(values,left,right,left[node]);
    cout << values[node] << ' ';
    inorder(values,left,right,right[node]);
}
int main() {
    vector<int> values, left, right;
    vector<int> keys={4,2,6,1,3,5,7};
    int root=-1;
    for (int key : keys) {
        int added=int(values.size());
        if (root==-1) root=added;
        else {
            int current=root;
            while (true) {
                if (key<values[current]) {
                    if (left[current]==-1) { left[current]=added; break; }
                    current=left[current];
                } else {
                    if (right[current]==-1) { right[current]=added; break; }
                    current=right[current];
                }
            }
        }
        values.push_back(key); left.push_back(-1); right.push_back(-1);
    }
    inorder(values,left,right,root);
    return 0;
}`,
  },
  {
    id: "map-frequency",
    name: "Map · đếm tần suất",
    category: "Cấu trúc dữ liệu",
    difficulty: "Cơ bản",
    description:
      "Đếm số lần xuất hiện và duyệt các khóa đã sắp xếp; pair.first là khóa, pair.second là giá trị.",
    concepts: "map · pair · bảng đếm",
    input: "5\ncat dog cat bird cat",
    expected: "bird 1\ncat 3\ndog 1\n",
    code: wrap(`    int n; cin >> n;
    map<string,int> counts;
    for (int i=0; i<n; i++) { string word; cin >> word; counts[word]++; }
    for (const auto& entry : counts) cout << entry.first << ' ' << entry.second << endl;`),
  },
  {
    id: "set-unique",
    name: "Set · phần tử duy nhất",
    category: "Cấu trúc dữ liệu",
    difficulty: "Cơ bản",
    description:
      "Tập hợp có thứ tự: thêm, bỏ trùng, đếm và tìm phần tử không nhỏ hơn một giá trị.",
    concepts: "set · insert · lower_bound",
    input: "",
    expected: "1 2 3 5 \n3",
    code: wrap(`    set<int> values={5,1,3,3};
    values.insert(2);
    for (int x : values) cout << x << ' ';
    cout << endl;
    auto it=values.lower_bound(3);
    if (it!=values.end()) cout << *it;`),
  },
  {
    id: "min-heap",
    name: "Min heap · Pair",
    category: "Cấu trúc dữ liệu",
    difficulty: "Trung bình",
    description:
      "Ưu tiên cặp có first nhỏ nhất, rồi second. Hình heap phản ánh cả hai thành phần.",
    concepts: "priority_queue · pair · greater · min heap",
    input: "",
    expected: "1:2 1:8 3:1 ",
    code: wrap(`    priority_queue<pair<int,int>, vector<pair<int,int>>, greater<pair<int,int>>> heap;
    heap.push({3,1}); heap.push({1,8}); heap.push({1,2});
    while (!heap.empty()) {
        auto item=heap.top(); heap.pop();
        cout << item.first << ':' << item.second << ' ';
    }`),
  },
];
