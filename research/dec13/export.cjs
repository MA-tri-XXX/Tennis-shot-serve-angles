const P=require(process.cwd()+'/research/core.js'),g=P.PROFILES.rally;
let sets=[[],[],[],[],[]],mid=a=>a.slice(1).map((v,i)=>(v+a[i])/2)
for(let i=0;i<5;i++)for(let height of i===3?mid(g.heights):g.heights)for(let speed of i===1?mid(g.speeds):g.speeds)for(let elevation of i===2?mid(g.elevations):g.elevations)for(let [topspin,sidespin] of i===4?[[1500,0],[-600,0],[0,1000],[0,-1000],[3000,1500],[3000,-1500]]:P.SPINS){let b=P.integrate({height,speed,elevation,topspin,sidespin});if(b.first)sets[i].push(b)}
for(let [x,d] of [[0,11.885],[-3,6],[-4,11.885],[-4,6],[-2,3],[3,6]]){
let r=P.generate({x,y:-d},'rally',sets.flat()),cnt={},data=r.shots.map(s=>{
let [a,b]=s.landing,k=Math.min(8,Math.max(0,Math.floor((a+4.115)*9/8.23)))+9*Math.min(11,Math.max(0,Math.floor(b*12/11.885)))
cnt[k]=(cnt[k]||0)+1
let p=P.opportunities(s,'rally',.08)
return [k,s.time,p]})
let C=Object.keys(cnt).length
console.log(x,d,data.length,C)
for(let [k,t,p] of data)console.log(1/C/cnt[k],t,p.length,p.flat().join(' '))
}
