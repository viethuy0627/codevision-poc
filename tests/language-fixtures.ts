export const languageCases: [string, string, string?][] = [
  [
    "conditional char arithmetic",
    `char a='a',b='b';cout<<(true?a+b:'c')<<" "<<(true?~a:'c')<<" "<<(false?++a:b);`,
  ],
  [
    "conditional qualified builtin",
    `int abs=8;int x=1;cout<<(true?std::abs(x):0)/2<<' '<<abs;`,
  ],
  [
    "aliases",
    "using ll=long long;typedef vector<ll> Numbers;Numbers a={3000000000LL,4};ll sum=0;for(ll x:a)sum+=x;cout<<sum;",
  ],
  [
    "alias scope",
    'using T=int;T a=2;{using T=string;T b="ok";cout<<b;}T b=3;cout<<a+b;',
  ],
  [
    "ternary promotions",
    'int a=0;int selected=false?++a:7;cout<<(true?1:2.5)/2<<" "<<selected<<" "<<a;',
  ],
  ["nested ternary", "int x=2;cout<<(x<0?-1:x==0?0:1);"],
  [
    "bit masks",
    'int mask=5;mask|=2;mask^=1;mask&=6;mask<<=2;mask>>=1;cout<<mask<<" "<<(~5)<<" "<<(1<<5)<<" "<<(6&3)<<" "<<(4|2)<<" "<<(7^3);',
  ],
  [
    "wide bitwise",
    'long long x=1LL<<40;size_t y=1ULL<<63;cout<<(x|7)<<" "<<(y>>63)<<" "<<(y<<1)<<" "<<(~y);',
  ],
  [
    "shift promotions",
    'int a=1;long long b=3;auto x=a<<b;cout<<x<<" "<<(x/2);',
  ],
  [
    "getline whitespace",
    'string a,b;getline(cin,a);getline(cin,b);cout<<a<<"|"<<b;',
    "  hello world\n\n",
  ],
  [
    "getline mixed input",
    'int n;cin>>n;string a,b;getline(cin,a);getline(cin,b);cout<<n<<"|"<<a<<"|"<<b;',
    "2\nhello world\n",
  ],
  [
    "getline delimiter",
    `string s;while(getline(cin,s,','))cout<<"["<<s<<"]";`,
    ",a,,b",
  ],
  [
    "getline eof",
    'string s;while(getline(cin,s))cout<<"["<<s<<"]";',
    "a\n\nb\n",
  ],
  [
    "cin char cursor",
    'char a,b;cin>>a>>b;string s;getline(cin,s);cout<<a<<b<<"|"<<s;',
    "abcd ef\n",
  ],
];
