// Evaluate plans selected from three contacts against nine time samples.
// The extra six are never used to choose the three-contact plan.
const S=require('./strategy.js'),M=require('../dec26/motion.js'),fly=require('./flight.js');
console.log('aim,initial,trainingTargets,trainingScore,validationTargets,validationScore,refitScore');
for(const shot of S.compare()){
  const {points}=fly({x:4,y:-S.depth},1.270724395912209,shot.aim,9.5,20);
  const samples=M.windows(points,0,{cap:4.5}).filter(([l,h])=>l<=0&&h>=0);
  const times=Array.from({length:9},(_,i)=>samples[Math.round((samples.length-1)*i/8)][2]);
  const contacts=times.map(t=>{
    const [,x,dy,z]=points.find(p=>p[0]===t);
    return {t,x,dy,z};
  });
  const all=S.replies({...shot,contacts});
  const train=all.filter((_,i)=>i%4===0);
  if(train.some((c,i)=>c.t!==shot.contacts[i].t))throw Error('Time mismatch');
  for(const initial of [-1.5,0,1.5,3]){
    const opts={initial};
    const p=S.solve(train,opts),q=S.solve(all,opts);
    const check=S.inspect(all,p.best,p.time,opts);
    if(check.covered>q.best.covered) throw Error('Refit failed');
    console.log([shot.aim,initial,p.count,p.best.covered,q.count,check.covered,q.best.covered].join(','));
  }
}
