import { examples } from "./examples";
import { practiceLessons } from "./practice";
import { generatedCases } from "./lesson-cases";
import type { TestCase } from "./workspace";
export interface Lesson {
  id: string;
  title: string;
  stage: string;
  prompt: string;
  starter: string;
  hints: string[];
  tests: TestCase[];
  solution: string;
}
const program = (body: string) =>
  `#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}`;
function lesson(
  id: string,
  title: string,
  stage: string,
  prompt: string,
  body: string,
  hints: string[],
  tests: [string, string][],
  solution: string,
): Lesson {
  return {
    id,
    title,
    stage,
    prompt,
    starter: program(body),
    hints,
    tests: tests.map(([input, expected], i) => ({
      id: `${id}-${i}`,
      name: `Ca ${i + 1}`,
      input,
      expected,
    })),
    solution,
  };
}
const baseLessons: Lesson[] = [
  lesson(
    "sum-practice",
    "Tính tổng hai số",
    "1 · Nhập môn",
    "Đọc hai số nguyên a, b và in tổng. Dùng long long để xử lý dữ liệu lớn.",
    "    long long a, b;\n    cin >> a >> b;\n    // TODO: in tong",
    [
      "cin đọc dữ liệu từ stdin.",
      "Biểu thức a + b trả về tổng.",
      "cout << a + b << endl;",
    ],
    [
      ["2 3", "5\n"],
      ["-5 2", "-3\n"],
      ["3000000000 4000000000", "7000000000\n"],
    ],
    program(
      "    long long a, b;\n    cin >> a >> b;\n    cout << a + b << endl;",
    ),
  ),
  lesson(
    "vector-total",
    "Tổng dãy số",
    "2 · Vector & STL",
    "Đọc n, tiếp theo là n số nguyên. In tổng các số. n có thể bằng 0.",
    "    int n;\n    cin >> n;\n    vector<long long> a(n);\n    for (auto& x : a) cin >> x;\n    // TODO: tinh va in tong",
    [
      "Cần một biến tổng kiểu long long.",
      "Có thể dùng vòng lặp hoặc accumulate.",
      "accumulate(a.begin(), a.end(), 0LL)",
    ],
    [
      ["4\n1 2 3 4", "10\n"],
      ["0", "0\n"],
      ["3\n3000000000 -2 7", "3000000005\n"],
    ],
    program(
      "    int n; cin >> n;\n    vector<long long> a(n);\n    for (auto& x : a) cin >> x;\n    cout << accumulate(a.begin(), a.end(), 0LL) << endl;",
    ),
  ),
  lesson(
    "unique-values",
    "Sắp xếp và bỏ trùng",
    "2 · Vector & STL",
    "Đọc n số, in các giá trị khác nhau theo thứ tự tăng dần, cách nhau bởi dấu cách.",
    "    int n; cin >> n;\n    vector<int> a(n);\n    for (auto& x : a) cin >> x;\n    // TODO: sap xep, bo trung va in",
    [
      "Sort trước khi dùng unique.",
      "unique trả logical end, chưa giảm size.",
      "a.erase(unique(a.begin(), a.end()), a.end());",
    ],
    [
      ["6\n3 1 3 2 1 2", "1 2 3"],
      ["0", ""],
      ["4\n-2 -2 8 0", "-2 0 8"],
    ],
    program(
      "    int n; cin >> n;\n    set<int> values;\n    for (int i=0; i<n; i++) { int x; cin >> x; values.insert(x); }\n    for (int x : values) cout << x << ' ';",
    ),
  ),
  lesson(
    "frequency",
    "Đếm tần suất với map",
    "3 · Cấu trúc dữ liệu",
    "Đọc n từ ASCII. In mỗi từ và số lần xuất hiện, theo thứ tự từ điển; mỗi cặp một dòng.",
    "    int n; cin >> n;\n    map<string, int> counts;\n    // TODO: doc va dem cac tu",
    [
      "counts[word] được khởi tạo bằng 0 nếu chưa có khóa.",
      "Tăng counts[word] sau mỗi lần đọc.",
      "for (auto p : counts) cout << p.first << ' ' << p.second << endl;",
    ],
    [
      ["5\ncat dog cat bird dog", "bird 1\ncat 2\ndog 2\n"],
      ["0", ""],
      ["3\nx x x", "x 3\n"],
    ],
    program(
      "    int n; cin >> n;\n    map<string,int> counts;\n    for(int i=0;i<n;i++){string word;cin>>word;counts[word]++;}\n    for(auto p:counts) cout<<p.first<<' '<<p.second<<endl;",
    ),
  ),
  lesson(
    "heap-practice",
    "Lấy phần tử nhỏ nhất",
    "3 · Cấu trúc dữ liệu",
    "Đọc n số và in theo thứ tự tăng dần bằng min heap.",
    "    int n; cin >> n;\n    priority_queue<int, vector<int>, greater<int>> heap;\n    // TODO: doc, push va pop",
    [
      "greater<int> tạo min heap.",
      "Đọc top trước rồi mới pop.",
      "while (!heap.empty()) { cout << heap.top() << ' '; heap.pop(); }",
    ],
    [
      ["5\n8 2 4 2 -1", "-1 2 2 4 8"],
      ["0", ""],
      ["1\n7", "7"],
    ],
    program(
      "    int n; cin >> n;\n    priority_queue<int,vector<int>,greater<int>> heap;\n    for(int i=0;i<n;i++){int x;cin>>x;heap.push(x);}\n    while(!heap.empty()){cout<<heap.top()<<' ';heap.pop();}",
    ),
  ),
  ...practiceLessons,
];
export const lessons = baseLessons.map((l) => ({
  ...l,
  tests: [...l.tests, ...generatedCases(l.id, l.tests)],
}));
export function sampleLesson(id: string) {
  return examples.find((e) => e.id === id);
}
export const sortingNames = {
  bubble: "Bubble Sort",
  insertion: "Insertion Sort",
  selection: "Selection Sort",
  merge: "Merge Sort",
};
export type Sorting = keyof typeof sortingNames;
export function comparisonCode(kind: Sorting, numbers: number[]) {
  const algorithms: Record<Sorting, string> = {
    bubble:
      "for(int i=0;i<n-1;i++) for(int j=0;j<n-i-1;j++){comparisons++;if(a[j]>a[j+1]){swap(a[j],a[j+1]);writes+=2;}}",
    insertion:
      "for(int i=1;i<n;i++){int key=a[i];int j=i-1;while(j>=0){comparisons++;if(a[j]<=key)break;a[j+1]=a[j];writes++;j--;}a[j+1]=key;writes++;}",
    selection:
      "for(int i=0;i<n-1;i++){int best=i;for(int j=i+1;j<n;j++){comparisons++;if(a[j]<a[best])best=j;}if(best!=i){swap(a[i],a[best]);writes+=2;}}",
    merge: "mergeSort(a,0,n);",
  };
  const merge = `void mergeSort(vector<int>& a,int left,int right){
    if(right-left<=1)return;
    int middle=(left+right)/2;
    mergeSort(a,left,middle);mergeSort(a,middle,right);
    vector<int> temp;int i=left,j=middle;
    while(i<middle && j<right){comparisons++;if(a[i]<=a[j]){temp.push_back(a[i]);i++;}else{temp.push_back(a[j]);j++;}}
    while(i<middle){temp.push_back(a[i]);i++;}while(j<right){temp.push_back(a[j]);j++;}
    for(int k=0;k<int(temp.size());k++){a[left+k]=temp[k];writes++;}
}\n`;
  return `#include <bits/stdc++.h>\nusing namespace std;\nint comparisons=0;int writes=0;\n${kind === "merge" ? merge : ""}int main(){\n    vector<int> a={${numbers.join(",")}};\n    int n=int(a.size());\n    ${algorithms[kind]}\n    for(int x:a)cout<<x<<' ';\n    return 0;\n}`;
}
