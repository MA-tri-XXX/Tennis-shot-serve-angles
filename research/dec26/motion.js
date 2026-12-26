// Lateral control on a fixed depth line, in SI units.
const Motion = (() => {
  const defaults = {a:3, limit:4.5, reach:.75, reaction:.25, landing:.133, cap:1.5};

  // Integral of min(v+a*s, limit, end+a*(t-s)), 0 <= s <= t.
  // The upper bound is itself feasible. Reflection gives the lower bound.
  function upper(v,t,end,a,limit) {
    const peak = Math.min(limit,v+a*t,(v+end+a*t)/2);
    return peak*t - ((peak-v)**2 + Math.max(0,peak-end)**2)/(2*a);
  }

  function range(x,v,t,lo,hi,a=3,limit=4.5) {
    if (![x,v,t,lo,hi,a,limit].every(Number.isFinite) || a<=0 || limit<=0 ||
        Math.abs(v)>limit || t<0 || lo>hi || lo < -limit || hi>limit)
      throw RangeError('Invalid movement state');
    if (v-a*t>hi+1e-12 || v+a*t<lo-1e-12) return null;
    return [x-upper(-v,t,-lo,a,limit), x+upper(v,t,hi,a,limit)];
  }

  // Each sample [time, ball x, longitudinal offset] gives an interval of
  // initial positions that can intercept it. Delay is counted once.
  function windows(points,v,options={}) {
    const {a,limit,reach,reaction,landing,cap} = {...defaults,...options};
    if (![reach,reaction,landing,cap].every(n=>Number.isFinite(n)&&n>=0))
      throw RangeError('Invalid contact constraints');
    range(0,v,0,-cap,cap,a,limit);
    const delay = Math.max(reaction,landing);
    const intervals = [];
    for (const [t,x,dy] of points) {
      if (![t,x,dy].every(Number.isFinite) || t<0) throw RangeError('Invalid sample');
      if (t<delay || Math.abs(dy)>reach) continue;
      const span = range(v*delay,v,t-delay,-cap,cap,a,limit);
      if (!span) continue;
      const r = Math.sqrt(Math.max(0,reach**2-dy**2));
      intervals.push([x-span[1]-r,x-span[0]+r,t]);
    }
    return intervals;
  }

  // A contained interval cannot improve the margin of its container.
  function frontier(intervals) {
    let right = -Infinity;
    return intervals.sort((a,b)=>a[0]-b[0] || b[1]-a[1]).filter(([,hi])=>{
      if (hi<=right) return false;
      right=hi;
      return true;
    });
  }

  function margin(x,intervals) {
    let best = -Infinity;
    for (const [l,h] of intervals) best = Math.max(best,Math.min(x-l,h-x));
    return best;
  }

  // Common recovery before direction is revealed. For each speed, optimise
  // over a grid plus both exact reachable endpoints. No per-reply recovery.
  function search(x,v,time,replies,{dx=.05,dv=.25,tolerance=0,...opts}={}) {
    const {a,limit} = {...defaults,...opts};
    if (!Number.isFinite(tolerance) || tolerance<0 || !replies.length || ![dx,dv].every(n=>Number.isFinite(n)&&n>=.001))
      throw RangeError('Invalid search grid');
    const speeds = new Set([Math.max(-limit,v-a*time),Math.min(limit,v+a*time),v]);
    for (let i=-Math.floor(limit/dv);i<=Math.floor(limit/dv);i++) speeds.add(i*dv);
    const rows = [];
    for (const speed of speeds) {
      const span = range(x,v,time,speed,speed,a,limit);
      if (!span) continue;
      const sets = replies.map(points=>frontier(windows(points,speed,opts)));
      const positions = new Set(span);
      // At fixed velocity the maximum overlap of closed intervals occurs
      // at a boundary. Include all of them even between adjacent grid points.
      for (const set of sets) for (const [left,right] of set) {
        const l=left+tolerance, h=right-tolerance;
        if (l>h) continue;
        if (l>=span[0] && l<=span[1]) positions.add(l);
        if (h>=span[0] && h<=span[1]) positions.add(h);
      }
      for (let i=Math.ceil(span[0]/dx);i<=Math.floor(span[1]/dx);i++) positions.add(i*dx);
      for (const pos of positions) {
        const margins = sets.map(s=>margin(pos,s));
        const covered = margins.filter(m=>m>=tolerance-1e-10).length;
        const worst = Math.min(...margins);
        const total = margins.reduce((s,m)=>s+(Number.isFinite(m)?m:0),0);
        rows.push({x:pos,v:speed,margins,covered,worst,total});
      }
    }
    return rows.sort((p,q)=>q.covered-p.covered || q.worst-p.worst || q.total-p.total ||
      Math.abs(p.v)-Math.abs(q.v) || Math.abs(p.x)-Math.abs(q.x));
  }
  return {range,windows,margin,search};
})();
if (typeof module !== 'undefined') module.exports = Motion;
