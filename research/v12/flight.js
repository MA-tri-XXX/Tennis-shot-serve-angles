// Low-angle solution on the rising side of the range curve. The finite
// search domain and unimodality assumption are specific to the presets.
const Flight=(P=>{
  const D=P.C.halfLength;
  function flight(origin,height,target,depth,speed,dt=1/360){
    if(![origin.x,origin.y,height,target,depth,speed,dt].every(Number.isFinite)||
       origin.y>=0||depth<=0||speed<=0||dt<1/1440||dt>.05)throw RangeError('Invalid trajectory');
    const yaw=Math.atan2(target-origin.x,depth-origin.y);
    const length=Math.hypot(target-origin.x,depth-origin.y);
    const launch=(elevation,step)=>P.integrate({height,speed,elevation,topspin:1600,sidespin:0},{dt:step});
    const residual=(e,step=1/60)=>launch(e,step).first.s[1]-length;
    let lo=-10,hi=35;
    if(residual(hi)<0){
      // The old 35 degree cutoff can miss a slower ball. Locate the peak
      // before bisection so that a descending branch cannot hide a root.
      let a=25,b=60;
      for(let i=0;i<20;i++){
        const u=(2*a+b)/3,w=(a+2*b)/3;
        if(residual(u)<residual(w))a=u;else b=w;
      }
      hi=(a+b)/2;
      if(residual(hi,dt)<-1e-6)return null;
    }
    for(let i=0;i<24;i++){
      const mid=(lo+hi)/2;
      if(residual(mid)<0)lo=mid;else hi=mid;
    }
    let angle=(lo+hi)/2,base=launch(angle,dt);
    if(Math.abs(base.first.s[1]-length)>1e-5){
      // Refine the low branch at full resolution when coarse integration
      // errors are significant close to the range maximum.
      lo=-10;hi=Math.min(60,angle+.05);
      if(residual(hi,dt)<0)hi=angle;
      for(let i=0;i<24;i++){
        const mid=(lo+hi)/2;
        if(residual(mid,dt)<0)lo=mid;else hi=mid;
      }
      angle=(lo+hi)/2;base=launch(angle,dt);
    }
    const shot=P.assess(base,yaw,origin,'rally');
    if(!shot||Math.hypot(shot.landing[0]-target,shot.landing[1]-depth)>.0001)return null;
    const points=[];
    for(const n of base.points){
      if(!n.after)continue;
      const [x,y,z]=P.rotate(n.s,yaw,origin);
      if(Math.abs(y-D)<=.75&&z>=.15&&z<=2.5)points.push([n.t,x,y-D,z]);
    }
    return {points,angle,landing:shot.landing,clearance:shot.netClearance};
  }
  return flight;
})(typeof module==='undefined'?TennisPhysics:require('../core.js'));
if(typeof module!=='undefined')module.exports=Flight;
