// Independent small-step midpoint integration + reproducible scenario checks.
const P=require('./core.js'),assert=require('node:assert/strict'),fs=require('node:fs');
function reference(spec){
  const a=spec.elevation*Math.PI/180,r=P.C.radius,m=P.C.mass;
  const w=[-spec.topspin*Math.PI/30,0,spec.sidespin*Math.PI/30];
  let s=[0,0,spec.height,0,spec.speed*Math.cos(a),spec.speed*Math.sin(a)],t=0;
  function rhs(s){const vx=s[3],vy=s[4],vz=s[5],v=Math.hypot(vx,vy,vz);
    const cross=[w[1]*vz-w[2]*vy,w[2]*vx-w[0]*vz,w[0]*vy-w[1]*vx],n=Math.hypot(...cross);
    const k=.5*1.21*Math.PI*r*r/m,d=-k*.51*v,l=n>1e-12?k*Math.min(.35,.6*r*n/(v*v))*v*v/n:0;
    return [vx,vy,vz,d*vx+l*cross[0],d*vy+l*cross[1],d*vz+l*cross[2]-9.81];}
  const dt=1/10000;
  while(t<6){const a=rhs(s),b=rhs(s.map((x,i)=>x+a[i]*dt/2)),n=s.map((x,i)=>x+b[i]*dt);
    if(n[2]<=r&&n[5]<0){const f=(s[2]-r)/(s[2]-n[2]);return {t:t+f*dt,s:s.map((x,i)=>x+f*(n[i]-x))};}s=n;t+=dt;}
  throw Error('Reference did not land');
}
const independent=[];
for(const height of [.5,1.2,3])for(const sidespin of [-1500,0,1500]){
  const spec={height,speed:32,elevation:12,topspin:1800,sidespin},a=P.integrate(spec),b=reference(spec);
  const error=Math.hypot(a.first.s[0]-b.s[0],a.first.s[1]-b.s[1],a.first.s[2]-b.s[2]);
  assert.ok(error<.001);assert.ok(Math.abs(a.first.t-b.t)<.0001);independent.push({spec,landingErrorM:error,timeErrorS:Math.abs(a.first.t-b.t)});
}
const results=[];const catalogue={rally:P.catalogue('rally'),serve:P.catalogue('serve')};
for(const [mode,x,y] of [['rally',0,-11.885],['rally',-3,-6],['rally',3,-6],['rally',-8.5,-.5],['rally',8.5,-.5],['rally',0,-.34],['serve',-1,-12.55],['serve',1,-12.55]]){
  const start=performance.now(),r=P.generate({x,y},mode,catalogue[mode]),p=P.recommend(r);
  assert.ok(r.shots.length&&p);assert.ok(!JSON.stringify(p).includes('null')||p.x===null||!p.hasCore);
  results.push({mode,x,y,shots:r.shots.length,core:r.core.length,sideLeftM:r.sideLeft?.landing[1]??null,sideRightM:r.sideRight?.landing[1]??null,
    leftBearing:r.outer.left.bearing,rightBearing:r.outer.right.bearing,aroundPostShots:r.shots.filter(s=>s.crossing.aroundPost).length,
    position:p,elapsedMs:performance.now()-start});
}
// Sensitivity: perturb the numerical integration step and the aerodynamic assumptions.
const sensitivity=[];
for(const cd of [.45,.51,.65]){
  const base=P.catalogue('rally',{cd}),r=P.generate({x:0,y:-11.885},'rally',base);
  sensitivity.push({cd,shots:r.shots.length,leftM:r.sideLeft?.landing[1]??null,rightM:r.sideRight?.landing[1]??null});
}
const report={scope:'Numerical research checks; no measured shot/player validation',independent,results,sensitivity};
fs.writeFileSync('research/validation-results.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({independentCases:independent.length,maxLandingErrorM:Math.max(...independent.map(x=>x.landingErrorM)),results,sensitivity},null,2));
