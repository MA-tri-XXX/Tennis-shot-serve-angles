'use strict';
(() => {
  const el=id=>document.getElementById(id);
  const fmt=n=>n.toFixed(2).replace('.',',');
  const X=x=>150+20*x;
  const Y=y=>270-20*y;
  let lastKey, scenario;
  function render() {
    const [aim,pace,v,cap,reaction,landing,tolerance]=['aim','pace','initial','cap','reaction','landing','tolerance'].map(id=>Number(el(id).value));
    const key=[aim,pace,cap].join('/');
    if (key!==lastKey) {
      scenario=rally(aim,pace,0,1/360,cap);
      lastKey=key;
    }
    const r=scenario, out=el('result'), svg=el('drawing');
    let base='<circle cx="218" cy="507.7" r="6" fill="white"/>';
    if (r.status!=='miss') base+='<path d="M230 507.7 L'+X(aim)+' 80" stroke="white" stroke-width="2"/>';
    svg.innerHTML=base;
    if (r.status!=='ok') {
      const messages={
        'miss':'Для этой скорости и цели не найден удар через сетку. Попробуй другую скорость.',
        'no-contact':'Соперник из центра не успел к мячу в пределах модели. Попробуй увеличить допустимую скорость в момент контакта. Это ещё не означает выигранное очко.',
        'no-reply':'В выбранной сетке не нашлось ответных ударов.'};
      out.textContent=messages[r.status];
      return;
    }
    const rows=Motion.search(3.4,v,r.time,r.replies.map(s=>s.points),{reaction,landing,tolerance,dv:.125,dx:.025});
    const stop=rows.find(s=>s.v===0), best=rows[0], n=r.replies.length;
    const point=(x,y,color)=>'<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+color+'" stroke="#103f39" stroke-width="2"/>';
    const ox=X(r.x),oy=Y(D+r.dy);
    base+='<path d="M'+X(aim)+' 80 L'+ox+' '+oy+'" stroke="white" stroke-width="2"/>'+point(ox,oy,'#ffb584');
    out.innerHTML='<h2>До ответа '+fmt(r.time)+' с</h2><label>План восстановления<select id="plan"><option value="best">Свободный выбор · '+best.covered+' из '+n+'</option>'+
      (stop?'<option value="stop">Остановка · '+stop.covered+' из '+n+'</option>':'')+'</select></label><div id="info"></div>';
    function show() {
      const row=el('plan').value==='stop'?stop:best;
      const px=X(row.x), end=px+row.v*10, sign=Math.sign(row.v);
      const speed=row.v===0?'остановка':fmt(Math.abs(row.v))+' м/с '+(row.v<0?'влево':'вправо');
      const arrow=sign?'<path d="M'+px+' 494 H'+end+' l'+(-sign*4)+' -4 m0 8 l'+(sign*4)+' -4" stroke="#def974" stroke-width="2" fill="none"/>':'';
      let html='<p>К удару соперника <strong>'+fmt(Math.abs(row.x))+' м '+(row.x<0?'левее':row.x>0?'правее':'от')+' центра</strong>, '+speed+'.</p>';
      html+='<strong>Боковой запас, м</strong><table><thead><tr><th>км/ч</th><th>Влево</th><th>Центр</th><th>Вправо</th></tr></thead><tbody>';
      for (const pace of [18,22,26]) {
        html+='<tr><th>'+(pace*3.6).toFixed(1).replace('.',',')+'</th>';
        for (const aim of [-3.6,0,3.6]) {
          const i=r.replies.findIndex(s=>s.pace===pace && s.aim===aim);
          const m=row.margins[i], ok=m>=tolerance-1e-10;
          html+=i<0?'<td>-</td>':'<td class="'+(ok?'yes':'no')+'"><button data-i="'+i+'" aria-pressed="false">'+
            (Number.isFinite(m)?(m>=-1e-10?'+':'-')+fmt(Math.abs(m)):'нет')+'</button></td>';
        }
        html+='</tr>';
      }
      html+='</tbody></table><div class="key">Зелёный - выбранный запас есть. Выбери ячейку для показа удара. При запасе менее 5 см результат особенно чувствителен к погрешности.</div>';
      el('info').innerHTML=html;
      const buttons=out.querySelectorAll('button');
      for (const btn of buttons) btn.onclick=()=>{
        for (const b of buttons) b.setAttribute('aria-pressed',String(b===btn));
        const a=r.replies[Number(btn.dataset.i)].aim;
        const ex=ox+(X(a)-ox)*(507.7-oy)/(460-oy);
        svg.innerHTML=base+'<path d="M'+ox+' '+oy+' L'+ex+' 507.7" stroke="#def974" stroke-width="2" stroke-dasharray="7 5"/>'+
          point(X(a),460,'#def974')+point(px,507.7,'#def974')+arrow;
      };
      buttons[0].click();
    }
    el('plan').onchange=show;
    show();
  }
  el('controls').onchange=render;
  render();
})();
