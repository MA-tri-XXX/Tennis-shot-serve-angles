const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./core.js');
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
let bases,broad,limited;
const fingerprint=s=>JSON.stringify([s.base.spec,s.yaw,s.landing]);
test('Opponent profile narrows the same sampled catalogue without inventing new trajectories',()=>{
  bases=P.catalogue('rally');broad=P.generate({x:-1,y:-8},'rally',bases);
  limited=P.generate({x:-1,y:-8},'rally',bases,{opponent:{maxHeight:2.6,rallyMaxSpeed:32,maxTopspin:1800,maxSidespin:1500}});
  assert.ok(limited.shots.length>0&&limited.shots.length<broad.shots.length);
  const all=new Set(broad.shots.map(fingerprint));
  for(const s of limited.shots){assert.ok(all.has(fingerprint(s)));assert.ok(P.availableLaunch(s.base.spec,'rally',limited.opponent));}
  assert.ok(limited.outer.left.bearing>=broad.outer.left.bearing-1e-8);assert.ok(limited.outer.right.bearing<=broad.outer.right.bearing+1e-8);
});
test('Receiver settings do not mutate trajectories or the opponent profile',()=>{
  broad=broad||P.generate({x:-1,y:-8},'rally',P.catalogue('rally'));
  const before=broad.shots.map(fingerprint);const a=P.recommend(broad,{reaction:.2}),b=P.recommend(broad,{reaction:.4});
  assert.equal(a.status,'conditional');assert.equal(b.status,'conditional');close(a.x,b.x);
  close(a.value-b.value,.2);close(a.outer-b.outer,.2);close(a.inner-b.inner,.2);
  assert.deepEqual(broad.shots.map(fingerprint),before);assert.deepEqual(broad.opponent,{...P.DEFAULT_OPPONENT});
});
test('Acceleration, reach and speed independently affect time to intercept',()=>{
  for(const distance of [1,3,6,12]){
    const initial=P.movementTime(distance);
    assert.ok(P.movementTime(distance,{acceleration:4})<=initial);
    assert.ok(P.movementTime(distance,{reach:.9})<=initial);
    assert.ok(P.movementTime(distance,{maxSpeed:6})<=initial);
  }
});
test('Receiver contact heights independently restrict admissible contact windows',()=>{
  broad=broad||P.generate({x:-1,y:-8},'rally',P.catalogue('rally'));
  const shot=broad.shots[0],low=P.opportunities(shot,'rally',.04,{maxContactHeight:1.2});
  const times=new Set(P.opportunities(shot,'rally',.04).map(p=>p[2]));
  assert.ok(low.length);for(const p of low){
    assert.ok(times.has(p[2]));
    const node=shot.base.points.find(n=>Math.abs(n.t-p[2])<1e-10);
    assert.ok(node.s[2]>=.15&&node.s[2]<=1.2);
  }
  assert.throws(()=>P.opportunities(shot,'rally',0));
  assert.throws(()=>P.recommend(broad,{minContactHeight:2,maxContactHeight:1}));
});
test('An omitted spin in an explicitly integrated launch means zero spin',()=>{
  const s={height:1.2,speed:22,elevation:12};
  assert.ok(P.availableLaunch(s,'rally',P.DEFAULT_OPPONENT));
});
test('An empty opponent height range in the discrete serve catalogue stays explicit',()=>{
  const r=P.generate({x:-1,y:-12.55},'serve',P.catalogue('serve'),{opponent:{minHeight:.6,maxHeight:.7}});
  assert.equal(r.launches,0);assert.equal(r.shots.length,0);assert.equal(r.outer,null);assert.equal(P.recommend(r),null);
});
test('Impossible and nonfinite profile parameters are rejected',()=>{
  for(const p of [{minHeight:2,maxHeight:1},{rallyMaxSpeed:Infinity},{serveMaxSpeed:0},{maxSidespin:-1},{maxTopspin:5000}])assert.throws(()=>P.opponentProfile(p));
  for(const p of [{reach:-1},{reaction:NaN},{acceleration:0},{maxSpeed:Infinity},{maxContactHeight:5}])assert.throws(()=>P.receiverProfile(p));
});
