const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('./build.cjs')();
function app(workers=true){
  const ui={},tasks=[],messages=[];
  function node(id){
    return {id,style:{},attrs:{},events:{},value:'',children:[],lastChild:{},textContent:'',
      setAttribute(k,v){this.attrs[k]=String(v)},addEventListener(k,f){this.events[k]=f},
      getBoundingClientRect(){return {left:0,top:0,width:284.55,height:496.55}},
      viewBox:{baseVal:{width:284.55,height:496.55}},appendChild(){},replaceChildren(){},
      get innerHTML(){return this.content||''},set innerHTML(s){this.content=s;for(const [,name] of s.matchAll(/id="(\w+)"/g))ui[name]=node(name)}};
  }
  for(const [,tag,id,tail] of html.split('<script id="physics-core">')[0].matchAll(/<(\w+)[^>]*?\sid="([^"]+)"([^>]*)>/g)){
    assert.ok(!ui[id],id);
    ui[id]=node(id);
    if(tag==='input')ui[id].value=tail.match(/value="([^"]+)"/)?.[1]||'';
    if(tag==='select')ui[id].value=html.split('id="'+id+'"')[1].match(/<option value="([^"]+)"/)?.[1]||'';
  }
  for(const id of ['ballsBL','ballsBR'])ui[id].children=Array.from({length:7},()=>node('circle'));
  ui['physics-core']={textContent:html.match(/id="physics-core">([\s\S]*?)<\/script>/)[1]};
  ui['tactics-core']={textContent:html.split('<script id="tactics-core">')[1].split('</script>')[0]};
  const document={getElementById:id=>{assert.ok(ui[id],'Missing '+id);return ui[id]},
    createDocumentFragment:()=>node('frag'),createElementNS:()=>node('circle')};
  let worker;const pool=[],scripts=[];
  class Worker {constructor(){worker=this;pool.push(this)}terminate(){this.stopped=true}postMessage(m){messages.push(m)}}
  const ctx=vm.createContext({document,window:{addEventListener(){},Worker:workers?Worker:null},Worker,URL:{createObjectURL(b){scripts.push(b);return "blob:test"},revokeObjectURL(){}},Blob,setTimeout:f=>tasks.push(f)});
  for(const [,code] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))vm.runInContext(code,ctx);
  return {ui,messages,worker,pool,scripts,flush(){while(tasks.length)tasks.shift()()}};
}
test('self-contained offline bundle and geometry controls',()=>{
  assert.doesNotMatch(html,/<script[^>]+src=|serviceWorker|<link /);
  const {ui}=app();
  assert.match(ui.coords.innerHTML,/Твоя позиция/);
  ui.btnServe.events.click();
  assert.match(ui.opponent.attrs.transform,/,60\)/);
  ui.btnRally.events.click();
  ui.court.events.keydown({key:'ArrowLeft',preventDefault(){}});
  assert.match(ui.opponent.attrs.transform,/128.5/);
});
test('previous worker cannot repaint after switching modes',()=>{
  const {ui,worker,messages,flush}=app();
  ui.position.onclick();
  assert.equal(messages.length,1);
  ui.shot.onclick();
  worker.onmessage({data:{id:messages[0].id,error:'stale'}});
  assert.doesNotMatch(ui.modelStatus.textContent,/stale/);
  ui.recover.onclick();ui.angles.onclick();flush();
  assert.equal(ui.tactical.innerHTML,'');
  assert.equal(ui.receivingLayer.style.display,'');
  ui.position.onclick();
  worker.onmessage({data:{id:messages.at(-1).id,result:{shots:[],launches:0}}});
  assert.match(ui.modelStatus.textContent,/профиле/);
});
test('compare, carry selection, inspect a reply without changing plan, toggle stop, restore',()=>{
  const {ui,flush}=app(false);
  ui.shot.onclick();ui.cross.onclick();flush();
  assert.match(ui.targets.innerHTML,/Кросс/);
  ui.next.onclick();flush();
  assert.equal(ui.cross.attrs['aria-pressed'],'true');
  assert.match(ui.tactical.innerHTML,/dasharray/);
  const before=ui.summary.innerHTML, drawing=ui.tactical.innerHTML;
  ui.ball1.onclick();
  assert.equal(ui.summary.innerHTML,before);
  assert.notEqual(ui.tactical.innerHTML,drawing);
  ui.early.onclick();assert.match(ui.summary.innerHTML,/раннем/);
  assert.match(ui.events.innerHTML,/id="time2" disabled/);ui.ball4.onclick();
  ui.time0.onclick();const early=ui.tactical.innerHTML;ui.time2.onclick();assert.notEqual(ui.tactical.innerHTML,early);
  ui.stop.onclick();assert.match(ui.summary.innerHTML,/остановка/);
  ui.cap.value='1.5';ui.attack.onchange();flush();
  assert.equal(ui.report.innerHTML,'');
  assert.doesNotMatch(ui.tactical.innerHTML,/dasharray/);
  ui.middle.onclick();flush();
  assert.equal(ui.buttons.hidden,false);
  ui.timing.value='last';ui.attack.onchange();flush();
  assert.match(ui.example.textContent,/из 1/);
  assert.doesNotMatch(ui.tactical.innerHTML,/NaN|Infinity/);
});
test('tactical worker runs actual bundle, skips stale results, coalesces inputs',async()=>{
  const {ui,flush,pool,messages,scripts}=app();
  ui.recover.onclick();flush();
  assert.equal(pool.length,2);
  const source=await scripts[1].text();
  const self={postMessage:data=>pool[1].onmessage({data:structuredClone(data)})};
  vm.runInNewContext(source,{self});
  ui.cross.onclick();flush();ui.middle.onclick();flush();
  assert.equal(messages.length,1);
  pool[1].onmessage({data:{version:messages[0].version,error:'stale'}});
  assert.equal(messages.length,2);
  assert.doesNotMatch(ui.message.textContent,/stale/);
  self.onmessage({data:messages.at(-1)});
  assert.match(ui.free.textContent,/5 из 9/);
  ui.time1.onclick();
  assert.match(ui.tactical.innerHTML,/dasharray/);
  ui.exampleRun.onclick();flush();
  assert.equal(messages.at(-1).input.selected,0);
  assert.equal(messages.at(-1).input.opts.initial,3);
  ui.resetRun.onclick();flush();
  assert.equal(ui.initial.value,'0');
  ui.angles.onclick();pool[1].onerror();flush();
  assert.equal(ui.tactical.innerHTML,'');
});

test('position worker from the bundled app returns an actual serve solution',async()=>{
  const {ui,messages,pool,scripts}=app();
  ui.btnServe.events.click();
  ui.position.onclick();
  assert.equal(messages[0].mode,'serve');
  const source=await scripts[0].text();
  const self={postMessage:data=>pool[0].onmessage({data})};
  vm.runInNewContext(source,{self});
  self.onmessage({data:messages[0]});
  assert.match(ui.modelStatus.textContent,/Ближайшее найденное/);
  assert.match(ui.coords.innerHTML,/Твоя позиция/);
  assert.doesNotMatch(ui.coords.innerHTML,/Infinity|NaN/);
  ui.playerSpeed.value='0';
  ui.playerSpeed.events.change();
  assert.doesNotMatch(ui.coords.innerHTML,/Твоя позиция/);
  ui.angles.onclick();
  assert.equal(ui.profiles.hidden,true);
});
