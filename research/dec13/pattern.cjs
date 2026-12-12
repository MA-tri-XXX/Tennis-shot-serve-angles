const P=require(process.cwd()+'/research/core.js'),D=11.885,o={x:4,y:-D},dt=1/720
function need(d,v){let l=Math.max(0,d-.75);return .25+(l<=v*v/6?Math.sqrt(2*l/3):l<=(40.5-v*v)/6?(2*Math.sqrt(3*l+v*v/2)-v)/3:l/4.5+.75+(4.5-v)**2/27)}
for(let depth of [6,9.5,11.3])for(let a of [12,25,45,'ref'])for(let x of [3.6,0,-3.6]){
let yaw=Math.atan2(x-4,depth+D),lo=a==='ref'?0:8,hi=a==='ref'?35:44,b
for(let i=0;i<22;i++){let m=(lo+hi)/2;b=P.integrate({speed:a==='ref'?20:m,elevation:a==='ref'?m:a,height:1.270724395912209,topspin:1600,sidespin:0},{dt});if(b.first.s[1]*Math.cos(yaw)<depth+D)lo=m;else hi=m}
let s=P.assess(b,yaw,o,'rally')
if(!s||Math.abs(s.landing[1]-depth)>.001){console.log('skip',depth,a,x);continue}
let line=[depth,a,x,b.spec.speed,s.netClearance],pts=b.points.map(n=>[n.t,...P.rotate(n.s,yaw,o),n.after]).filter(([t,X,y,z])=>y>=.3&&z>=.15&&z<=2.5)
for(let start of [-2,0,2]){
let best=[-100,-100,-100],earliest=null,post=null
for(let [t,X,y,z,,,,after] of pts){
let d=Math.hypot(start-X,y-D)
for(let [i,v] of [4.5,1.5,0].entries()){let r=t-need(d,v);best[i]=Math.max(best[i],r);if(i===0&&r>=0){earliest??=t;if(after)post??=t}}
}
line.push([earliest,post,...best])}
console.log(JSON.stringify(line,(k,v)=>typeof v==='number'?+v.toFixed(3):v))}
