const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./core.js');
const bases=P.catalogue('serve');
test('Low contacts have admissible, mirrored serves into either diagonal box',()=>{
  for(const height of [.5,1.2,1.8]){
    const opt={opponent:{minHeight:height,maxHeight:height,serveMaxSpeed:30}};
    const a=P.generate({x:-1,y:-12.55},'serve',bases,opt),b=P.generate({x:1,y:-12.55},'serve',bases,opt);
    assert.ok(a.shots.length>0&&a.core.length>0);assert.equal(a.shots.length,b.shots.length);
    assert.ok(Math.abs(a.outer.left.bearing+b.outer.right.bearing)<1e-7);
    for(const s of a.shots){assert.equal(s.base.spec.height,height);assert.ok(s.landing[0]>=-1e-8&&s.landing[1]>=0&&s.landing[1]<=6.40000001);
      assert.ok(!s.crossing.aroundPost&&s.netClearance>=-1e-8);
      for(const p of P.opportunities(s,'serve'))assert.ok(p[2]>=s.time);
    }
    const x=P.recommend(a),y=P.recommend(b);assert.equal(x.status,'conditional');assert.ok(Math.abs(x.x+y.x)<.051);
  }
});
test('Original overarm launch catalogue survives the additive extension',()=>{
  const expected=P.PROFILES.serve.heights.length*P.PROFILES.serve.speeds.length*P.PROFILES.serve.elevations.length*P.SPINS.length;
  assert.equal(bases.filter(b=>b.spec.height>=2.2).length,expected);
  assert.equal(new Set(bases.map(b=>JSON.stringify(b.spec))).size,bases.length);
});
test('Lowering speed bounds filters low serves without adding new witnesses',()=>{
  const origin={x:-1,y:-12.55},a=P.generate(origin,'serve',bases,{opponent:{maxHeight:1.8,serveMaxSpeed:30}});
  const b=P.generate(origin,'serve',bases,{opponent:{maxHeight:1.8,serveMaxSpeed:14}});
  const keys=new Set(a.shots.map(s=>JSON.stringify([s.base.spec,s.yaw])));
  assert.ok(b.shots.length>0&&b.shots.length<a.shots.length);
  for(const s of b.shots)assert.ok(keys.has(JSON.stringify([s.base.spec,s.yaw])));
  const c=P.generate(origin,'serve',bases,{opponent:{maxHeight:1.8,serveMaxSpeed:20}});
  // A tighter numerical bound need not shrink the legal set if excluded launches
  // were already net/out faults. Equality is a valid monotonic result.
  assert.ok(c.shots.length<=a.shots.length);
});
test('Ground event inside the first step is found even if launch is initially ascending',()=>{
  const spec={height:P.C.radius+.0005,speed:10,elevation:.05};
  const b=P.integrate(spec,{dt:.05,cd:0,liftSlope:0});
  const vz=spec.speed*Math.sin(spec.elevation*Math.PI/180),t=(vz+Math.sqrt(vz*vz+2*P.C.g*.0005))/P.C.g;
  assert.ok(t<.05);assert.ok(Math.abs(b.first.t-t)<1e-8);
});
