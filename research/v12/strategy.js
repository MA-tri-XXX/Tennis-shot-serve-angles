// Same x axis on both halves. Players are constrained to their respective baselines.
const Strategy = ((physics,motion,fly)=>{
  const depth=physics.C.halfLength;
  const aims=[-3.6,0,3.6], paces=[18,22,26];
  function compare({pace=20,start=0,cap=4.5,dt=1/360}={}) {
    if(![pace,start,cap,dt].every(Number.isFinite)||pace<=0||Math.abs(start)>9||
       cap<0||cap>4.5||dt<1/1440||dt>.05) throw RangeError('Invalid shot options');
    return aims.map(aim=>{
      const first=fly({x:4,y:-depth},1.270724395912209,aim,9.5,pace,dt);
      if(!first) return {aim,status:'miss'};
      const spans=motion.windows(first.points,0,{cap});
      const margin=motion.margin(start,spans);
      const possible=spans.filter(([l,h])=>l<=start && start<=h);
      const indices=[...new Set([0,Math.floor(possible.length/2),possible.length-1])];
      const contacts=possible.length?indices.map(i=>{
        const t=possible[i][2];
        const [,x,dy,z]=first.points.find(p=>p[0]===t);
        return {t,x,dy,z};
      }):[];
      return {aim,status:contacts.length?'ok':'no-contact',contacts,margin,angle:first.angle,clearance:first.clearance};
    });
  }

  function replies(shot,dt=1/360) {
    if(shot.status!=='ok') return [];
    return shot.contacts.map(({t,x,dy,z})=>{
      const balls=[];
      for(const pace of paces) for(const aim of aims){
        const r=fly({x,y:-depth-dy},z,aim,9.5,pace,dt);
        balls.push(r?r.points:null);
      }
      return {t,x,dy,z,balls};
    });
  }

  // Until the first potential contact, search the exact reachable range for
  // each speed. If contact hasn't occurred yet, coast at that same speed.
  // Once the ball is struck, reaction starts at the actual contact time.
  function solve(cases,{initial=0,reaction=.25,landing=.133,tolerance=.05,dv=.125,dx=.05}={}) {
    if(!cases.length) return null;
    if(![initial,reaction,landing,tolerance,dv,dx].every(Number.isFinite)||
       Math.abs(initial)>4.5||Math.min(reaction,landing,tolerance)<0||dv<.01||dx<.01)
      throw RangeError('Invalid plan');
    const time=cases[0].t, n=cases[0].balls.length;
    if(!n||cases.some((c,i)=>!Number.isFinite(c.t)||c.t<0||i&&c.t<cases[i-1].t||c.balls.length!==n))
      throw RangeError('Invalid contacts');
    const active=Array.from({length:n},(_,i)=>cases.some(c=>c.balls[i]!==null));
    const count=active.filter(Boolean).length;
    if(!count) return null;
    const speeds=new Set([initial,Math.max(-4.5,initial-3*time),Math.min(4.5,initial+3*time)]);
    for(let i=-Math.floor(4.5/dv);i<=Math.floor(4.5/dv);i++)speeds.add(i*dv);
    let best=null,stop=null;
    function better(a,b) {
      if(!b)return true;
      for(const k of ['covered','worst','total','still','central']){
        if(a[k]!==b[k])return a[k]>b[k];
      }
      return false;
    }
    for(const v of speeds) {
      const span=motion.range(3.4,initial,time,v,v);
      if(!span)continue;
      const xs=new Set(span);
      const sets=cases.map(c=>c.balls.map(points=>{
        if(points===null)return null;
        const shift=v*(c.t-time);
        const windows=motion.windows(points,v,{reaction,landing});
        // Remove contained intervals. Their signed margins can never be better.
        windows.sort((p,q)=>p[0]-q[0]||q[1]-p[1]);
        let last=-Infinity;
        const kept=[];
        for(const [l,h] of windows) {
          if(h<=last)continue;
          last=h;
          kept.push([l-shift,h-shift]);
          if(h-l<2*tolerance)continue;
          for(const x of [l-shift+tolerance,h-shift-tolerance])
            if(x>=span[0]&&x<=span[1])xs.add(x);
        }
        return kept;
      }));
      for(let i=Math.ceil(span[0]/dx);i<=Math.floor(span[1]/dx);i++)xs.add(i*dx);
      for(const x of xs) {
        const margins=[];
        let covered=0,worst=Infinity,total=0;
        for(let i=0;i<n;i++) {
          if(!active[i]){margins.push(null);continue}
          let m=Infinity;
          for(const row of sets)if(row[i]!==null)m=Math.min(m,motion.margin(x,row[i]));
          margins.push(m);
          if(m>=tolerance-1e-10)covered++;
          worst=Math.min(worst,m);
          if(Number.isFinite(m))total+=m;
        }
        const row={x,v,margins,covered,worst,total,still:-Math.abs(v),central:-Math.abs(x)};
        if(better(row,best))best=row;
        if(v===0&&better(row,stop))stop=row;
      }
    }
    return {time,count,best,stop};
  }
  // Evaluate a previously chosen plan without re-optimising it for a reply.
  function inspect(cases,row,time,opts={}) {
    const events=cases.map(c=>{
      if(c.t<time) throw RangeError('Plan begins too late');
      const x=row.x+row.v*(c.t-time);
      const margins=c.balls.map(ball=>ball===null?null:
        motion.margin(x,motion.windows(ball,row.v,opts)));
      return {x,margins};
    });
    const margins=events[0].margins.map((_,i)=>{
      const present=events.map(e=>e.margins[i]).filter(m=>m!==null);
      return present.length?Math.min(...present):null;
    });
    const covered=margins.filter(m=>m!==null&&m>=(opts.tolerance??.05)-1e-10).length;
    return {...row,margins,events,covered,worst:Math.min(...margins.filter(m=>m!==null)),
      total:margins.reduce((sum,m)=>sum+(Number.isFinite(m)?m:0),0)};
  }
  return {compare,replies,solve,inspect,aims,paces,depth};
})(typeof module==='undefined'?TennisPhysics:require('../core.js'),
   typeof module==='undefined'?Motion:require('../dec26/motion.js'),
   typeof module==='undefined'?Flight:require('./flight.js'));
if(typeof module!=='undefined')module.exports=Strategy;
