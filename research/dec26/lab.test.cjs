const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');

test('offline bundle: controls, stop, selection, missing contact, recovery',()=>{
  const html=execFileSync(process.execPath,[__dirname+'/pack.cjs'],{encoding:'utf8'});
  assert.ok(!html.includes('<script src='));
  const elements={};
  const buttons=[];
  function add(id,value='') {
    elements[id]={
      value, get innerHTML(){return this.markup},
      set innerHTML(s){
        this.markup=s;
        if(id==='result') add('plan','best');
        if(id==='info'){
          buttons.length=0;
          for(const [,i] of s.matchAll(/data-i="(\d+)"/g)) buttons.push({
            dataset:{i},setAttribute(k,v){this[k]=v},click(){this.onclick()}
          });
        }
      },
      set textContent(v){this.markup=v;buttons.length=0},
      querySelectorAll(){return buttons}
    };
  }
  for(const id of ['controls','info','result','drawing']) add(id);
  for(const [,id,val] of html.matchAll(/<select id="(\w+)"><option value="([^"]+)"/g)) add(id,val);
  const ctx=vm.createContext({document:{getElementById:id=>elements[id]}});
  for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(code,ctx);
  const change=(id,v)=>{elements[id].value=v;elements.controls.onchange()};
  assert.equal(buttons.length,9);
  const before=elements.drawing.innerHTML;
  buttons.at(-1).click();
  assert.notEqual(elements.drawing.innerHTML,before);
  change('initial','3');
  assert.match(elements.result.innerHTML,/5 из 9/);
  assert.match(elements.result.innerHTML,/3 из 9/);
  elements.plan.value='stop';
  elements.plan.onchange();
  assert.match(elements.info.innerHTML,/остановка/);
  change('tolerance','.15');
  change('cap','1.5');
  change('aim','-3.6');
  assert.equal(buttons.length,0);
  assert.doesNotMatch(elements.drawing.innerHTML,/dasharray/);
  change('cap','4.5');
  assert.equal(buttons.length,8);
  change('pace','18');
  assert.equal(buttons.length,0);
});
