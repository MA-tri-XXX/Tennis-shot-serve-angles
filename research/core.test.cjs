const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('./core.js');
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b} (tol ${t})`);
const spec={height:1.2,speed:24,elevation:12,topspin:1800,sidespin:0};
test('Published HTML contains the exact independently tested kernel',()=>{
  const source=fs.readFileSync('index.html','utf8').match(/<script id="physics-core">([\s\S]*?)<\/script>/)[1];
  assert.equal(source,fs.readFileSync('research/core.js','utf8'));
  const ui=fs.readFileSync('index.html','utf8').match(/\/\/ BEGIN PHYSICS UI\n([\s\S]*?)\n\/\/ END PHYSICS UI/)[1];
  assert.equal(ui,fs.readFileSync('research/ui.js','utf8'));
  const ctx={};vm.runInNewContext(source+';this.api=TennisPhysics',ctx);assert.ok(ctx.api.C.radius>0);
});
test('Vacuum trajectory and sphere-ground event match closed-form ballistics',()=>{
  const s={height:1.3,speed:25,elevation:15};const b=P.integrate(s,{cd:0,liftSlope:0,dt:1/180});
  const a=s.elevation*Math.PI/180,vz=s.speed*Math.sin(a);
  const t=(vz+Math.sqrt(vz*vz+2*P.C.g*(s.height-P.C.radius)))/P.C.g;
  close(b.first.t,t,1e-8);close(b.first.s[1],s.speed*Math.cos(a)*t,1e-7);close(b.first.s[2],P.C.radius);
});
test('Drag dissipates translational energy and Magnus does no instantaneous work',()=>{
  const s=[0,0,2,5,20,-2],w=[-200,50,80],v=s.slice(3);
  const a=P.derivative(s,w,{g:0}),noSpin=P.derivative(s,[0,0,0],{g:0});
  assert.ok(v.reduce((sum,x,i)=>sum+x*a[i+3],0)<0);
  close(v.reduce((sum,x,i)=>sum+x*(a[i+3]-noSpin[i+3]),0),0,1e-9);
});
test('Topspin bends down, backspin up; side spin bends left/right',()=>{
  const s=[0,0,1,0,20,0],flat=P.derivative(s,[0,0,0]);
  assert.ok(P.derivative(s,[-200,0,0])[5]<flat[5]);assert.ok(P.derivative(s,[200,0,0])[5]>flat[5]);
  assert.ok(P.derivative(s,[0,0,200])[3]<0);assert.ok(P.derivative(s,[0,0,-200])[3]>0);
});
test('Magnus force tends continuously to zero for spin parallel to airflow',()=>{
  const s=[0,0,1,0,20,0],flat=P.derivative(s,[0,0,0],{g:0,cd:0});
  const axial=P.derivative(s,[0,200,0],{g:0,cd:0}),near=P.derivative(s,[1e-6,200,0],{g:0,cd:0});
  close(axial[5],flat[5]);assert.ok(Math.abs(near[5])<1e-6);
});
test('Rigid-sphere bounce conserves energy when frictionless/elastic and dissipates otherwise',()=>{
  const s=[0,0,P.C.radius,8,22,-6],w=[-180,100,50];
  const energy=(s,w)=>s.slice(3).reduce((a,x)=>a+x*x,0)+(2/3)*P.C.radius**2*w.reduce((a,x)=>a+x*x,0);
  const ideal=P.rebound(s,w,{restitution:1,friction:0}),real=P.rebound(s,w);
  close(energy(ideal.state,ideal.spin),energy(s,w));assert.ok(energy(real.state,real.spin)<energy(s,w));
  assert.ok(real.state[5]>0);
});
test('Event solver records exactly two impacts and a velocity discontinuity',()=>{
  const b=P.integrate(spec);const i=b.first.index;
  close(b.points[i].t,b.points[i+1].t);assert.equal(b.points[i].after,false);assert.equal(b.points[i+1].after,true);
  assert.ok(b.points[i].s[5]<0&&b.points[i+1].s[5]>0);close(b.points.at(-1).s[2],P.C.radius);
});
test('Closest segment distance handles perpendicular, parallel and degenerate segments',()=>{
  close(P.segmentDistance([0,-1,0],[0,1,0],[-1,0,1],[1,0,1]),1);
  close(P.segmentDistance([0,0,0],[2,0,0],[0,2,0],[2,2,0]),2);
  close(P.segmentDistance([0,0,0],[0,0,0],[0,0,1],[0,0,1]),1);
  close(P.segmentDistance([0,-1,0],[0,1,0],[-1,0,0],[1,0,0]),0);
});
test('Net specification has centre, singles supports and flat outer spans',()=>{
  close(P.netHeight(0),.914);close(P.netHeight(P.C.support),1.07);close(P.netHeight(P.C.netPost),1.07);
  close(P.netHeight(3),P.netHeight(-3));
});
test('Ball radius prevents a centre-only skim from being declared clear',()=>{
  const b=P.integrate({height:.94,speed:25,elevation:0},{cd:0});
  assert.equal(P.assess(b,0,{x:0,y:-.1},'rally'),null);
});
test('Low around-post return can be admissible in a rally, never as a serve',()=>{
  const b=P.integrate({height:.5,speed:22,elevation:0});
  const s=P.assess(b,-72*Math.PI/180,{x:8.5,y:-.5},'rally');
  assert.ok(s&&s.crossing.aroundPost&&s.crossing.s[2]<P.C.netCentre);
  assert.equal(P.assess(b,-72*Math.PI/180,{x:8.5,y:-.5},'serve'),null);
});
test('Boundary solutions land on side lines rather than just near a grid cell',()=>{
  const b=P.integrate(spec),origin={x:-.8,y:-6.55};
  const all=P.boundaryYaws(b,origin,'rally').map(a=>P.rotate(b.first.s,a,origin));
  for(const side of [-1,1])assert.ok(all.some(s=>Math.abs(s[0]-side*P.C.halfWidth)<1e-8));
});
test('Halving integration step leaves landing time and position stable',()=>{
  for(const sidespin of [0,1500,-2000]){
    const a=P.integrate({...spec,sidespin},{dt:1/180}),b=P.integrate({...spec,sidespin},{dt:1/360});
    close(a.first.t,b.first.t,2e-7);for(let i=0;i<3;i++)close(a.first.s[i],b.first.s[i],1e-5);
  }
});
test('Movement model includes reaction, acceleration, speed limit and reach',()=>{
  close(P.movementTime(.5),.25);close(P.movementTime(.75+1.5),1.25);
  close(P.movementTime(.75+3.375),1.75);close(P.movementTime(.75+3.375+4.5),2.75);
  assert.throws(()=>P.movementTime(5,{maxSpeed:0}));
});
let bases;
test('Full launch catalogue is finite and outputs admissible shots/core subset',()=>{
  bases=P.catalogue('rally');const r=P.generate({x:0,y:-8},'rally',bases);
  assert.ok(r.shots.length>0&&r.core.length>0&&r.core.length<r.shots.length);
  for(const s of r.shots){assert.ok(Math.abs(s.landing[0])<=P.C.halfWidth+1e-8);assert.ok(s.landing[1]>=-1e-8&&s.landing[1]<=P.C.halfLength+1e-8);assert.ok(s.netClearance>=-1e-8);}
  for(const s of r.core)assert.ok(P.assess(s.base,s.yaw,s.origin,'rally',.2,.3));
  assert.ok(r.sideLeft&&r.sideRight);close(r.sideLeft.landing[1],r.sideRight.landing[1],1e-5);
  const p=P.recommend(r);assert.equal(p.status,'conditional');close(p.x,0,.051);
});
test('Mirror positions produce mirrored extrema and recommended positions',()=>{
  bases=bases||P.catalogue('rally');const a=P.generate({x:-3,y:-8},'rally',bases),b=P.generate({x:3,y:-8},'rally',bases);
  close(a.outer.left.bearing,-b.outer.right.bearing,1e-6);close(a.sideLeft.landing[1],b.sideRight.landing[1],1e-5);
  const x=P.recommend(a),y=P.recommend(b);close(x.x,-y.x,.051);
});
test('Serve lands only in the diagonal service box and forbids pre-bounce interception',()=>{
  const r=P.generate({x:-1,y:-12.55},'serve',P.catalogue('serve'));
  assert.ok(r.shots.length>0&&r.core.length>0);
  for(const s of r.shots){assert.ok(s.landing[0]>=-1e-8&&s.landing[1]<=P.C.service+1e-8);
    for(const p of P.opportunities(s,'serve'))assert.ok(p[2]>=s.time);}
  assert.ok(P.recommend(r));
});
test('No-solution/unreturnable states do not fabricate a recommendation',()=>{
  assert.equal(P.recommend({shots:[]}),null);
  const bad={base:{points:[{t:.1,s:[0,1,3,0,0,0],after:false}]},yaw:0,origin:{x:0,y:0},core:false};
  assert.equal(P.recommend({shots:[bad],mode:'rally'}).status,'unresolved');
});
test('Denser heading grid contains the coarse-grid extreme witnesses',()=>{
  const small=[P.integrate(spec),P.integrate({...spec,height:2.2,speed:32,elevation:0})];
  const a=P.generate({x:-2,y:-8},'rally',small,{angleStep:8}),b=P.generate({x:-2,y:-8},'rally',small,{angleStep:4});
  assert.ok(a.outer&&b.outer);assert.ok(b.outer.left.bearing<=a.outer.left.bearing+1e-8);assert.ok(b.outer.right.bearing>=a.outer.right.bearing-1e-8);
});
test('Invalid launch/mode/origin parameters fail explicitly',()=>{
  assert.throws(()=>P.integrate({...spec,height:NaN}));assert.throws(()=>P.integrate(spec,{dt:0}));
  assert.throws(()=>P.generate({x:0,y:1},'rally',[]));assert.throws(()=>P.catalogue('other'));
});
