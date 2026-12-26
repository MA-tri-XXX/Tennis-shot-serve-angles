const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./strategy.js'), M=require('../dec26/motion.js');
const sample=S.compare();
const cases=S.replies(sample[1]);
const close=(a,b)=>assert.ok(a===b||Math.abs(a-b)<1e-8,a+' vs '+b);
test('ordered opponent contacts and physically unavailable return',()=>{
  assert.equal(cases.length,3);
  assert.ok(cases[0].t<cases[1].t&&cases[1].t<cases[2].t);
  assert.ok(cases.every(c=>c.z>=.15&&c.z<=2.5&&c.balls.length===9));
  const limited=S.compare({cap:1.5});
  assert.equal(limited[0].status,'no-contact');
  assert.equal(S.solve(S.replies(limited[0])),null);
  assert.equal(limited[1].status,'ok');
  assert.equal(limited[2].status,'no-contact');
});
test('early-only plan loses one reply, robust and stopped counts',()=>{
  const opts={initial:3};
  const plan=S.solve(cases,opts);
  const early=S.solve(cases.slice(0,1),opts);
  assert.equal(early.best.covered,5);
  const applied=S.inspect(cases,early.best,early.time,opts);
  assert.equal(applied.covered,4);
  assert.equal(plan.best.covered,4);
  assert.equal(plan.stop.covered,3);
  assert.equal(plan.count,9);
  assert.equal(plan.stop.v,0);
  const [lo,hi]=M.range(3.4,3,plan.time,plan.best.v,plan.best.v);
  assert.ok(plan.best.x>=lo-1e-10&&plan.best.x<=hi+1e-10);
  const check=S.inspect(cases,plan.best,plan.time,opts);
  check.margins.forEach((m,i)=>close(m,plan.best.margins[i]));
  check.events.forEach((ev,j)=>close(ev.x,plan.best.x+plan.best.v*(cases[j].t-plan.time)));
});
test('one contact matches earlier single-time solver on identical shots',()=>{
  const opts={initial:1.5,tolerance:.05,dv:.125,dx:.05};
  const old=M.search(3.4,1.5,cases[0].t,cases[0].balls,opts)[0];
  const row=S.solve(cases.slice(0,1),opts).best;
  for(const k of ['x','v','worst','covered'])close(old[k],row[k]);
});
test('missing launch, unavailable window, repeated contact, invalid input',()=>{
  const c={t:1.5,balls:[null,[],[[1,1,0]]]};
  const p=S.solve([c,c]);
  assert.equal(p.count,2);
  assert.equal(p.best.margins[0],null);
  assert.equal(p.best.margins[1],-Infinity);
  assert.equal(S.solve([{t:1,balls:[null]}]),null);
  assert.throws(()=>S.solve([c,{...c,t:1}]));
  assert.throws(()=>S.solve([c],{dv:NaN}));
  assert.throws(()=>S.compare({cap:-1}));
  assert.throws(()=>S.inspect([c],p.best,2));
});
test('single plan covers more across contact times than extrapolation from first',()=>{
  const r=S.replies(sample[0]),opts={initial:3};
  const early=S.solve(r.slice(0,1),opts),combined=S.solve(r,opts);
  assert.equal(combined.best.covered,4);
  assert.equal(S.inspect(r,early.best,early.time,opts).covered,3);
  const finer=S.solve(r,{...opts,dv:.0625,dx:.025});
  assert.ok(finer.best.covered>=combined.best.covered);
});
test('slow higher arc reaches centre and is verified at both integration steps',()=>{
  const fly=require('./flight.js');
  for(const dt of [1/360,1/720]){
    const o={x:4,y:-11.885};
    const a=fly(o,1.270724395912209,0,9.5,18,dt);
    assert.ok(a.angle>37.5&&a.angle<37.6);
    assert.ok(Math.hypot(a.landing[0],a.landing[1]-9.5)<.0001);
    assert.equal(fly(o,1.270724395912209,-3.6,9.5,18,dt),null);
    const mirrored=fly({...o,x:-4},1.270724395912209,0,9.5,18,dt);
    close(mirrored.angle,a.angle);
    close(mirrored.points[0][1],-a.points[0][1]);
  }
});
