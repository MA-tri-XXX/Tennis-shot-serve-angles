const test=require('node:test'),assert=require('node:assert/strict'),P=require('./core');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function scenario(sign=1){return {mode:'rally',shots:[-3,3].map(x=>({core:true,yaw:0,origin:{x:0,y:0},base:{points:[{t:2,s:[sign*x,6,1,0,0,0],after:true}]}}))};}
test('Depth extension retains the fixed-depth candidate and can improve its criterion',()=>{
  const r=scenario(),fixed=P.recommend(r),full=P.recommend(r,{searchDepth:true});
  near(full.fixedDepth.value,fixed.value);near(full.fixedDepth.x,fixed.x);near(full.fixedDepth.y,fixed.y);
  assert.ok(full.value>=fixed.value);assert.ok(full.value>fixed.value+.1);near(full.y,6);near(full.x,0);
  assert.ok(full.y>=2&&full.y<=16&&Math.abs(full.x)<=9);assert.equal(full.certified,false);
});
test('Reaction changes margins but does not create or change trajectory data',()=>{
  const r=scenario(),original=JSON.stringify(r),a=P.recommend(r,{searchDepth:true,reaction:.2}),b=P.recommend(r,{searchDepth:true,reaction:.4});
  near(a.x,b.x);near(a.y,b.y);near(a.value-b.value,.2);assert.equal(JSON.stringify(r),original);
});
test('Depth option validates its domain and preserves unresolved/no-shot results',()=>{
  assert.throws(()=>P.recommend(scenario(),{searchDepth:'true'}));assert.throws(()=>P.recommend(scenario(),{searchDepth:true,depth:19}));
  assert.equal(P.recommend({shots:[]},{searchDepth:true}),null);
  const r=scenario();r.shots[0].base.points=[];assert.equal(P.recommend(r,{searchDepth:true}).status,'unresolved');
});
