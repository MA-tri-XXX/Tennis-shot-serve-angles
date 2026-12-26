const P = typeof module === "undefined" ? TennisPhysics : require("../core.js");
const M = typeof module === "undefined" ? Motion : require("./motion.js");
const D = P.C.halfLength;

// Fixed speed, low arc, no sidespin. Keep the same lateral axis on both
// halves. Reflect y on change of ends.
function flight(origin,height,target,depth,speed,dt=1/360) {
  const yaw = Math.atan2(target-origin.x,depth-origin.y);
  let lo=-10, hi=35, b;
  for (let i=0;i<23;i++) {
    const elevation=(lo+hi)/2;
    b=P.integrate({height,speed,elevation,topspin:1600,sidespin:0},{dt:i===22?dt:1/60});
    if (b.first.s[1]*Math.cos(yaw)<depth-origin.y) lo=elevation;
    else hi=elevation;
  }
  const shot=P.assess(b,yaw,origin,'rally');
  if (!shot || Math.abs(shot.landing[1]-depth)>.0001) return null;
  const points=[];
  for (const n of b.points) {
    if (!n.after) continue;
    const [x,y,z]=P.rotate(n.s,yaw,origin);
    if (Math.abs(y-D)<=.75 && z>=.15 && z<=2.5) points.push([n.t,x,y-D,z]);
  }
  return {points,clearance:shot.netClearance};
}

function rally(target, speed, start=0, dt=1/360, opponentCap=1.5) {
  const first=flight({x:4,y:-D},1.270724395912209,target,9.5,speed,dt);
  if (!first) return {status:'miss'};
  const {points}=first;
  // One feasible contact per scenario. Use the earliest sample with at
  // least 5 cm of lateral tolerance if possible, else first reachable.
  const spans=M.windows(points,0,{cap:opponentCap});
  const find=tol=>spans.find(([l,h])=>start>=l+tol && start<=h-tol);
  const interval=find(.05) || find(0);
  if (!interval) return {status:'no-contact'};
  const [time,x,dy,z]=points.find(p=>p[0]===interval[2]);
  const replies=[];
  for (const pace of [18,22,26]) for (const aim of [-3.6,0,3.6]) {
    const r=flight({x,y:-D-dy},z,aim,9.5,pace,dt);
    if (r) replies.push({pace,aim,...r});
  }
  return {status:replies.length?'ok':'no-reply',time,x,dy,z,replies};
}
if (typeof module !== "undefined") module.exports={flight,rally};
if (typeof module !== "undefined" && require.main===module) {
  for (const speed of [18,20,22]) for (const target of [-3.6,0,3.6]) {
    const r=rally(target,speed);
    console.log(speed,target,r.status,r.time,r.x,r.z,r.replies?.length);
  }
}
