const test=require('node:test');
const assert=require('node:assert/strict');
const {range,windows,margin,search}=require('./motion.js');
const {rally}=require('./rally.js');
const P=require('../core.js');
const check=require('../check-position.cjs');
function close(a,b,eps=1e-8) {assert.ok(Math.abs(a-b)<eps, a+' != '+b)}

test('fixed depth, free depth, no shot, empty window and no core',()=>{
  check(null,0,false);
  const shot={base:{points:[]},origin:{x:0,y:-2},yaw:0,core:false};
  const sample={mode:'rally',shots:[shot]};
  check(P.recommend(sample),1,false);
  shot.base.points.push({s:[0,13,1,0,0,0],t:2});
  for (const hasCore of [false,true]) for (const free of [false,true]) {
    shot.core=hasCore;
    const p=P.recommend(sample,{searchDepth:free});
    check(p,1,hasCore,free);
    for (const outer of [null,NaN,Infinity]) assert.throws(()=>check({...p,outer},1,hasCore,free));
  }
});

test('zero velocity reproduces original uncapped arrival time on the same line',()=>{
  for (const x of [0,.75,.8,2,4,6,10]) {
    const t=P.movementTime(x);
    const possible=u=>margin(0,windows([[u,x,0]],0,{cap:4.5}))>=-1e-10;
    assert.ok(possible(t));
    assert.ok(!possible(t-1e-5));
  }
});

test('braking distance, speed plateau and mandatory reversal',()=>{
  assert.equal(range(0,3,.99,0,0),null);
  assert.deepEqual(range(0,3,1,0,0),[1.5,1.5]);
  close(range(0,3,2,0,0)[0],.75);
  close(range(0,0,5,0,0)[1],15.75);
  close(range(0,0,5,-4.5,4.5)[1],19.125);
  assert.equal(range(0,3,1,-1,-1),null);
});

test('independent midpoint quadrature of speed envelope and reflection',()=>{
  for (const v of [-4.5,-2,0,2,4.5]) for (const end of [-3,0,1.5,4.5])
  for (const t of [.4,1,2,4,7]) {
    const s=range(1,v,t,end,end);
    if (Math.abs(v-end)>3*t) {assert.equal(s,null);continue}
    const n=10000,h=t/n;
    let x=1;
    for(let i=0;i<n;i++){
      const u=(i+.5)*h;
      x+=h*Math.min(4.5,v+3*u,end+3*(t-u));
    }
    close(x,s[1],1e-6);
    close(s[0],-range(-1,-v,t,-end,-end)[1]);
  }
});

test('wrong direction, coasting and overlapping reaction and landing',()=>{
  const sample=[[.5,1.4,0]];
  assert.ok(margin(0,windows(sample,1.5))>0);
  assert.ok(margin(0,windows(sample,-1.5))<0);
  assert.deepEqual(windows(sample,1),windows(sample,1,{landing:.25}));
  assert.deepEqual(windows(sample,1,{landing:.3}),windows(sample,1,{reaction:.3}));
  assert.deepEqual(windows(sample,3),[]);
  assert.deepEqual(windows([[1,0,.8]],0),[]);
  assert.throws(()=>windows(sample,NaN));
  assert.throws(()=>range(0,5,1,0,0));
});

test('one reachable state for both directions, reflected scenario, nested grids',()=>{
  const samples=[[[1.7,-3,0]],[[1.5,3,0]]];
  const best=search(3.4,1,1.6,samples)[0];
  const mirror=search(-3.4,-1,1.6,samples.map(a=>a.map(([t,x,d])=>[t,-x,d])))[0];
  close(best.x,-mirror.x);close(best.v,-mirror.v);
  const [lo,hi]=range(3.4,1,1.6,best.v,best.v);
  assert.ok(best.x>=lo-1e-9 && best.x<=hi+1e-9);
  const fine=search(3.4,1,1.6,samples,{dx:.025,dv:.125})[0];
  assert.ok(fine.covered>best.covered || fine.worst>=best.worst-1e-10);
});

test('exclude unavailable opponent contact, link feasible contact to replies',()=>{
  assert.equal(rally(-3.6,20).status,'no-contact');
  const r=rally(0,20);
  assert.equal(r.status,'ok');
  assert.ok(r.replies.every(s=>s.clearance>0 && s.points.every(([t,x,d,z])=>t>0&&Math.abs(d)<=.75&&z>=.15)));
  assert.ok(r.replies.some(s=>s.aim<0)&&r.replies.some(s=>s.aim>0));
});

test('narrow interval between grid nodes, including exact tolerance boundary',()=>{
  const s=[[[.25,.73,0]],[[.25,-.67,0]]];
  const best=tol=>search(0,0,1,s,{dx:.25,dv:4.5,tolerance:tol})[0];
  assert.equal(best(.05).covered,2);
  close(best(.05).x,.03);
  assert.equal(best(.051).covered,1);
  assert.throws(()=>best(-1));
});
