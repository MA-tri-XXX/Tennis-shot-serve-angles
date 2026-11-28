// Integration smoke in a deliberately minimal DOM emulator. This is NOT a browser/iPhone test.
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
function harness(){
  const elements=new Map(),tasks=[];
  function make(id){return {id,attrs:{},style:{},listeners:{},value:'',checked:false,textContent:'',children:[],lastChild:{textContent:''},
    setAttribute(n,v){this.attrs[n]=String(v);},getAttribute(n){return this.attrs[n];},
    addEventListener(n,f){this.listeners[n]=f;},appendChild(x){this.children.push(x);},replaceChildren(){this.children=[];},
    getBoundingClientRect(){return {left:0,top:0,width:284.55,height:496.55};},
    viewBox:{baseVal:{width:284.55,height:496.55}},setPointerCapture(){}};}
  function get(id){if(!elements.has(id))elements.set(id,make(id));return elements.get(id);}
  for(const id of ['ballsBL','ballsBR'])get(id).children=Array.from({length:7},()=>make('ball'));
  get('physical').checked=true;get('riskWeight').value='25';get('reactionTime').value='.25';get('playerSpeed').value='4.5';
  get('physics-core').textContent=html.match(/<script id="physics-core">([\s\S]*?)<\/script>/)[1];
  const context={console,document:{getElementById:get,createDocumentFragment:()=>make('fragment'),createElementNS:()=>make('circle')},
    window:{addEventListener(){}},navigator:{},location:{protocol:'http:'},setTimeout:f=>tasks.push(f),Map,Blob,URL};
  vm.createContext(context);
  for(const s of html.matchAll(/<script(?:\s+id="physics-core")?>([\s\S]*?)<\/script>/g))vm.runInContext(s[1],context);
  const flush=()=>{let n=0;while(tasks.length){if(n++>100)throw Error('Callback loop');tasks.shift()();}};
  const click=id=>get(id).listeners.click();
  const pointer=(x,y)=>get('court').listeners.pointerdown({pointerId:1,clientX:x,clientY:y,preventDefault(){}});
  return {get,flush,click,pointer,tasks,context};
}
test('Physical UI initialises, shows finite paths and computes fixed-depth position',()=>{
  const h=harness();h.flush();
  assert.match(h.get('lineBL').attrs.d,/^M/);assert.doesNotMatch(h.get('lineBL').attrs.d,/NaN|Infinity/);
  assert.match(h.get('player').attrs.transform,/translate/);assert.match(h.get('modelStatus').textContent,/Ближайшее найденное/);
  assert.equal(h.get('zone').attrs.points,'');
});
test('Queued drags coalesce and never render a stale opponent calculation',()=>{
  const h=harness();h.pointer(60,100);h.pointer(220,120);h.flush();
  assert.equal(h.get('opponent').attrs.transform,'translate(220,120)');
  assert.ok(h.get('lineBR').attrs.d.startsWith('M220.00,120.00'));
});
test('Serve, return to rally and legacy toggle update without JS errors',()=>{
  const h=harness();h.flush();h.click('btnServe');h.flush();
  assert.match(h.get('opponent').attrs.transform,/,60\)/);
  h.click('btnRally');h.flush();
  h.get('physical').checked=false;h.get('physical').listeners.change();
  assert.match(h.get('modelStatus').textContent,/Исходная схема/);assert.equal(h.get('landingDots').children.length,0);
  h.get('physical').checked=true;h.get('physical').listeners.change();h.flush();assert.match(h.get('modelStatus').textContent,/Ближайшее найденное/);
});
test('Changing reaction/risk parameters updates physical calculation',()=>{
  const h=harness();h.flush();h.get('reactionTime').value='.6';h.get('reactionTime').listeners.input();h.flush();
  assert.equal(h.get('reactionValue').textContent,'.6');assert.doesNotMatch(h.get('modelStatus').textContent,/недоступен/);
});
test('Worker source is syntactically valid and computes the same pipeline',()=>{
  const core=html.match(/<script id="physics-core">([\s\S]*?)<\/script>/)[1];
  const ui=fs.readFileSync('research/ui.js','utf8');const calculate=ui.slice(ui.indexOf('function calculate('),ui.indexOf('function pump('));
  const ctx={self:{postMessage:message=>ctx.message=message}};vm.createContext(ctx);
  vm.runInContext(core+'\n'+calculate+'\nconst catalogues={};self.onmessage=function(e){self.postMessage(calculate(e.data,catalogues));};',ctx);
  ctx.self.onmessage({data:{id:8,mode:'serve',origin:{x:-1,y:-12.55},options:{}}});
  assert.equal(ctx.message.id,8);assert.ok(ctx.message.result.shots.length>0);assert.equal(ctx.message.position.status,'conditional');
});

test('Compact worker response preserves paths, dots and recommendation without copying catalogues',()=>{
  const core=html.match(/<script id="physics-core">([\s\S]*?)<\/script>/)[1];
  const ui=fs.readFileSync('research/ui.js','utf8'),calculate=ui.slice(ui.indexOf('function calculate('),ui.indexOf('function pump('));
  const ctx={};vm.createContext(ctx);vm.runInContext(core+'\n'+calculate+'\nvar catalogues={};',ctx);
  const compact=vm.runInContext("calculate({id:1,mode:'rally',origin:{x:-3,y:-6},options:{}},catalogues)",ctx);
  const full=ctx.catalogues.last.result,physics=vm.runInContext('TennisPhysics',ctx);
  assert.deepEqual(compact.position,physics.recommend(full,{}));
  assert.equal(compact.result.coreCount,full.core.length);
  for(const group of ['outer','inner'])for(const side of ['left','right']){
    const shot=full[group][side],view=compact.result[group][side];
    assert.equal(view.path.length,shot.base.first.index+1);
    view.path.forEach((p,i)=>assert.deepEqual(p,physics.rotate(shot.base.points[i].s,shot.yaw,shot.origin).slice(0,2)));
    assert.deepEqual(view.landing,shot.landing.slice(0,2));
    assert.equal(view.base,undefined);
  }
  const bucket=new Map();full.shots.forEach(s=>{const key=Math.round(s.landing[0]*5)+','+Math.round(s.landing[1]*5);if(!bucket.has(key)||s.core)bucket.set(key,s);});
  assert.equal(compact.result.shots.length,bucket.size);
  [...bucket.values()].forEach((s,i)=>{assert.deepEqual(compact.result.shots[i].landing,s.landing.slice(0,2));assert.equal(compact.result.shots[i].core,s.core);});
  const serialize=require('node:v8').serialize,fullBytes=serialize(full).length,viewBytes=serialize(compact.result).length;
  assert.ok(viewBytes<fullBytes/10,`Compact ${viewBytes} bytes versus full ${fullBytes}`);
  const cloned=structuredClone(compact);assert.equal(cloned.result.shots.length,bucket.size);
  const again=vm.runInContext("calculate({id:2,mode:'rally',origin:{x:-3,y:-6},options:{reaction:0.4}},catalogues)",ctx);
  assert.equal(ctx.catalogues.last.result,full);assert.equal(again.id,2);
  assert.deepEqual(again.position,physics.recommend(full,{reaction:0.4}));
});
test('Opponent preset applies constraints in km/h and receiver preset does not change them',()=>{
  const h=harness();h.flush();h.get('opponentPreset').value='limited';h.get('opponentPreset').listeners.change();h.flush();
  assert.equal(h.get('opponentRallySpeed').value,'115.2');assert.equal(h.get('opponentMaxHeight').value,'2.6');
  const path=h.get('lineBL').attrs.d;
  h.get('receiverPreset').value='faster';h.get('receiverPreset').listeners.change();h.flush();
  assert.equal(h.get('playerSpeed').value,'6');assert.equal(h.get('playerAcceleration').value,'4');
  assert.equal(h.get('lineBL').attrs.d,path);assert.equal(h.get('opponentPreset').value,'limited');
});
test('Invalid custom profile removes stale position and recovers after correction',()=>{
  const h=harness();h.flush();h.get('opponentMinHeight').value='2.5';h.get('opponentMinHeight').listeners.change();
  h.get('opponentMaxHeight').value='1';h.get('opponentMaxHeight').listeners.change();h.flush();
  assert.match(h.get('modelStatus').textContent,/Проверь профили/);assert.equal(h.get('player').style.display,'none');assert.equal(h.get('lineBL').attrs.d,'');
  h.get('opponentMaxHeight').value='3';h.get('opponentMaxHeight').listeners.change();h.flush();
  assert.doesNotMatch(h.get('modelStatus').textContent,/Проверь профили/);assert.equal(h.get('opponentPreset').value,'custom');
});
test('Depth checkbox reaches the positioning kernel and renders a position in the declared region',()=>{
  const h=harness();h.flush();
  for(const [id,value]of Object.entries({opponentMinHeight:'1.2',opponentMaxHeight:'1.2',opponentRallySpeed:'50.4',opponentTopspin:'0',opponentBackspin:'0',opponentSidespin:'0'}))h.get(id).value=value;
  h.get('searchDepth').checked=true;h.get('searchDepth').listeners.change();h.flush();
  assert.match(h.get('modelStatus').textContent,/Найденная глубина/);
  const [x,y]=h.get('player').attrs.transform.match(/translate\(([^,]+),([^\)]+)/).slice(1).map(Number);
  assert.ok(x>=142.275-135-1e-7&&x<=142.275+135+1e-7);assert.ok(y>=248.275+30-1e-7&&y<=248.275+240+1e-7);
});
