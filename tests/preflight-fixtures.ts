export const invalidPrograms = [
  'int main(){if(false){int x="hello";}cout<<"OK";return 0;}',
  'int bad(){return missing;}int main(){cout<<"OK";return 0;}',
  "int main(){if(false){int x;x.unknown();}return 0;}",
  "int main(){if(false){const int x=1;x=2;}return 0;}",
  "int main(){cout<<1<2;return 0;}",
  "int main(){cout<<1|2;return 0;}",
  "int main(){int x;cin>>x+1;return 0;}",
];
