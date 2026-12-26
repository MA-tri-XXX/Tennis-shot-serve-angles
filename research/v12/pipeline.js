// Shared by the tactical worker and the synchronous file:// fallback.
function computePlan(input,cache){
  const {pace,start,cap,selected,timing,opts,recover}=input;
  const key=[pace,start,cap].join('/');
  if(cache.key!==key){
    cache.shots=Strategy.compare({pace,start,cap});
    cache.key=key;
    cache.replies=[];
  }
  const shots=cache.shots;
  if(!recover||shots[selected].status!=='ok')return {shots};
  const all=cache.replies[selected]??(cache.replies[selected]=Strategy.replies(shots[selected]));
  const cases=timing==='first'?all.slice(0,1):timing==='last'?all.slice(-1):all;
  const solution=Strategy.solve(cases,opts);
  if(!solution)return {shots};
  const early=cases.length>1?Strategy.solve(cases.slice(0,1),opts):null;
  const inspect=row=>row&&Strategy.inspect(cases,row,solution.time,opts);
  solution.best=inspect(solution.best);
  solution.stop=inspect(solution.stop);
  if(early)solution.early=inspect(early.best);
  // Keep full trajectory samples in the worker.
  return {shots,solution,early,cases:cases.map(({t,x,dy,z})=>({t,x,dy,z}))};
}
