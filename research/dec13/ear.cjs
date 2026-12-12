const P=require(process.cwd()+'/research/core.js'),D=11.885
function shot(x,X,speed,depth=9.5,height=1.15,topspin=1600){
let o={x,y:-D},yaw=Math.atan2(X-x,depth+D),l=0,h=30,b
for(let i=0;i<22;i++){let elevation=(l+h)/2;b=P.integrate({speed,height,topspin,sidespin:0,elevation},{dt:1/720});if(b.first.s[1]*Math.cos(yaw)<depth+D)l=elevation;else h=elevation}
let s=P.assess(b,yaw,o,'rally');if(!s)return null
if(height!==1.15)return b.points.filter(p=>p.after).map(p=>[p.t,...P.rotate(p.s,yaw,o)]).find(([t,x,y,z])=>z>=.5&&z<=2.5&&t>=P.movementTime(Math.hypot(x,y-D)))
let a=b.points.filter(p=>p.after).map(p=>[p.t,...P.rotate(p.s,yaw,o)]).find(p=>p[2]>=D)
if(!a)return null
return [...a.slice(0,4),s.netClearance,b.spec.elevation]}
const incoming=shot(0,4*(9.5+D)/(2*D),20)
console.log('incoming',incoming)
for(let V of [20,22,24])for(let X of [3.6,0,-3.6]){
let hit=shot(4,X,V,9.5,incoming[3]);if(!hit){console.log(V,X,"miss");continue}let [t,x,y,height,clear,e]=hit
let bases=[]
for(let speed of [8,11,14,18,22,27,32,38,44])for(let elevation of [-25,-17.5,-10,-5,0,6,12,18.5,25,35,45,55,65])for(let [topspin,sidespin] of P.SPINS){
let b=P.integrate({speed,elevation,height,topspin,sidespin});if(b.first)bases.push(b)}
let r=P.generate({x,y:-y},'rally',bases),cnt={}
let A=r.shots.map(s=>{let [a,b]=s.landing,k=Math.min(8,Math.max(0,Math.floor((a+4.115)*9/8.23)))+9*Math.min(11,Math.max(0,Math.floor(b*12/11.885)));cnt[k]=(cnt[k]||0)+1;return {k,pts:P.opportunities(s,'rally',.02).map(([a,b,t])=>[a,(b-D)**2,t-.25])}})
function score(X){let m=Infinity,q=0;for(let a of A){let u=-Infinity;for(let [h,j,z] of a.pts){let l=Math.max(0,Math.sqrt((X-h)**2+j)-.75);u=Math.max(u,z-(l<=3.375?Math.sqrt(2*l/3):.75+l/4.5));if(u>.2)break}m=Math.min(m,u);q+=Math.max(0,Math.min(1,.5+2.5*u))/cnt[a.k]}return {X,m,q:q/Object.keys(cnt).length*100}}
let rows=Array.from({length:181},(_,i)=>score(i/10-9)),max=Math.max(...rows.map(a=>a.q)),best=rows.filter(a=>a.q>=max-.5).sort((a,b)=>b.m-a.m)[0]
let recovery=[0,1.5,3].map(v=>{let dur=t-v/3,pos=3.4+v*v/6-.75*dur**2;return [pos,Math.max(0,pos-best.X),score(Math.max(pos,best.X)).q]})
console.log(JSON.stringify([V,X,t,x,height,y,A.length,best.X,best.q,recovery],(k,v)=>typeof v==='number'?+v.toFixed(3):v))}
