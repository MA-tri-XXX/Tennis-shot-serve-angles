// Shares the v11 court and receiving controller. Tactical inputs are independent.
const el=id=>document.getElementById(id);
const num=id=>Number(el(id).value);
const fmt=n=>n.toFixed(2).replace('.',',');
const signed=n=>Number.isFinite(n)?(n>=-1e-10?'+':'-')+fmt(Math.abs(n)):'нет';
const place=x=>Math.abs(x)<.005?'по центру':fmt(Math.abs(x))+' м '+(x<0?'левее':'правее')+' центра';
const press=(id,active)=>el(id).setAttribute('aria-pressed',String(active));
const tabs=['angles','position','shot','recover'], names=['Кросс','Центр','Линия'];
const choices=['cross','middle','line'];
let page='angles', selected=1, plan='free', cell=0, generation=0;
let solution,backend=null,busy=false,pending=null,backendDisabled=false;
const localCache={};
function receive(data){
  if(data.version!==generation)return;
  if(data.error){el('message').textContent='Ошибка расчёта. '+data.error;return}
  refresh(data.result);
}
function run(){
  if(busy||!pending)return;
  const task=pending;
  pending=null;
  if(!backend&&!backendDisabled&&window.Worker){
    let url;
    try{
      const source=el('physics-core').textContent+'\n'+el('tactics-core').textContent+
        '\nconst cache={};self.onmessage=({data})=>{const {version,input}=data;try{self.postMessage({version,result:computePlan(input,cache)})}catch(e){self.postMessage({version,error:e.message})}};';
      url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      backend=new Worker(url);
      backend.onmessage=e=>{busy=false;receive(e.data);run()};
      backend.onerror=()=>{
        backend.terminate();backend=null;backendDisabled=true;busy=false;pending=null;
        if(attacking())schedule();
      };
    }catch{backendDisabled=true}
    finally{if(url)URL.revokeObjectURL(url)}
  }
  if(backend){busy=true;backend.postMessage(task);return}
  try{receive({version:task.version,result:computePlan(task.input,localCache)})}
  catch(e){receive({version:task.version,error:e.message})}
}
const attacking=()=>page==='shot'||page==='recover';
const xAt=x=>centerX+15*x, yAt=y=>netY-15*y;
const dot=(x,y,color,r=4)=>'<circle cx="'+xAt(x)+'" cy="'+yAt(y)+'" r="'+r+'" fill="'+color+'" stroke="#0b2031" stroke-width="1.1"/>';
const line=(x,y,u,w,color,dash=false)=>'<path d="M'+xAt(x)+' '+yAt(y)+' L'+xAt(u)+' '+yAt(w)+'" stroke="'+color+'" stroke-width="1.8" '+(dash?'stroke-dasharray="5 3"':'')+'/>';
function showCoords(x,y){
  el('coords').innerHTML='Удар · '+place((px-centerX)/15)+'<br>'+fmt((netY-py)/15)+' м от сетки'+
    (x===undefined?'':'<p><strong>Твоя позиция · '+place(x)+'</strong>'+(y===undefined?'':'<br>'+fmt(y)+' м от сетки')+'</p>');
}
svg.addEventListener('keydown',e=>{
  if(attacking())return;
  const step=e.shiftKey?15:1.5;
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
  if(delta){e.preventDefault();setPos(px+delta[0],py+delta[1]);}
});
function switchPage(next){
  page=next;dragging=false;generation++;pending=null;
  tabs.forEach(id=>press(id,id===page));
  const attack=attacking(),recover=page==='recover';
  el('receive').hidden=el('oldKey').hidden=attack;
  el('attack').hidden=el('newKey').hidden=!attack;
  el('receivingLayer').style.display=attack?'none':'';
  el('tactical').innerHTML='';
  svg.style.touchAction=attack?'pan-y':'none';
  svg.setAttribute('aria-label',attack?'Схема твоего удара снизу вверх':'Перемещай соперника стрелками по корту');
  el('profiles').hidden=page!=='position';
  el('comparison').hidden=recover;
  el('plans').hidden=el('movement').hidden=!recover;
  physical.checked=page==='position';
  if(attack){
    requestId++;queued=null;
    el('attackTitle').textContent=recover?'Успеешь к ответу?':'Куда направить мяч?';
    schedule();
  }else{
    el('heading').textContent=physical.checked?'Перехват по времени':'Биссектриса угла';
    player.style.display=bisector.style.display='';
    update();
  }
}
function schedule(){
  if(!attacking())return;
  pending=null;const version=++generation;
  choices.forEach((id,i)=>press(id,i===selected));
  for(const id of ['targets','summary','report','tactical'])el(id).innerHTML='';
  el('newKey').textContent='';
  el('buttons').hidden=true;
  el('message').textContent='Рассчитываю…';
  el('next').disabled=true;
  setTimeout(()=>{
    if(version!==generation)return;
    const opts={initial:num('initial'),reaction:num('reaction'),landing:num('landing'),tolerance:num('tolerance')};
    pending={version,input:{pace:num('pace'),start:num('start'),cap:num('cap'),selected,timing:el('timing').value,opts,recover:page==='recover'}};
    run();
  },0);
}
function draw(shot,contact,row,index){
  const d=Strategy.depth;
  let s=dot(3.4,-d,'white',5)+dot(num('start'),d,'#ff817b',5);
  if(shot.status!=='miss'){
    s+=line(4,-d,shot.aim,9.5,'#fff')+dot(shot.aim,9.5,'white',3);
  }
  if(contact){
    s+=line(shot.aim,9.5,contact.x,d+contact.dy,'#fff')+dot(contact.x,d+contact.dy,'#ffc16e');
  }
  if(row){
    const x=row.x+row.v*(contact.t-solution.time);
    const aim=Strategy.aims[index%3];
    const end=contact.x+(aim-contact.x)*(2*d+contact.dy)/(d+contact.dy+9.5);
    s+=line(contact.x,d+contact.dy,end,-d,'#ccf56b',true)+dot(aim,-9.5,'#ccf56b',3);
    s+=dot(x,-d,'#ccf56b',5);
    if(row.v){
      const tip=x+.65*row.v, back=tip-.25*Math.sign(row.v);
      s+=line(x,-d+1,tip,-d+1,'#ccf56b')+line(tip,-d+1,back,-d+.8,'#ccf56b')+
         line(tip,-d+1,back,-d+1.2,'#ccf56b');
    }
  }
  el('tactical').innerHTML=s;
  el('newKey').textContent='Белый круг - ты, красный - соперник на старте.'+
    (contact?' Оранжевый - контакт.':'')+(row?' Зелёный - твоя позиция к этому контакту. Пунктир - ответ.':'');
}
function refresh({shots,solution:result,early,cases}){
  solution=result;
  const tolerance=num('tolerance');
  const shot=shots[selected], ok=shot.status==='ok';
  draw(shot,shot.contacts?.[0]);
  el('message').textContent=shot.status==='miss'?'Не найден удар с такой скоростью на заданную глубину. Измени скорость или цель.':
    !ok?'Соперник не успевает в этой модели. На корте он может выйти вперёд или сыграть с лёта.':
    'Соперник достаёт мяч. Первый доступный контакт через '+fmt(shot.contacts[0].t)+' с.';
  if(page==='shot'){
    el('next').disabled=!ok;
    el('targets').innerHTML='<table><thead><tr><th>Цель</th><th>Угол</th><th>Зазор</th><th>Запас</th></tr></thead><tbody>'+
      shots.map((a,i)=>'<tr><th>'+(i===selected?'<strong>'+names[i]+'</strong>':names[i])+'</th>'+
        (a.status==='miss'?'<td colspan="3">Нет удара</td>':'<td>'+a.angle.toFixed(1).replace('.',',')+'°</td><td>'+Math.round(a.clearance*100)+' см</td><td>'+signed(a.margin)+'</td>')+'</tr>').join('')+
        '</tbody></table><p class="note">Запас соперника в метрах по стартовой позиции. Минус показывает, сколько не хватило. Угол вылета измерен от горизонтали. Зазор - наименьшее расстояние от поверхности мяча до троса или опор около сетки.</p>';
    return;
  }
  if(!ok)return;
  if(!solution){el('summary').textContent='Не нашлось ответов с указанными параметрами.';return}
  el('buttons').hidden=false;
  el('stop').disabled=!solution.stop;
  el('early').hidden=!early;
  if(early){
    el('early').textContent='На ранний · '+solution.early.covered+' из '+solution.count;
  }
  if((!solution.stop&&plan==='stop')||(!early&&plan==='early'))plan='free';
  el('free').textContent='Свободно · '+solution.best.covered+' из '+solution.count;
  el('stop').textContent=solution.stop?'Стоп · '+solution.stop.covered+' из '+solution.count:'Стоп недоступен';
  const show=()=>{
    press('free',plan==='free');press('stop',plan==='stop');
    press('early',plan==='early');
    const row=plan==='free'?solution.best:solution[plan];
    const speed=Math.abs(row.v)<1e-9?'остановка':fmt(Math.abs(row.v))+' м/с '+(row.v<0?'влево':'вправо');
    el('summary').innerHTML='<p>Через '+fmt(solution.time)+' с · <strong>'+place(row.x)+'</strong>, '+speed+'.</p>';
    if(plan==='early')el('summary').innerHTML+='<p class="note">При одном раннем контакте этот план покрывал '+early.best.covered+' из '+early.count+'. Вверху показан результат того же плана на всех выбранных моментах.</p>';
    let html='<table><thead><tr><th>км/ч</th><th>Влево</th><th>Центр</th><th>Вправо</th></tr></thead><tbody>';
    for(let j=0;j<3;j++){
      html+='<tr><th>'+(Strategy.paces[j]*3.6).toFixed(1).replace('.',',')+'</th>';
      for(let k=0;k<3;k++){
        const i=j*3+k,m=row.margins[i];
        html+=m===null?'<td>-</td>':'<td><button id="ball'+i+'" class="'+(m>=tolerance-1e-10?'ok':'low')+'">'+signed(m)+'</button></td>';
      }
      html+='</tr>';
    }
    el('report').innerHTML=html+'</tbody></table><p id="example"></p><div id="events" class="row"></div><p class="note" id="detail"></p><p class="note">Выбери ячейку. Число - худший запас в метрах. Зелёный - порог выдержан. Прочерк - траектория не найдена. Сравнивай планы для одного и того же удара.</p>';
    function pick(i){
      cell=i;
      let worst=Infinity,witness=-1,available=0;
      let eventButtons='';
      for(let j=0;j<cases.length;j++){
        const m=row.events[j].margins[i];
        if(m!==null){
          available++;
          if(m<worst){worst=m;witness=j}
        }
        eventButtons+='<button id="time'+j+'"'+(m===null?' disabled':'')+'>'+fmt(cases[j].t)+' с<br>'+(m===null?'-':signed(m)+' м')+'</button>';
      }
      row.margins.forEach((m,k)=>{if(m!==null)press('ball'+k,k===i)});
      el('events').innerHTML=eventButtons;
      el('example').textContent='Ответ найден в '+available+' из '+cases.length+' проверенных моментов. Выбери момент контакта.';
      function display(j){
        cases.forEach((_,k)=>press('time'+k,k===j));
        draw(shot,cases[j],row,i);
        el('detail').textContent=(j===witness?'Минимальный запас. ':'')+'К этому моменту ты '+place(row.events[j].x)+'. Высота мяча у соперника '+fmt(cases[j].z)+' м.';
      }
      cases.forEach((c,j)=>{if(row.events[j].margins[i]!==null)el('time'+j).onclick=()=>display(j)});
      display(witness);
    }
    row.margins.forEach((m,i)=>{if(m!==null)el('ball'+i).onclick=()=>pick(i)});
    pick(row.margins[cell]===null?row.margins.findIndex(m=>m!==null):cell);
  };
  for(const id of ['free','early','stop'])el(id).onclick=()=>{plan=id;show()};
  show();
}
tabs.forEach(id=>el(id).onclick=()=>switchPage(id));
choices.forEach((id,i)=>el(id).onclick=()=>{selected=i;schedule()});
el('next').onclick=()=>switchPage('recover');
function preset(run){
  for(const [id,value] of Object.entries({pace:20,start:0,cap:4.5,initial:run?3:0,
    reaction:'.25',landing:'.133',tolerance:'.05',timing:'all'}))el(id).value=String(value);
  plan='free';selected=run?0:1;cell=run?4:0;
  schedule();
}
el('exampleRun').onclick=()=>preset(true);
el('resetRun').onclick=()=>preset(false);
el('attack').onchange=schedule;
styles();
switchPage('angles');
