/* Source for the inline kernel in index.html. No runtime dependency/build required.
   SI units. x across court, y toward receiver, net y=0, z upwards.
   Finite sampled scenarios: NOT certified global extrema or probabilities. */
const TennisPhysics = (() => {
  'use strict';
  const C = Object.freeze({g:9.81, mass:0.057, radius:0.0335, rho:1.21,
    cd:0.51, liftSlope:0.6, liftCap:0.35, halfWidth:4.115, halfLength:11.885,
    service:6.4, doublesWidth:10.97, supportOffset:0.914, support:5.029, netPost:6.399,
    netCentre:0.914, netSupport:1.07, postRadius:0.075, stickRadius:0.0375, postProtrusion:0.025,
    lineWidth:0.05, baselineWidth:0.1, centreMarkLength:0.1});
  function courtMarkings(){
    const w=C.lineWidth,b=C.baselineWidth,d=C.doublesWidth/2,l=C.halfLength,s=C.halfWidth;
    return [
      {id:'doubles-left',x:-d,y:-l,width:w,height:2*l},
      {id:'doubles-right',x:d-w,y:-l,width:w,height:2*l},
      {id:'baseline-top',x:-d,y:-l,width:2*d,height:b},
      {id:'baseline-bottom',x:-d,y:l-b,width:2*d,height:b},
      {id:'singles-left',x:-s,y:-l,width:w,height:2*l},
      {id:'singles-right',x:s-w,y:-l,width:w,height:2*l},
      {id:'service-top',x:-s,y:-C.service,width:2*s,height:w},
      {id:'service-bottom',x:-s,y:C.service-w,width:2*s,height:w},
      {id:'centre-service',x:-w/2,y:-C.service,width:w,height:2*C.service},
      {id:'centre-mark-top',x:-w/2,y:-l+b,width:w,height:C.centreMarkLength},
      {id:'centre-mark-bottom',x:-w/2,y:l-b-C.centreMarkLength,width:w,height:C.centreMarkLength}
    ];
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const norm=a=>Math.hypot(...a);
  const lerp=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
  function derivative(s,w,opt={}) {
    const v=s.slice(3), speed=norm(v);
    const k=(opt.rho??C.rho)*Math.PI*C.radius*C.radius/(2*C.mass);
    const d=-k*(opt.cd??C.cd)*speed;
    const wxv=cross(w,v), wn=norm(wxv);
    // Only spin transverse to the airflow produces Magnus force. This avoids a
    // finite-force discontinuity as the spin axis approaches the velocity axis.
    const cl=Math.min(opt.liftCap??C.liftCap,(opt.liftSlope??C.liftSlope)*C.radius*wn/Math.max(speed*speed,1e-18));
    const l=wn>1e-12?k*cl*speed*speed/wn:0;
    return [...v,d*v[0]+l*wxv[0],d*v[1]+l*wxv[1],d*v[2]+l*wxv[2]-(opt.g??C.g)];
  }
  function step(s,w,dt,opt={}) {
    const k1=derivative(s,w,opt),k2=derivative(s.map((x,i)=>x+dt*k1[i]/2),w,opt);
    const k3=derivative(s.map((x,i)=>x+dt*k2[i]/2),w,opt),k4=derivative(s.map((x,i)=>x+dt*k3[i]),w,opt);
    return s.map((x,i)=>x+dt*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6);
  }
  function rebound(s,w,{restitution=0.72,friction=0.55}={}) {
    if(!(restitution>=0&&restitution<=1&&friction>=0))throw Error('Invalid surface');
    const r=C.radius,kappa=2/3; // hollow rigid sphere approximation, not calibrated court
    const slip=[s[3]-r*w[1],s[4]+r*w[0]],u=norm(slip);
    const j=Math.min(u/(1+1/kappa),friction*(1+restitution)*Math.max(0,-s[5]));
    const impulse=slip.map(x=>u>1e-12?-j*x/u:0);
    return {state:[s[0],s[1],r,s[3]+impulse[0],s[4]+impulse[1],-restitution*s[5]],
      spin:[w[0]+impulse[1]/(kappa*r),w[1]-impulse[0]/(kappa*r),w[2]]};
  }
  function integrate(spec,opt={}) {
    const dt=opt.dt??1/180;
    if(!(dt>0&&dt<=0.05)||!Number.isFinite(dt))throw Error('Invalid time step');
    if(![spec.height,spec.speed,spec.elevation,spec.topspin??0,spec.sidespin??0].every(Number.isFinite)
      ||spec.height<=C.radius||spec.speed<=0)throw Error('Invalid launch');
    const a=spec.elevation*Math.PI/180;
    let s=[0,0,spec.height,0,spec.speed*Math.cos(a),spec.speed*Math.sin(a)];
    let w=[-(spec.topspin??0)*Math.PI/30,0,(spec.sidespin??0)*Math.PI/30],t=0,first=null;
    const points=[{t,s:s.slice(),after:false}];
    let bounced=false;
    while(t<6) {
      let next=step(s,w,dt,opt),h=dt;
      if(next[2]<=C.radius) {
        let lo=0,hi=dt;
        for(let i=0;i<24;i++){const m=(lo+hi)/2;if(step(s,w,m,opt)[2]>C.radius)lo=m;else hi=m;}
        h=(lo+hi)/2;next=step(s,w,h,opt);next[2]=C.radius;
        t+=h;points.push({t,s:next.slice(),after:bounced});
        if(bounced)break;
        first={t,s:next.slice(),index:points.length-1};
        const b=rebound(next,w,opt);s=b.state;w=b.spin;bounced=true;
        // Preserve the discontinuity: no interpolation of velocities across impact.
        points.push({t,s:s.slice(),after:true});continue;
      }
      s=next;t+=h;points.push({t,s:s.slice(),after:bounced});
      if(!s.every(Number.isFinite))throw Error('Nonfinite trajectory');
    }
    return {spec,points,first,dt};
  }
  function netHeight(x) {return C.netCentre+(C.netSupport-C.netCentre)*Math.min(1,Math.abs(x)/C.support);}
  // Closest distance between two 3D segments; Ericson's clamped segment solution.
  function segmentDistance(p1,q1,p2,q2) {
    const d1=sub(q1,p1),d2=sub(q2,p2),r=sub(p1,p2),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r);
    let s=0,t=0;
    if(a<=1e-18&&e<=1e-18)return norm(r);
    if(a<=1e-18)t=clamp(f/e,0,1);
    else {const c=dot(d1,r);if(e<=1e-18)s=clamp(-c/a,0,1);
      else {const b=dot(d1,d2),den=a*e-b*b;s=den>1e-18?clamp((b*f-c*e)/den,0,1):0;
        t=(b*s+f)/e;if(t<0){t=0;s=clamp(-c/a,0,1);}else if(t>1){t=1;s=clamp((b-c)/a,0,1);}}}
    return norm(sub(p1.map((x,i)=>x+s*d1[i]),p2.map((x,i)=>x+t*d2[i])));
  }
  function rotate(s,yaw,origin) {
    const c=Math.cos(yaw),d=Math.sin(yaw);
    return [origin.x+s[0]*c+s[1]*d,origin.y-s[0]*d+s[1]*c,s[2],s[3]*c+s[4]*d,-s[3]*d+s[4]*c,s[5]];
  }
  function assess(base,yaw,origin,mode,netMargin=0,lineMargin=0) {
    if(!base.first)return null;
    const landing=rotate(base.first.s,yaw,origin);
    let left=-C.halfWidth,right=C.halfWidth,far=C.halfLength;
    if(mode==='serve'){far=C.service;if(origin.x<0)left=0;else right=0;}
    const eps=1e-8;
    if(landing[0]<left+lineMargin-eps||landing[0]>right-lineMargin+eps
      ||landing[1]<lineMargin-eps||landing[1]>far-lineMargin+eps)return null;
    // Doubles net with singles sticks. All contacts are excluded (including legal net cords).
    const top=[[-C.netPost,0,C.netSupport],[-C.support,0,C.netSupport],[0,0,C.netCentre],
      [C.support,0,C.netSupport],[C.netPost,0,C.netSupport]];
    const poles=[[-C.netPost,C.postRadius],[C.netPost,C.postRadius],[-C.support,C.stickRadius],[C.support,C.stickRadius]];
    const radius=C.radius+netMargin;
    let previous=rotate(base.points[0].s,yaw,origin),crossing=null,clearance=Infinity;
    for(let i=1;i<=base.first.index;i++) {
      const node=base.points[i],p=rotate(node.s,yaw,origin);
      if(previous[1]<=0&&p[1]>0) {
        if(crossing)return null; // recrossing not included in this prototype
        const f=-previous[1]/(p[1]-previous[1]),s=lerp(previous,p,f);
        if(mode==='serve'&&Math.abs(s[0])>C.support-C.radius)return null;
        if(Math.abs(s[0])<=C.netPost&&s[2]<=netHeight(s[0]))return null;
        crossing={s,t:base.points[i-1].t+(node.t-base.points[i-1].t)*f,aroundPost:Math.abs(s[0])>C.netPost};
      }
      if(previous[1]>0&&p[1]<=0)return null;
      if(Math.min(previous[1],p[1])<=radius+0.075&&Math.max(previous[1],p[1])>=-radius-0.075){
        for(let j=1;j<top.length;j++)clearance=Math.min(clearance,
          segmentDistance(previous.slice(0,3),p.slice(0,3),top[j-1],top[j])-C.radius);
        for(const [x,r] of poles)clearance=Math.min(clearance,
          segmentDistance(previous.slice(0,3),p.slice(0,3),[x,0,0],[x,0,C.netSupport+C.postProtrusion])-r-C.radius);
        if(clearance<netMargin-1e-8)return null;
      }
      previous=p;
    }
    if(!crossing)return null;
    return {base,yaw,origin,landing,time:base.first.t,crossing,netClearance:clearance,
      bearing:Math.atan2(landing[0]-origin.x,landing[1]-origin.y),core:false};
  }
  const PROFILES = Object.freeze({
    rally:{heights:[0.5,1.2,2.2,3],speeds:[8,14,22,32,44],elevations:[-25,-10,0,12,25,45,65]},
    serve:{heights:[2.2,2.6,3],speeds:[20,30,40,50,60],elevations:[-18,-10,-4,2,10]}
  });
  const SPINS=[[0,0],[3000,0],[-1200,0],[1800,-1500],[1800,1500],[0,-2000],[0,2000]];
  // Additive low-contact search, retaining every original overarm scenario.
  const LOW_SERVE=Object.freeze({heights:[0.5,1.2,1.8],speeds:[8,14,20,30],elevations:[12,25,40,55]});
  // Numerical scenario bounds, not age/skill classifications or empirical percentiles.
  const DEFAULT_OPPONENT=Object.freeze({minHeight:0.5,maxHeight:3,rallyMaxSpeed:44,serveMaxSpeed:60,
    maxTopspin:3000,maxBackspin:1200,maxSidespin:2000});
  const DEFAULT_RECEIVER=Object.freeze({reaction:0.25,acceleration:3,maxSpeed:4.5,reach:0.75,
    minContactHeight:0.15,maxContactHeight:2.5});
  function opponentProfile(input={}) {
    const p={...DEFAULT_OPPONENT,...input};
    if(!Object.keys(DEFAULT_OPPONENT).every(k=>Number.isFinite(p[k]))||p.minHeight<0.5||p.maxHeight>3||p.minHeight>p.maxHeight
      ||p.rallyMaxSpeed<8||p.rallyMaxSpeed>44||p.serveMaxSpeed<8||p.serveMaxSpeed>60
      ||p.maxTopspin<0||p.maxTopspin>3000||p.maxBackspin<0||p.maxBackspin>1200||p.maxSidespin<0||p.maxSidespin>2000)
      throw Error('Invalid opponent profile');
    return p;
  }
  function receiverProfile(input={}) {
    const p={...DEFAULT_RECEIVER,...input};
    if(!Object.keys(DEFAULT_RECEIVER).every(k=>Number.isFinite(p[k]))||p.reaction<0||p.acceleration<=0||p.maxSpeed<=0||p.reach<0
      ||p.minContactHeight<C.radius||p.maxContactHeight>4||p.minContactHeight>p.maxContactHeight)
      throw Error('Invalid receiver profile');
    return p;
  }
  function availableLaunch(spec,mode,profile) {
    const top=spec.topspin??0,side=spec.sidespin??0;
    return spec.height>=profile.minHeight&&spec.height<=profile.maxHeight
      &&spec.speed<=profile[mode==='serve'?'serveMaxSpeed':'rallyMaxSpeed']
      &&top<=profile.maxTopspin&&-top<=profile.maxBackspin&&Math.abs(side)<=profile.maxSidespin;
  }
  function catalogue(mode,opt={}) {
    const p=PROFILES[mode];if(!p)throw Error('Unknown mode');const out=[];
    for(const grid of mode==='serve'?[p,LOW_SERVE]:[p])
    for(const height of grid.heights)for(const speed of grid.speeds)for(const elevation of grid.elevations)
      for(const [topspin,sidespin] of SPINS){
        const b=integrate({height,speed,elevation,topspin,sidespin},opt);if(b.first)out.push(b);
      }
    return out;
  }
  function boundaryYaws(base,origin,mode,lineMargin=0) {
    const [lx,ly]=base.first.s,R=Math.hypot(lx,ly),phi=Math.atan2(lx,ly),out=[];
    if(R<1e-9)return out;
    let xs=[-C.halfWidth+lineMargin,C.halfWidth-lineMargin],far=C.halfLength;
    if(mode==='serve'){far=C.service;xs=origin.x<0?[lineMargin,C.halfWidth-lineMargin]:[-C.halfWidth+lineMargin,-lineMargin];}
    for(const x of xs){const v=(x-origin.x)/R;if(Math.abs(v)<=1){const a=Math.asin(v);out.push(a-phi,Math.PI-a-phi,-Math.PI-a-phi);}}
    for(const y of [lineMargin,far-lineMargin]){const v=(y-origin.y)/R;if(Math.abs(v)<=1){const a=Math.acos(v);out.push(a-phi,-a-phi);}}
    return out.filter(a=>Math.abs(a)<Math.PI/2);
  }
  function coreLaunch(spec,mode) {
    // Scenario assumption only: narrower launch bounds + larger safety margins, NOT probability.
    return mode==='serve'?((spec.height>=2.2&&spec.speed>=30&&spec.speed<=50)||(spec.height<=1.8&&spec.speed>=14&&spec.speed<=30))&&Math.abs(spec.sidespin)<=1500
      :spec.height<=2.2&&spec.speed>=14&&spec.speed<=32&&Math.abs(spec.sidespin)<=1500;
  }
  function generate(origin,mode,bases,opt={}) {
    if(![origin.x,origin.y].every(Number.isFinite)||origin.y>=-C.radius)throw Error('Contact must precede net');
    if(!['rally','serve'].includes(mode))throw Error('Unknown mode');
    const angleStep=opt.angleStep??4,netMargin=opt.netMargin??0.2,lineMargin=opt.lineMargin??0.3;
    if(!(angleStep>=0.25&&angleStep<=15&&netMargin>=0&&lineMargin>=0&&lineMargin<1))throw Error('Invalid grid/margins');
    const opponent=opponentProfile(opt.opponent),shots=[],seen=new Set();let attempts=0,launches=0;
    for(let k=0;k<bases.length;k++){
      const base=bases[k];
      if(!availableLaunch(base.spec,mode,opponent))continue;
      launches++;
      const yaws=[];for(let a=-88;a<=88+1e-8;a+=angleStep)yaws.push(a*Math.PI/180);
      yaws.push(0,...boundaryYaws(base,origin,mode),...boundaryYaws(base,origin,mode,lineMargin));
      yaws.sort((a,b)=>a-b);
      let lastYaw=null,lastShot=null;
      const consider=(yaw)=>{
        attempts++;const shot=assess(base,yaw,origin,mode);
        if(shot){const key=k+':'+yaw.toFixed(9);if(!seen.has(key)){
          seen.add(key);shot.core=coreLaunch(base.spec,mode)&&!!assess(base,yaw,origin,mode,netMargin,lineMargin);shots.push(shot);}}
        return shot;
      };
      for(const yaw of yaws){const shot=consider(yaw);
        // Refine valid/invalid transitions. Interior disconnected pockets can still be missed.
        if(lastYaw!==null&&!!shot!==!!lastShot){let a=lastYaw,b=yaw,validA=!!lastShot;
          for(let j=0;j<7;j++){const m=(a+b)/2,mid=consider(m);if(!!mid===validA)a=m;else b=m;}}
        lastYaw=yaw;lastShot=shot;
      }
    }
    const core=shots.filter(s=>s.core);
    function extreme(set){if(!set.length)return null;return {left:set.reduce((a,b)=>a.bearing<b.bearing?a:b),right:set.reduce((a,b)=>a.bearing>b.bearing?a:b)};}
    function sideMinimum(side){const target=side*C.halfWidth,at=shots.filter(s=>Math.abs(s.landing[0]-target)<1e-6);
      return at.length?at.reduce((a,b)=>a.landing[1]<b.landing[1]?a:b):null;}
    return {shots,core,outer:extreme(shots),inner:extreme(core),sideLeft:sideMinimum(-1),sideRight:sideMinimum(1),
      attempts,launches,opponent,certified:false,mode,origin,netMargin,lineMargin,angleStep};
  }
  function movementTime(distance,{acceleration=3,maxSpeed=4.5,reach=0.75,reaction=0.25}={}) {
    if(!(acceleration>0&&maxSpeed>0&&reach>=0&&reaction>=0)||![distance,acceleration,maxSpeed,reach,reaction].every(Number.isFinite))throw Error('Invalid movement');
    const d=Math.max(0,distance-reach),dRamp=maxSpeed*maxSpeed/(2*acceleration);
    return reaction+(d<=dRamp?Math.sqrt(2*d/acceleration):maxSpeed/acceleration+(d-dRamp)/maxSpeed);
  }
  function opportunities(shot,mode,stride=0.08,profile={}) {
    const receiver=receiverProfile(profile);
    if(!Number.isFinite(stride)||stride<=0)throw Error('Invalid contact sampling');
    const out=[];let last=-Infinity;
    for(const n of shot.base.points){
      if(n.t-last<stride||mode==='serve'&&!n.after)continue;
      // Fixed time sampling independent of receiver height: restricting a profile
      // must not introduce previously unsampled contact times and improve coverage.
      last=n.t;
      const s=rotate(n.s,shot.yaw,shot.origin);
      if(s[1]>=0.3&&s[2]>=receiver.minContactHeight&&s[2]<=receiver.maxContactHeight)out.push([s[0],s[1],n.t,s[2]]);
    }
    return out;
  }
  function recommend(result,opt={}) {
    const receiver=receiverProfile(opt);
    const weight=opt.extremeWeight??0.25,y=opt.depth??C.halfLength;
    if(!(weight>=0&&weight<=1&&y>=0.5&&y<=20))throw Error('Invalid positioning');
    const searchDepth=opt.searchDepth??false;
    if(typeof searchDepth!=='boolean'||searchDepth&&(y<2||y>16))throw Error('Invalid depth search');
    if(!result.shots.length)return null;
    const threats=result.shots.map(s=>({points:opportunities(s,result.mode,opt.stride??0.08,receiver),core:s.core}));
    // An empty admissible contact window is an unreturnable sampled shot, not silently dropped.
    if(threats.some(s=>!s.points.length))return {status:'unresolved',reason:'no-contact-window',x:null,y,receiver};
    const hasCore=threats.some(s=>s.core);
    function score(x,depth){let outer=Infinity,inner=Infinity;
      for(const shot of threats){let best=-Infinity;
        for(const p of shot.points)best=Math.max(best,p[2]-movementTime(Math.hypot(x-p[0],depth-p[1]),receiver));
        outer=Math.min(outer,best);if(shot.core)inner=Math.min(inner,best);
      }
      return {x,y:depth,outer,inner:hasCore?inner:null,value:hasCore?(1-weight)*inner+weight*outer:outer};
    }
    let best=null;
    function add(x,depth=y){const s=score(x,depth);if(!best||s.value>best.value+1e-9||Math.abs(s.value-best.value)<1e-9&&
      (Math.abs(depth-y)<Math.abs(best.y-y)-1e-9||Math.abs(depth-best.y)<1e-9&&Math.abs(x)<Math.abs(best.x)))best=s;}
    for(let x=-9;x<=9.001;x+=0.5)add(x);
    const centre=best.x;for(let x=Math.max(-9,centre-0.5);x<=Math.min(9,centre+0.5)+1e-8;x+=0.05)add(x);
    const fixedDepth={...best};
    if(searchDepth){
      // Retain the complete fixed-depth result as a witness: extension cannot worsen its score.
      for(let depth=2;depth<=16;depth+=2)for(let x=-9;x<=9.001;x+=0.5)add(x,depth);
      const anchor={...best};
      for(let depth=Math.max(2,anchor.y-1);depth<=Math.min(16,anchor.y+1)+1e-8;depth+=.25)
        for(let x=Math.max(-9,anchor.x-.5);x<=Math.min(9,anchor.x+.5)+1e-8;x+=.1)add(x,depth);
    }
    return {...best,status:'conditional',hasCore,extremeWeight:weight,threats:threats.length,receiver,
      searchDepth,fixedDepth,searchRegion:searchDepth?{minX:-9,maxX:9,minY:2,maxY:16}:null,certified:false};
  }
  return {C,courtMarkings,PROFILES,LOW_SERVE,SPINS,DEFAULT_OPPONENT,DEFAULT_RECEIVER,opponentProfile,receiverProfile,availableLaunch,
    derivative,step,rebound,integrate,netHeight,segmentDistance,rotate,
    assess,catalogue,boundaryYaws,generate,movementTime,opportunities,recommend};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=TennisPhysics;
