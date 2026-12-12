const P=require(process.cwd()+'/research/core.js'),g=P.PROFILES.rally;
let sets=[[],[],[],[],[]],mid=a=>a.slice(1).map((v,i)=>(v+a[i])/2)
for(let i=0;i<5;i++)for(let height of i===3?mid(g.heights):g.heights)for(let speed of i===1?mid(g.speeds):g.speeds)for(let elevation of i===2?mid(g.elevations):g.elevations)for(let [topspin,sidespin] of i===4?[[1500,0],[-600,0],[0,1000],[0,-1000],[3000,1500],[3000,-1500]]:P.SPINS){let b=P.integrate({height,speed,elevation,topspin,sidespin});if(b.first)sets[i].push(b)}
function run(x,d,angleStep=4,N=8,delta=0,stride=.08,extended=true){
let r=P.generate({x,y:-d},'rally',extended?sets.flat():sets[0],{angleStep}),cnt={},edge=0
let arr=r.shots.map(s=>{let [a,b]=s.landing,k=Math.min(N-1,Math.max(0,Math.floor((a+4.115)*N/8.23)))+N*Math.min(1.5*N-1,Math.max(0,Math.floor(b*N*1.5/11.885)))
if(Math.abs(a)>4.015)edge++
cnt[k]=(cnt[k]||0)+1
return {k,c:s.core,pts:P.opportunities(s,'rally',stride).map(([u,v,t])=>[u,(v-11.885)**2,t-.25-delta])}})
let cells=Object.keys(cnt).length,rows=[]
for(let i=-180;i<=180;i++){
let X=i/20,m=Infinity,c=Infinity,h=0,w=0,z=0,s=0,rob=0,raw=0
for(let a of arr){let t=-Infinity
for(let j=0;j<a.pts.length;j++){let p=a.pts[j],D=Math.max(0,Math.sqrt((p[0]-X)**2+p[1])-.75)
t=Math.max(t,p[2]-(D<=3.375?Math.sqrt(2*D/3):.75+D/4.5))}
m=Math.min(m,t);if(a.c)c=Math.min(c,t)
let u=1/cnt[a.k]
if(t>=0){h++;w+=u;z+=t;s+=u*t}
let q=Math.max(0,Math.min(1,.5+t/.4));rob+=u*q;raw+=q
}
rows.push({X,m,v:.25*m+.75*c,h,w:w/cells,z:z/arr.length,s:s/cells,rob:rob/cells,raw:raw/arr.length})}
let best=k=>rows.reduce((a,b)=>b[k]>a[k]+1e-9||Math.abs(a[k]-b[k])<1e-9&&Math.abs(b.X)<Math.abs(a.X)?b:a)
let keys=['v','m','h','z','raw','w','s','rob']
console.log([x,d,angleStep,N,delta,stride,+extended].join('/'),arr.length,cells,Math.round(100*edge/arr.length),keys.map(k=>best(k).X).join(','),['v','h','rob'].map(k=>{let a=best(k);return [a.h,Math.round(a.w*1000),Math.round(a.m*1000),Math.round(a.rob*1000)].join('/')}).join(' '))
}
for(let a of [[-3,6],[0,11.885],[-4,11.885],[-3,9],[-4,6],[-2,3],[3,6]])run(...a)
for(let a of [[4,8,0,.08,false],[2],[1],[4,4],[4,16],[4,8,.05],[4,8,-.05],[4,8,0,.02]])run(-3,6,...a)
