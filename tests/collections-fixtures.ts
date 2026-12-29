export const collectionCases: [string, string, string][] = [
  [
    "explicit pair copy can change key",
    "map<int,int> m={{1,2}};pair<int,int> p=*m.begin();p.first=7;cout<<p.first<<m.begin()->first;",
    "71",
  ],
  [
    "nested vector initialization",
    'vector<vector<int>> a={{1,2},{3}};a[0].push_back(5);a[1][0]=7;for(auto row:a){for(int x:row)cout<<x<<" ";cout<<";";}',
    "1 2 5 ;7 ;",
  ],
  [
    "nested vector count copies",
    "vector<vector<int>> a(2,vector<int>(3,4));a[0][0]=9;cout<<a[0][0]<<a[1][0]<<a.size();",
    "942",
  ],
  [
    "nested references",
    "vector<vector<int>> a={{1,2},{3}};for(auto& row:a){for(auto& x:row)x*=2;}cout<<a[0][1]<<a[1][0];",
    "46",
  ],
  [
    "pair construction",
    'pair<int,string> p(3,"abc");p.first=7;p.second="x";auto q=make_pair(2,9);cout<<p.first<<p.second<<q.first<<q.second;',
    "7x29",
  ],
  [
    "pair list and vector sort",
    'vector<pair<int,int>> a={{2,1},{1,7},{1,3}};sort(a.begin(),a.end());for(auto p:a)cout<<p.first<<p.second<<" ";',
    "13 17 21 ",
  ],
  [
    "min heap",
    "priority_queue<int,vector<int>,greater<int>> q;q.push(8);q.push(2);q.push(4);while(!q.empty()){cout<<q.top();q.pop();}",
    "248",
  ],
  [
    "pair min heap",
    'priority_queue<pair<int,int>,vector<pair<int,int>>,greater<pair<int,int>>> q;q.push({3,1});q.push({1,8});q.push({1,2});while(!q.empty()){auto p=q.top();cout<<p.first<<p.second<<" ";q.pop();}',
    "12 18 31 ",
  ],
  [
    "set ordered unique",
    "set<int> s={4,1,4,2};s.insert(3);s.erase(4);for(int x:s)cout<<x;cout<<s.count(7)<<s.size();",
    "12303",
  ],
  [
    "set bounds and insert result",
    "set<int> s={2,5};auto r=s.insert(3);cout<<r.second<<*r.first;auto t=s.insert(3);cout<<t.second<<*s.lower_bound(4);",
    "1305",
  ],
  [
    "map frequency",
    'map<string,int> m; m["cat"]++;m["dog"]+=2;m["cat"]++;for(auto p:m)cout<<p.first<<":"<<p.second<<" ";',
    "cat:2 dog:2 ",
  ],
  [
    "map list and mutation",
    "map<int,int> m={{3,9},{1,4}};for(auto& p:m)p.second+=1;cout<<m.at(1)<<m.count(2);m.erase(3);cout<<m.size();",
    "501",
  ],
  [
    "map nested value",
    "map<int,vector<int>> m;m[2].push_back(7);m[2].push_back(8);cout<<m[2][1]<<m.size();",
    "81",
  ],
  [
    "nested copies independent",
    "vector<vector<int>> a={{1}};auto b=a;b[0].push_back(2);cout<<a[0].size()<<b[0].size();",
    "12",
  ],
  [
    "nested assign copies independently",
    "vector<vector<int>> a;a.assign(2,vector<int>(1,1));a[0][0]=7;cout<<a[1][0];",
    "1",
  ],
  [
    "map iterator arrow",
    "map<int,int> m={{1,4}};auto it=m.find(1);it->second++;cout<<it->first<<it->second;",
    "15",
  ],
  [
    "temporary pair member evaluated once",
    "set<int> s;cout<<s.insert(3).second<<s.size();",
    "11",
  ],
];
