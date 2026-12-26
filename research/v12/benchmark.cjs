const S=require('./strategy.js');
console.log('hz,aim,initial,first,last,targets,earlyOnly,earlyPlanAtAllTimes,robust,stop,robustFine,x,v');
for(const hz of [360,720]){
  const dt=1/hz;
  for(const shot of S.compare({dt})){
    const cases=S.replies(shot,dt);
    for(const initial of [-1.5,0,1.5,3]){
      const opts={initial,tolerance:.05};
      const early=S.solve(cases.slice(0,1),opts);
      const combined=S.solve(cases,opts);
      const fine=S.solve(cases,{...opts,dx:.025,dv:.0625});
      const Motion=require('../dec26/motion.js');
      const e=early.best;
      const transferred=combined.best.margins.filter((m,i)=>m!==null&&cases.every(c=>{
        const ball=c.balls[i];
        return ball===null||Motion.margin(e.x+e.v*(c.t-early.time),Motion.windows(ball,e.v))>=.05-1e-10;
      })).length;
      if(transferred>combined.best.covered || combined.best.covered>fine.best.covered)throw Error('Inconsistent grid');
      console.log([hz,shot.aim,initial,early.time.toFixed(4),cases.at(-1).t.toFixed(4),combined.count,early.best.covered,
        transferred,combined.best.covered,combined.stop?.covered??'',fine.best.covered,combined.best.x.toFixed(3),combined.best.v.toFixed(3)].join(','));
    }
  }
}
