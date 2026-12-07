'use strict';

// Each tracked point is in the creature's local space, with +Z toward its head.
// The game lowers the entire rig only once the hands lose their purchase.
const keys = [
  // time, pelvis, shoulders, head, knee, heel, elbow, hand, head pitch
  [0.00,[0,-.17,-.07],[0,-.48,.29],[0,-.55,.37],[.34,-.35,-.35],[.36,-.065,-.54],
    [.40,-.43,.34],[.44,-.055,.55],.15],
  [.23,[0,-.31,-.02],[0,-.57,.31],[0,-.62,.39],[.21,-.57,-.29],[.19,-.74,-.45],
    [.36,-.29,.34],[.44,-.055,.55],.12],
  [.49,[0,-.63,.02],[0,-.29,.40],[0,-.25,.49],[.16,-.87,-.10],[.19,-1.02,-.31],
    [.31,-.13,.53],[.44,-.055,.55],.10],
  [.62,[0,-.57,.03],[0,-.13,.25],[0,-.035,.33],[.15,-.67,-.03],[.17,-.71,-.25],
    [.28,.095,.35],[.34,.23,.47],.09],
  [.81,[0,-.13,.035],[0,.32,.11],[0,.405,.20],[.15,-.30,.19],[.17,-.40,-.12],
    [.24,.46,.21],[.24,.53,.42],.03],
  [.99,[0,.36,-.03],[0,.79,.07],[0,.899,.15],[.16,.104,.21],[.17,.071,-.18],
    [.25,.58,.21],[.269,.39,.39],.24],
  [1.19,[0,.32,.08],[0,.65,.29],[0,.725,.40],[.16,.097,.22],[.17,.072,-.18],
    [.27,.43,.48],[.28,.25,.58],.46],
  [1.51,[0,.23,.22],[0,.246,.61],[0,.18,.77],[.17,.088,-.02],[.18,.066,-.33],
    [.217,.135,.82],[.232,.057,1.08],1.47],
  [1.84,[0,.17,.23],[0,.188,.62],[0,.156,.785],[.17,.081,-.07],[.185,.066,-.40],
    [.21,.086,.855],[.227,.042,1.14],1.52],
];

const duration = keys.at(-1)[0];
const release = .49;
const ground = .99;
const samples = 38;

function fallPose(time) {
  const index = keys.findIndex(key=>key[0]>time);
  const next = index<0 ? keys.at(-1) : keys[index];
  const previous = index<0 ? next : keys[Math.max(0,index-1)];
  const t = next===previous ? 0 : (time-previous[0])/(next[0]-previous[0]);
  // Nearly linear fall between the authored extremes, eased at joint transitions.
  const blend = t*t*(3-2*t);
  const lerp=(a,b)=>a+(b-a)*blend;
  const names=['pelvis','shoulders','head','knee','heel','elbow','hand','pitch'];
  return Object.fromEntries(names.map((name,i)=>{
    const a=previous[i+1], b=next[i+1];
    return [name,Array.isArray(a) ? a.map((v,j)=>lerp(v,b[j])) : lerp(a,b)];
  }));
}

module.exports={fallPose,duration,release,ground,samples};
