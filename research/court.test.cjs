const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('./core.js'),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('ITF 2026 Rule 1: dimensions, support axes and top heights',()=>{
  near(2*P.C.halfLength,23.77);near(2*P.C.halfWidth,8.23);near(P.C.doublesWidth,10.97);near(P.C.service,6.4);
  near(P.C.support-P.C.halfWidth,.914);near(P.C.netPost-P.C.doublesWidth/2,.914);
  near(P.netHeight(0),.914);near(P.netHeight(P.C.support),1.07);
  near(P.C.postProtrusion,.025);assert.ok(2*P.C.postRadius<=.15);assert.ok(2*P.C.stickRadius<=.075);
});
test('Line bands stay inside the normative outside edges and have permitted widths',()=>{
  const rows=P.courtMarkings(),by=id=>rows.find(r=>r.id===id);
  near(by('doubles-left').x,-5.485);near(by('doubles-right').x+by('doubles-right').width,5.485);
  near(by('singles-left').x,-4.115);near(by('singles-right').x+by('singles-right').width,4.115);
  near(by('baseline-top').y,-11.885);near(by('baseline-bottom').y+by('baseline-bottom').height,11.885);
  near(by('service-top').y,-6.4);near(by('service-bottom').y+by('service-bottom').height,6.4);
  near(by('centre-mark-top').height,.1);near(by('centre-mark-bottom').height,.1);
  near(by('centre-service').width,.05);near(by('centre-mark-top').width,.05);
  for(const r of rows){const width=r.id.startsWith('baseline')?r.height:Math.min(r.width,r.height);
    assert.ok(width>=.025-1e-8&&width<=(r.id.startsWith('baseline')?.1:.05)+1e-8);}
});
test('Published SVG agrees with the normative geometry at 15 px/m',()=>{
  const h=fs.readFileSync('index.html','utf8');
  for(const r of P.courtMarkings()){
    const text=h.match(new RegExp('<rect data-marking="'+r.id+'"[^>]+>'))[0];
    const a=name=>Number(text.match(new RegExp(' '+name+'="([^"]+)"'))[1]);
    near(a('x'),142.275+15*r.x);near(a('y'),248.275+15*r.y);near(a('width'),15*r.width);near(a('height'),15*r.height);
  }
  const supports=[...h.matchAll(/<rect data-support-x="([^"]+)" x="([^"]+)"[^>]*width="([^"]+)"/g)];
  assert.equal(supports.length,4);for(const s of supports)near(Number(s[2])+Number(s[3])/2,142.275+15*Number(s[1]));
});
test('Model ball is a selected permitted standard ball, not a mandatory unique size',()=>{
  assert.ok(P.C.mass>=.056&&P.C.mass<=.0594);assert.ok(2*P.C.radius>=.0654&&2*P.C.radius<=.0686);
});
