const {rally}=require('./rally.js');
const {search}=require('./motion.js');
for(const [aim,cap] of [[-3.6,1.5],[3.6,1.5],[-3.6,4.5],[3.6,4.5],[0,1.5]]) {
  for(const dt of [1/360,1/720]) {
    const r=rally(aim,20,0,dt,cap);
    console.log('aim',aim,'cap',cap,'Hz',1/dt,r.status);
    if(r.status!=='ok') continue;
    const points=r.replies.map(s=>s.points);
    console.log('contact',r.time,r.x,r.z,'replies',points.length);
    for(const v of [-1.5,0,1.5,3]) {
      for(const [reaction,landing,dv] of [[.25,.133,.25],[.25,.133,.125],[.177,.133,.25],[.25,.32,.25]]) {
        const rows=search(3.4,v,r.time,points,{reaction,landing,dv,dx:dv/5});
        const stopped=rows.find(s=>s.v===0);
        const b=rows[0];
        console.log(v,reaction,landing,dv,b.x.toFixed(3),b.v,b.covered,b.worst.toFixed(3),stopped?.covered??'NA');
      }
    }
  }
}
