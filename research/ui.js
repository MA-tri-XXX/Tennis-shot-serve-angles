// Inline controller; maintenance source: research/ui.js.
var physical=document.getElementById('physical');
var status=document.getElementById('modelStatus');
var innerLeft=document.getElementById('innerLeft'),innerRight=document.getElementById('innerRight');
var dots=document.getElementById('landingDots'),geometryPosition=document.getElementById('geometryPosition');
var risk=document.getElementById('riskWeight'),reaction=document.getElementById('reactionTime'),speed=document.getElementById('playerSpeed');
var opponentPreset=document.getElementById('opponentPreset'),receiverPreset=document.getElementById('receiverPreset');
var opponentFields={minHeight:'opponentMinHeight',maxHeight:'opponentMaxHeight',rallyMaxSpeed:'opponentRallySpeed',serveMaxSpeed:'opponentServeSpeed',
  maxTopspin:'opponentTopspin',maxBackspin:'opponentBackspin',maxSidespin:'opponentSidespin'};
var receiverFields={reaction:'reactionTime',maxSpeed:'playerSpeed',acceleration:'playerAcceleration',reach:'playerReach',
  minContactHeight:'contactMinHeight',maxContactHeight:'contactMaxHeight'};
var opponentPresets={wide:TennisPhysics.DEFAULT_OPPONENT,limited:{minHeight:0.5,maxHeight:2.6,rallyMaxSpeed:32,serveMaxSpeed:40,maxTopspin:1800,maxBackspin:1200,maxSidespin:1500}};
var receiverPresets={base:TennisPhysics.DEFAULT_RECEIVER,
  slower:{reaction:0.35,acceleration:2,maxSpeed:3.5,reach:0.6,minContactHeight:0.15,maxContactHeight:2},
  faster:{reaction:0.2,acceleration:4,maxSpeed:6,reach:0.85,minContactHeight:0.15,maxContactHeight:2.8}};
function profileInputs(fields,profile,isOpponent){
  Object.keys(fields).forEach(function(k){document.getElementById(fields[k]).value=String(isOpponent&&k.indexOf('MaxSpeed')>=0?Number((profile[k]*3.6).toFixed(1)):profile[k]);});
  document.getElementById('reactionValue').textContent=reaction.value;document.getElementById('speedValue').textContent=speed.value;
}
function readProfile(fields,isOpponent){var p={};Object.keys(fields).forEach(function(k){
  var input=document.getElementById(fields[k]);if(typeof input.checkValidity==='function'&&!input.checkValidity())throw Error('Field outside limits');
  var raw=input.value.trim(),v=raw===''?NaN:Number(raw);
  p[k]=isOpponent&&k.indexOf('MaxSpeed')>=0?Math.round(v/3.6*1e9)/1e9:v;
});return isOpponent?TennisPhysics.opponentProfile(p):TennisPhysics.receiverProfile(p);}
profileInputs(opponentFields,opponentPresets.wide,true);profileInputs(receiverFields,receiverPresets.base,false);
opponentPreset.value='wide';receiverPreset.value='base';
var worker=null,workerURL=null,queued=null,inFlight=false,requestId=0,lastResult=null,fallbackCatalogues={};
function physicalEnabled(){return physical.checked;}
function legacyPrepare(){
  requestId++;innerLeft.setAttribute('d','');innerRight.setAttribute('d','');dots.replaceChildren();
  geometryPosition.style.display='none';document.getElementById('coreLegend').style.display='none';
  document.getElementById('zoneLegend').lastChild.textContent='учебная зона';
  status.textContent='Исходная схема: условные отступы от сетки, без расчёта полёта.';
}
function screenPoint(s){return [centerX+s[0]*15,netY+s[1]*15];}
function trackPath(shot){
  if(!shot)return '';
  return shot.path.filter(function(n,i){return i%3===0||i===shot.path.length-1;}).map(function(n,i){
    var p=screenPoint(n);return (i?'L':'M')+p[0].toFixed(2)+','+p[1].toFixed(2);
  }).join(' ');
}
function shotBalls(shot,arr){
  if(!shot){arr.forEach(function(b){b.style.display='none';});return;}
  var nodes=shot.path,end=nodes.length-1;
  arr.forEach(function(b,i){var n=nodes[Math.round((i+1)*end/(arr.length+1))];var p=screenPoint(n);
    b.setAttribute('cx',p[0]);b.setAttribute('cy',p[1]);b.style.display='';});
}
function renderPhysical(data){
  if(data.id!==requestId||!physical.checked)return;
  if(data.error){status.textContent='Расчёт недоступен: '+data.error;return;}
  var r=data.result,pos=data.position;lastResult=data;
  zone.setAttribute('points','');geometryPosition.style.display='';document.getElementById('coreLegend').style.display='';
  document.getElementById('zoneLegend').lastChild.textContent='найденные крайние';
  opponent.setAttribute('transform','translate('+px+','+py+')');
  lineBL.setAttribute('d',trackPath(r.outer&&r.outer.left));lineBR.setAttribute('d',trackPath(r.outer&&r.outer.right));
  innerLeft.setAttribute('d',trackPath(r.inner&&r.inner.left));innerRight.setAttribute('d',trackPath(r.inner&&r.inner.right));
  shotBalls(r.outer&&r.outer.left,ballsBL);shotBalls(r.outer&&r.outer.right,ballsBR);
  dots.replaceChildren();var bucket=new Map();
  r.shots.forEach(function(s){var key=Math.round(s.landing[0]*5)+','+Math.round(s.landing[1]*5);
    if(!bucket.has(key)||s.core)bucket.set(key,s);});
  var fragment=document.createDocumentFragment();bucket.forEach(function(s){var p=screenPoint(s.landing),d=document.createElementNS('http://www.w3.org/2000/svg','circle');
    d.setAttribute('cx',p[0]);d.setAttribute('cy',p[1]);d.setAttribute('r','1.1');d.setAttribute('fill',s.core?'#71c9f5':'#fac775');d.setAttribute('opacity','0.25');fragment.appendChild(d);});dots.appendChild(fragment);
  if(!r.outer){player.style.display='none';bisector.style.display='none';geometryPosition.style.display='none';
    status.textContent=r.launches===0?'В профиле соперника не осталось исследованных начальных условий для этого режима. Расширь диапазон или выбери другой профиль.':'Допустимые траектории не найдены в заданном наборе. Это не доказывает невозможность удара.';return;}
  var a=r.outer.left.landing,b=r.outer.right.landing;
  var u=norm(a[0]-r.origin.x,a[1]-r.origin.y),v=norm(b[0]-r.origin.x,b[1]-r.origin.y);
  var by=u[1]+v[1],gx=by>1e-9?r.origin.x+(u[0]+v[0])*(TennisPhysics.C.halfLength-r.origin.y)/by:r.origin.x;
  var geo=screenPoint([gx,TennisPhysics.C.halfLength]);
  geometryPosition.setAttribute('cx',geo[0]);geometryPosition.setAttribute('cy',geo[1]);
  bisector.style.display='';bisector.setAttribute('x1',px);bisector.setAttribute('y1',py);bisector.setAttribute('x2',geo[0]);bisector.setAttribute('y2',geo[1]);
  player.style.display=pos&&pos.x!==null?'':'none';
  if(pos&&pos.x!==null){var p=screenPoint([pos.x,pos.y]);player.setAttribute('transform','translate('+p[0]+','+p[1]+')');}
  function distance(s){return s?'≈ '+s.landing[1].toFixed(1)+' м':'не найдено';}
  status.textContent='Ближайшее найденное попадание на боковой от сетки: слева '+distance(r.sideLeft)+', справа '+distance(r.sideRight)+'. '+
    (!pos||pos.x===null?'При этих параметрах принимающего для части ударов не найдено окно перехвата; позиция не определена.':(pos.outer<0?'С этой глубины все найденные удары перекрыть не удаётся.':'Все найденные удары имеют доступное окно перехвата в модели.'))+
    (!r.coreCount?' Набор «с запасом» пуст.':'')+
    (pos&&pos.x!==null&&pos.searchDepth?' Найденная глубина: '+pos.y.toFixed(1)+' м от сетки.':'');
}
function calculate(message,catalogues){
  var bases=catalogues[message.mode]||(catalogues[message.mode]=TennisPhysics.catalogue(message.mode));
  var key=JSON.stringify([message.mode,message.origin,message.opponent]);
  var result=catalogues.last&&catalogues.last.key===key?catalogues.last.result:TennisPhysics.generate(message.origin,message.mode,bases,{opponent:message.opponent});
  catalogues.last={key:key,result:result};
  var position=TennisPhysics.recommend(result,message.options);
  // Full flight catalogues stay in the worker. Transfer only what the SVG draws.
  // Never modify the cached research result: receiver settings reuse that result.
  function boundary(shot){return shot?{landing:shot.landing.slice(0,2),path:shot.base.points.slice(0,shot.base.first.index+1).map(function(n){
    return TennisPhysics.rotate(n.s,shot.yaw,shot.origin).slice(0,2);
  })}:null;}
  function pair(p){return p?{left:boundary(p.left),right:boundary(p.right)}:null;}
  function side(s){return s?{landing:s.landing.slice(0,2)}:null;}
  var bucket=new Map();result.shots.forEach(function(s){var key=Math.round(s.landing[0]*5)+','+Math.round(s.landing[1]*5);
    if(!bucket.has(key)||s.core)bucket.set(key,{landing:s.landing.slice(0,2),core:s.core});});
  var view={origin:result.origin,launches:result.launches,outer:pair(result.outer),inner:pair(result.inner),
    shots:Array.from(bucket.values()),coreCount:result.core.length,sideLeft:side(result.sideLeft),sideRight:side(result.sideRight)};
  return {id:message.id,result:view,position:position};
}
function pump(){
  if(inFlight||!queued)return;var message=queued;queued=null;inFlight=true;
  if(worker){worker.postMessage(message);return;}
  setTimeout(function(){try{renderPhysical(calculate(message,fallbackCatalogues));}catch(e){renderPhysical({id:message.id,error:e.message});}inFlight=false;pump();},0);
}
function physicalUpdate(){
  requestId++;var id=requestId;
  opponent.setAttribute('transform','translate('+px+','+py+')');
  // Never leave old trajectories/position under a new opponent while a calculation is pending.
  [lineBL,lineBR,innerLeft,innerRight].forEach(function(p){p.setAttribute('d','');});dots.replaceChildren();zone.setAttribute('points','');
  ballsBL.concat(ballsBR).forEach(function(b){b.style.display='none';});player.style.display='none';bisector.style.display='none';geometryPosition.style.display='none';
  status.textContent='Рассчитываю траектории…';
  try{
    var opponentProfile=readProfile(opponentFields,true),receiverProfile=readProfile(receiverFields,false);
    queued={id:id,mode:mode,origin:{x:(px-centerX)/15,y:(py-netY)/15},opponent:opponentProfile,
      options:Object.assign({extremeWeight:Number(risk.value)/100,searchDepth:document.getElementById('searchDepth').checked},receiverProfile)};
  }catch(e){queued=null;status.textContent='Проверь профили: нужны числовые значения в указанных пределах, нижняя высота не должна превышать верхнюю.';return;}
  pump();
}
try {
  if(window.Worker){
    var source=document.getElementById('physics-core').textContent+'\n'+calculate.toString()+
      '\nconst catalogues={};self.onmessage=function(e){try{self.postMessage(calculate(e.data,catalogues));}catch(error){self.postMessage({id:e.data.id,error:error.message});}};';
    workerURL=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));worker=new Worker(workerURL);
    worker.onmessage=function(e){inFlight=false;renderPhysical(e.data);pump();};
    worker.onerror=function(){worker.terminate();worker=null;inFlight=false;status.textContent='Переключаю способ расчёта…';physicalUpdate();};
  }
}catch(e){worker=null;}
physical.addEventListener('change',function(){player.style.display='';bisector.style.display='';update();});
document.getElementById('searchDepth').addEventListener('change',function(){if(physicalEnabled())physicalUpdate();});
[[risk,'riskValue','%'],[reaction,'reactionValue',''],[speed,'speedValue','']].forEach(function(p){p[0].addEventListener('input',function(){
  document.getElementById(p[1]).textContent=p[0].value+p[2];if(p[0]!==risk)receiverPreset.value='custom';if(physicalEnabled())physicalUpdate();});});
[[opponentPreset,opponentFields,opponentPresets,true],[receiverPreset,receiverFields,receiverPresets,false]].forEach(function(group){
  group[0].addEventListener('change',function(){if(group[2][group[0].value])profileInputs(group[1],group[2][group[0].value],group[3]);if(physicalEnabled())physicalUpdate();});
  Object.keys(group[1]).forEach(function(k){document.getElementById(group[1][k]).addEventListener('change',function(){group[0].value='custom';if(physicalEnabled())physicalUpdate();});});
});
window.addEventListener('pagehide',function(){if(workerURL)URL.revokeObjectURL(workerURL);});
// Fit the unchanged-aspect-ratio court around the actual controls/status height.
// Expanded explanations may scroll; the closed default view aims to fit the viewport.
if(typeof ResizeObserver!=='undefined'&&typeof document.querySelector==='function'){
  var wrapper=document.querySelector('.wrap');
  function fitCourt(){
    var style=getComputedStyle(wrapper),used=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)+8;
    Array.prototype.forEach.call(wrapper.children,function(el){if(el!==svg){var c=getComputedStyle(el);used+=el.getBoundingClientRect().height+(parseFloat(c.marginTop)||0)+(parseFloat(c.marginBottom)||0);}});
    var height=window.visualViewport?window.visualViewport.height:window.innerHeight;
    var width=Math.max(100,Math.min(300,Math.floor((height-used)*VIEW_W/VIEW_H)));
    if(svg.style.maxWidth!==width+'px')svg.style.maxWidth=width+'px';
  }
  new ResizeObserver(fitCourt).observe(wrapper);window.addEventListener('resize',fitCourt);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',fitCourt);fitCourt();
}
