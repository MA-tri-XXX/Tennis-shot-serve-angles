const {search}=require('./motion.js');
const {rally}=require('./rally.js');
const r=rally(0,20);
for (const v of [0,1.5,3]) for(const tolerance of [0,.05,.15]){
  const rows=search(3.4,v,r.time,r.replies.map(s=>s.points),{tolerance,dv:.125,dx:.025});
  const best=rows[0], stopped=rows.find(row=>row.v===0);
  console.log(v,tolerance,best.covered,stopped.covered,best.x.toFixed(3),best.v,best.margins.map(m=>m.toFixed(3)).join(' '));
}
