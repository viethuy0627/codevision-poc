export const dijkstraCode = `#include <bits/stdc++.h>
using namespace std;
int main(){
    int n,m,source,target;cin>>n>>m>>source>>target;
    vector<vector<pair<int,int>>> graph(n);
    for(int i=0;i<m;i++){int u,v,w;cin>>u>>v>>w;graph[u].push_back(make_pair(v,w));}
    const int INF=1000000;
    vector<int> dist(n,INF),parent(n,-1),settled(n,0);
    priority_queue<pair<int,int>,vector<pair<int,int>>,greater<pair<int,int>>> frontier;
    dist[source]=0;frontier.push(make_pair(0,source));
    while(!frontier.empty()){
        auto current=frontier.top();frontier.pop();
        int d=current.first,u=current.second;
        if(d!=dist[u])continue;
        settled[u]=1;
        for(auto edge:graph[u]){
            int v=edge.first,w=edge.second;
            if(d+w<dist[v]){
                dist[v]=d+w;parent[v]=u;
                frontier.push(make_pair(dist[v],v));
            }
        }
    }
    if(dist[target]==INF)cout<<"UNREACHABLE";
    else{
        cout<<dist[target]<<endl;
        vector<int> path;
        for(int v=target;v!=-1;v=parent[v])path.push_back(v);
        reverse(path.begin(),path.end());
        for(int v:path)cout<<v<<' ';
    }
    return 0;
}`;
export function graphInput(
  n: number,
  source: number,
  target: number,
  text: string,
) {
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 8 ||
    !Number.isInteger(source) ||
    !Number.isInteger(target) ||
    source < 0 ||
    target < 0 ||
    source >= n ||
    target >= n
  )
    throw Error("Dùng 1–8 đỉnh; nguồn/đích nằm trong [0,n-1].");
  const rows = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (rows.length > 16) throw Error("Tối đa 16 cạnh để trace dễ quan sát.");
  const edges = rows.map((row) => {
    const cells = row.split(/\s+/);
    if (cells.length !== 3 || cells.some((v) => !/^\d+$/.test(v)))
      throw Error("Mỗi dòng là u v w: ba số nguyên không âm.");
    const [u, v, w] = cells.map(Number);
    if (
      !Number.isSafeInteger(u) ||
      !Number.isSafeInteger(v) ||
      !Number.isSafeInteger(w) ||
      u >= n ||
      v >= n ||
      w > 1000
    )
      throw Error(
        "Cạnh cần đỉnh hợp lệ và trọng số 0–1000. Dijkstra không dùng trọng số âm.",
      );
    return [u, v, w];
  });
  return `${n} ${edges.length} ${source} ${target}\n${edges.map((e) => e.join(" ")).join("\n")}`;
}
