export const differentialCases: [string, string, string?][] = [
  [
    "vector initialization",
    'vector<int> a; vector<int> b(3,7); vector<int> c={4,1,9}; a=c; a[0]=2; for(int x:a)cout<<x<<" ";cout<<b.size()<<" "<<c[0];',
  ],
  [
    "all vector operations",
    'vector<int> v={1,2,3}; v.reserve(16);v.push_back(4);v.resize(6,9);v.pop_back();v.insert(v.begin()+1,8);v.erase(v.begin()+2,v.begin()+4);v.front()=7;v.back()=5;for(int x:v)cout<<x<<" ";v.assign(2,6);cout<<v.size()<<v.at(1);v.clear();cout<<v.empty();',
  ],
  [
    "iterator and reverse",
    'vector<int> v={2,4,6};auto it=v.begin();++it;*it=5;cout<<*it<<" "<<(v.end()-v.begin())<<" ";reverse(v.begin(),v.end());for(auto x:v)cout<<x;',
  ],
  [
    "sort descending comparator",
    'vector<int> v={3,9,1,3};sort(v.begin(),v.end(),greater<int>());for(int x:v)cout<<x<<" ";',
  ],
  [
    "sort and bounds",
    'vector<int> v={5,1,3,3,8};sort(v.begin(),v.end());cout<<(lower_bound(v.begin(),v.end(),3)-v.begin())<<" "<<(upper_bound(v.begin(),v.end(),3)-v.begin())<<" "<<binary_search(v.begin(),v.end(),4);',
  ],
  [
    "erase remove and unique",
    "vector<int> v={1,1,2,3,2,2};v.erase(remove(v.begin(),v.end(),3),v.end());sort(v.begin(),v.end());v.erase(unique(v.begin(),v.end()),v.end());for(auto x:v)cout<<x;",
  ],
  [
    "numeric algorithms",
    'vector<int> v(5);iota(v.begin(),v.end(),3);fill(v.begin()+1,v.begin()+3,9);cout<<accumulate(v.begin(),v.end(),0)<<" "<<count(v.begin(),v.end(),9)<<" "<<*min_element(v.begin(),v.end())<<" "<<*max_element(v.begin(),v.end());',
  ],
  [
    "rotate and find",
    'vector<int> v={1,2,3,4};rotate(v.begin(),v.begin()+2,v.end());cout<<*find(v.begin(),v.end(),4)<<" ";for(int x:v)cout<<x;',
  ],
  [
    "raw array algorithms",
    'int a[]={5,1,3};sort(a,a+3);for(int x:a)cout<<x;cout<<" "<<accumulate(begin(a),end(a),0);',
  ],
  [
    "stack",
    "stack<int> s;s.push(2);s.push(4);s.top()=8;cout<<s.top()<<s.size();s.pop();cout<<s.top();s.pop();cout<<s.empty();",
  ],
  [
    "queue",
    "queue<int> q;q.push(2);q.push(5);q.back()=7;cout<<q.front()<<q.back();q.pop();cout<<q.front()<<q.size();",
  ],
  [
    "priority queue",
    'priority_queue<int> q;for(int i=0;i<8;i++)q.push((i*7)%11);while(!q.empty()){cout<<q.top()<<" ";q.pop();}',
  ],
  [
    "long long exact 64-bit",
    'long long a=9007199254740993LL,b=3;cout<<a+b<<" "<<a*b<<" "<<a/b<<" "<<-a%5LL;',
  ],
  [
    "long long input",
    "long long a,b;cin>>a>>b;cout<<a+b;",
    "9007199254740993 7",
  ],
  [
    "long long vector and accumulate",
    "vector<long long> a={9007199254740993LL,7LL};cout<<accumulate(a.begin(),a.end(),0LL);",
  ],
  [
    "unsigned size semantics",
    'vector<int> v={1,2};int negative=-1;cout<<(negative<v.size())<<" "<<v.size();',
  ],
  [
    "string access",
    "string s=\"abc\";s[1]='x';s.push_back('d');s.pop_back();cout<<s<<s.size()<<s.substr(1,2);",
  ],
  [
    "string iterators",
    'string s="dcba";sort(s.begin(),s.end());for(char c:s)cout<<c;',
  ],
  [
    "math helpers",
    'cout<<min(5,2)<<max(5,2)<<abs(-7)<<gcd(18,24)<<lcm(6,8)<<" "<<sqrt(9)<<pow(2,5);',
  ],
  [
    "multiple declarations and loop updates",
    "const int n=4;int sum=0;for(int i=0,j=n-1;i<n;i++,j--){sum+=i+j;}cout<<sum;",
  ],
  [
    "vector bool",
    "vector<bool> v(4,false);v[1]=true;v.push_back(true);for(bool x:v)cout<<x;",
  ],
  [
    "reference to scalar and element",
    "int x=3;int& r=x;r=7;vector<int> a={1,2};int& first=a[0];first=9;cout<<x<<a[0];",
  ],
  ["const reference temporary", "const int& x=3;cout<<x;"],
  ["std qualified avoids shadowing", "int max=3;cout<<max<<std::max(7,9);"],
  [
    "negative iterator distance",
    "vector<int> v={1,2,3};cout<<distance(v.end(),v.begin());",
  ],
  [
    "stable reference without reallocation",
    "vector<int> v={1,2};v.reserve(8);auto it=v.begin();int& r=v[0];v.push_back(3);r=7;cout<<*it<<v.size();",
  ],
  [
    "assign iterator range and constructor",
    "vector<int> a={1,2,3,4};vector<int> b(a.begin()+1,a.end());a.assign(b.begin(),b.end()-1);for(int x:a)cout<<x;",
  ],
  [
    "const iteration and string chars",
    "const vector<int> v={4,2};for(const auto& x:v)cout<<x;string s=\"abc\";s.front()='z';cout<<s;",
  ],
];
