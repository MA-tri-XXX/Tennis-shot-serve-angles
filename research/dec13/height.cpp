#include<bits/stdc++.h>
using namespace std;
struct P{double x,y,t,h;};struct S{double w,t;vector<P>p;};
struct R{double x,y,q=0,m=100;};
int main(int argc,char**argv){double w=atof(argv[1]),gap=atof(argv[2]),pen=atof(argv[3]),high=atof(argv[4]);ios::sync_with_stdio(false);cin.tie(nullptr);double x,d;int n,c;
while(cin>>x>>d>>n>>c){vector<S>a(n);int empty=0;
for(auto&s:a){int k;cin>>s.w>>s.t>>k;s.p.resize(k);for(auto&p:s.p){cin>>p.x>>p.y>>p.t>>p.h;p.t-=pen*min(1.,max({0.,(.55-p.h)/.4,(p.h-high)/.6}));}if(!k||s.p.back().t<=s.t)empty++;}
cout<<x<<" "<<d<<" "<<n<<" "<<c<<" empty "<<empty<<endl;
vector<R>r[6];set<pair<double,double>> seen;
auto calc=[&](double X,double Y){
if(Y<2||Y>16||abs(X)>9||!seen.emplace(X,Y).second)return;
R z[6];for(auto&v:z)v.x=X,v.y=Y;
for(auto&s:a){double u=-1e5,b=-1e5;
for(auto&p:s.p){double h=X-p.x,j=Y-p.y,dist=sqrt(h*h+j*j),l=max({0.,dist-.75,gap-dist}),f=p.t-.25-(l<=w*w/6?sqrt(2*l/3):l<=(40.5-w*w)/6?(2*sqrt(3*l+w*w/2)-w)/3:l/4.5+.75+(4.5-w)*(4.5-w)/27);
u=max(u,f);b=u;if(u>.4)break;}
for(int i=0;i<6;i++){double v=(i<3?u:b)-.1*(i%3);z[i].m=min(v,z[i].m);z[i].q+=s.w*clamp(.5+2.5*v,0.,1.);}}
for(int i=0;i<6;i++)r[i].push_back(z[i]);};
for(double y=2;y<=16;y+=.5)for(double h=-9;h<=9;h+=.5)calc(h,y);
for(double h=-9;h<=9;h+=.25)calc(h,11.885);
auto pick=[](vector<R>&v,double eps,bool line=false){R q={0,0,-1,-1e6},m=q;for(auto z:v)if((!line||z.y==11.885)&&z.q>q.q)q=z;
for(auto z:v)if((!line||z.y==11.885)&&z.q>=q.q-eps-1e-12&&z.m>m.m)m=z;return m;};
vector<R> anchors;for(auto&v:r)for(double e:{0.,.005})anchors.push_back(pick(v,e));
for(auto z:anchors)for(double h=-.5;h<=.5;h+=.25)for(double j=-.5;j<=.5;j+=.25)calc(z.x+h,z.y+j);
auto show=[&](){auto&v=r[0];for(auto z:{pick(v,0),pick(v,.005),pick(v,0,true)})cout<<z.x<<","<<z.y<<","<<round(z.q*10000)/100<<","<<round(z.m*1000)<<" ";cout<<endl;};show();
for(double step:{.125,.0625}){for(double e:{0.,.005}){auto z=pick(r[0],e);for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)calc(z.x+i*step,z.y+j*step);}show();}}}
