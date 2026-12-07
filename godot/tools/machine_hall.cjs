'use strict';

const machineHall = {
  first: {x:6.17,z:33.69,yaw:-.18,patrol:[[6.17,33.69],[5.29,33.24],[5.35,30.50],[4.42,28.27],[6.02,31.72]]},
  carcass: {x:5.52,z:34.43},
  note: {x:4.54,z:33.90,y:.028},
  pipe: {x:5.86,z:25.48,y:.235},
  lights: [[5.40,26.35],[9.13,32.10],[4.12,33.78]],
  rotor: [9.917,1.57,30.20],
  solid: [
    [7.02,10.06,28.56,33.00,0,.24],
    [7.13,9.95,28.70,32.86,.24,.74],
    [7.24,9.95,29.69,30.72,1.03,1.06],
    [7.08,7.99,31.40,32.28,.97,.65],
    [.40,3.60,29.45,30.91,0,1.23],
    [1.08,1.44,29.81,30.49,1.23,.66],
    [1.72,2.34,34.20,34.82,0,2.92],
    [2.44,3.06,34.20,34.82,0,2.92],
    [3.47,4.85,25.27,25.75,.90,1.16],
    [4.96,5.54,25.25,25.78,.80,.89],
    [1.21,2.30,25.28,26.02,0,1.33]
  ],
  chaseWaypoints: [[6.55,28.10],[10.53,28.10],[10.53,33.47],[6.55,33.47],
    [3.99,29.02],[3.99,31.36]],
  trail: [[12.30,30.44,.15],[11.68,30.46,.21],[10.78,30.87,.21],
    [10.45,31.81,.25],[10.54,32.79,.24],[10.09,33.39,.24],[9.28,33.67,.31],
    [8.03,33.73,.26],[7.34,34.06,.30],[6.37,34.38,.36],[5.62,34.44,.37]]
};

function bloodTrail(mesh) {
  const blood=[.37,.092,.075], clotted=[.269,.052,.044];
  const points=[];
  for(let i=1;i<machineHall.trail.length;i++) {
    const [x,z,r]=machineHall.trail[i-1], [ex,ez,er]=machineHall.trail[i];
    const steps=Math.ceil(Math.hypot(ex-x,ez-z)/.105);
    for(let n=0;n<steps;n++) {
      const t=n/steps;
      points.push([x+(ex-x)*t,z+(ez-z)*t,r+(er-r)*t]);
    }
  }
  points.push(machineHall.trail.at(-1));
  const noise=n=>.5+.5*Math.sin(n*12.761+3.611);
  const tracks=points.map(([x,z,width],i)=>{
    const before=points[Math.max(0,i-1)], after=points[Math.min(points.length-1,i+1)];
    const dx=after[0]-before[0], dz=after[1]-before[1], length=Math.hypot(dx,dz);
    const side=(distance,y)=>[x+dz/length*distance,y,z-dx/length*distance];
    const center=(noise(i*.31)-.5)*.11;
    for(let drop=0;drop<2;drop++) {
      const seed=i*2+drop, offset=(drop===0?-1:1)*width*(.58+noise(seed*1.41)*1.04);
      const radius=.009+noise(seed*.69)*.034, [px,,pz]=side(offset,.019);
      if(noise(seed*.56)>.36) mesh.face(Array.from({length:5},(_,k)=>{
        const angle=k*Math.PI*2/5, jitter=.74+noise(seed+k*.87)*.41;
        return [px+Math.cos(angle)*radius*jitter,.019,pz+Math.sin(angle)*radius*.62*jitter];
      }),blood,19);
    }
    return [side(center-width*(.41+noise(i*.74)*.42),.023),side(center+width*(.41+noise(i*.49)*.53),.023),
      side(center-width*(.14+noise(i*.82)*.19),.026),side(center+width*(.19+noise(i*1.11)*.19),.026)];
  });
  for(let i=1;i<tracks.length;i++) {
    const [a,b,c,d]=tracks[i-1], [e,f,g,h]=tracks[i];
    mesh.face([a,e,f,b],blood,19);
    mesh.face([c,g,h,d],clotted,19);
  }
  const {x,z}=machineHall.carcass;
  mesh.face(Array.from({length:23},(_,i)=>{
    const angle=i*Math.PI*2/23, radius=.49+noise(i*.84)*.21;
    return [x+Math.cos(angle)*radius,.031,z+Math.sin(angle)*radius*.61];
  }),clotted,19);
}

function workshopFixtures(Retro, Station, fixtures) {
  const lit = new Retro.Mesh();
  const roof=Station.roofLevel('pump')-.02;
  for(const [x,z] of machineHall.lights) {
    const point=y=>[x,roof-y,z];
    fixtures.tube(point(-.016),point(.051),.118,.104,[.22,.224,.198],10,13);
    fixtures.tube(point(.037),point(.208),.029,.029,[.22,.224,.198],7,4);
    fixtures.tube(point(.197),point(.349),.098,.285,[.29,.34,.29],14,13);
    fixtures.tube(point(.349),point(.369),.288,.283,[.248,.242,.193],14,4);
    fixtures.tube(point(.368),point(.378),.254,.251,[.30,.30,.23],14,4);
    lit.tube(point(.378),point(.385),.242,.240,[.73,.80,.62],14,5);
  }
  return lit;
}

function pumpRotor(mesh) {
  const face=[.25,.25,.222];
  for(let i=0;i<5;i++) {
    const a=i/5*Math.PI*2;
    const point=(r,t)=>[0,Math.sin(a+t)*r,Math.cos(a+t)*r];
    mesh.face([point(.064,-.12),point(.29,-.06),point(.285,.31),point(.098,.58)],face,4);
  }
  mesh.tube([-.008,0,0],[.008,0,0],.069,.069,[.34,.31,.25],9,4);
}

function workshop(Retro, Station) {
  const mesh = new Retro.Mesh();
  const iron=[.235,.244,.22], rust=[.38,.241,.15], teal=[.29,.341,.293],
    tar=[.114,.119,.099], steel=[.43,.414,.33], amber=[.64,.524,.27],
    paper=[.52,.46,.32];
  const box=(x,y,z,w,h,d,color,material=4)=>mesh.box(x,y,z,w,h,d,color,material);
  const tube=(a,b,r,r2,color,sides=10)=>mesh.tube(a,b,r,r2,color,sides,4);
  const pipe=(points,r=.082,color=iron)=>{
    for(let i=1;i<points.length;i++){
      const a=points[i-1], b=points[i];
      tube(a,b,r,r,color);
      const delta=b.map((value,k)=>value-a[k]);
      const len=Math.hypot(...delta);
      if(len>.19) tube(a.map((v,k)=>v+delta[k]*(1-.11/len)),b,r*1.21,r*1.21,rust);
    }
  };
  const bolts=(x,y,z,w,d)=>{
    for(const dx of [-1,1]) for(const dz of [-1,1]) {
      const px=x+dx*w*.43,pz=z+dz*d*.43;
      tube([px,y,pz],[px,y+.036,pz],.052,.051,steel,6);
    }
  };
  const gauge=(x,y,z)=>{
    tube([x,y-.35,z],[x,y-.11,z],.028,.028,steel,8);
    tube([x,y,z-.059],[x,y,z+.016],.135,.135,iron,14);
    tube([x,y,z+.016],[x,y,z+.027],.115,.115,paper,14);
    tube([x-.056,y-.041,z+.030],[x+.053,y+.055,z+.030],.012,.003,tar,5);
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2;
      box(x+Math.sin(a)*.091,y+Math.cos(a)*.091,z+.029,.012,.013,.008,tar);
    }
  };

  Station.ground('pump',mesh,[.285,.283,.245]);

  // Hydraulic power unit and pump on a raised concrete skid.
  box(8.54,.12,30.78,3.04,.24,4.44,[.334,.312,.264],13);
  box(8.54,.57,30.78,2.77,.68,4.12,teal,13);
  box(8.54,.922,30.78,2.82,.095,4.15,rust);
  bolts(8.54,.976,30.78,2.74,4.05);
  for(const z of [29.45,30.10,30.76,31.42,32.07]){
    box(9.931,.602,z,.024,.510,.035,iron);
    box(9.948,.67,z+.12,.033,.12,.091,steel);
  }
  tube([7.24,1.57,30.20],[9.76,1.57,30.20],.51,.51,teal,16);
  tube([9.71,1.57,30.20],[9.90,1.57,30.20],.52,.44,iron,16);
  tube([9.87,1.57,30.20],[9.904,1.57,30.20],.38,.38,tar,16);
  for(let i=0;i<9;i++){
    const dy=(i-4)*.078, span=2*Math.sqrt(.36*.36-dy*dy);
    box(9.948,1.57+dy,30.20,.024,.030,span,steel);
  }
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI*2, y=1.57+Math.sin(a)*.498, z=30.20+Math.cos(a)*.498;
    tube([7.60,y,z],[9.57,y,z],.032,.032,i%3?steel:rust,5);
  }
  for(const x of [7.80,9.28]) {
    box(x,1.052,30.20,.28,.18,1.02,iron);
    bolts(x,1.145,30.20,.24,.89);
  }
  box(7.53,1.29,31.86,.89,.64,.76,teal);
  tube([7.53,1.44,31.15],[7.53,1.44,31.91],.24,.24,steel);
  gauge(7.57,2.18,31.88);
  pipe([[8.03,1.42,31.80],[8.46,1.59,32.00],[9.12,1.68,32.19],[9.57,1.43,32.26],[9.71,.97,32.30]],.12,tar);
  pipe([[7.17,1.55,31.92],[6.97,1.78,32.02],[6.88,1.81,32.38],[7.05,1.51,32.88],[7.31,.97,32.95]],.12,iron);

  // Service lathe, tools and a wheeled cabinet along the far wall.
  box(2.0,.62,30.18,3.13,1.07,1.42,teal,13);
  box(2.0,1.17,30.18,3.20,.10,1.45,iron);
  tube([.83,1.55,30.15],[2.99,1.55,30.15],.18,.18,steel);
  tube([1.13,1.55,30.15],[1.39,1.55,30.15],.34,.34,iron);
  tube([2.57,1.55,30.15],[2.87,1.55,30.15],.28,.28,rust);
  for(const z of [29.91,30.35]) tube([1.38,1.28,z],[3.32,1.28,z],.037,.037,steel,7);
  box(1.74,.65,25.64,1.04,1.10,.66,rust,13);
  for(const y of [.35,.58,.82,1.05]) {
    box(1.74,y,25.978,.91,.16,.046,iron);
    box(1.74,y,26.007,.29,.037,.046,steel);
  }
  for(const x of [1.29,2.18]) for(const z of [25.41,25.82]){
    tube([x,0.07,z-.04],[x,.07,z+.04],.075,.075,tar,8);
  }
  box(2.46,1.87,25.37,1.28,.72,.078,[.327,.271,.194],8);
  for(const [i,x] of [.0,.18,.36,.54].entries()){
    const px=2.06+x;
    tube([px,1.61,25.435],[px,2.03-i*.03,25.435],.026,.018,steel,6);
    box(px,2.05-i*.03,25.445,.061,.045,.038,iron);
  }

  for(const x of [2.03,2.75]){
    tube([x,.11,34.51],[x,.25,34.51],.28,.28,iron);
    tube([x,.25,34.51],[x,2.63,34.51],.31,.31,teal,14);
    tube([x,2.63,34.51],[x,2.91,34.51],.31,.135,rust,14);
    pipe([[x,2.9,34.51],[x,3.11,34.61],[x,3.23,35.21]],.065);
    gauge(x,2.30,34.13);
  }
  pipe([[.31,3.28,35.40],[3.53,3.28,35.40],[4.89,3.28,35.40],[11.39,3.28,35.40]],.095);
  pipe([[.30,.03,32.93],[.30,2.69,32.93],[.30,2.92,33.13],[.30,2.92,35.42]],.106);
  for(const x of [3.49,4.16]){
    pipe([[x,.06,35.40],[x,1.86,35.40],[x,2.08,35.22],[x,2.94,35.22]],.105);
    const v=[x,1.47,35.12];
    for(let i=0;i<10;i++){
      const ring=a=>[v[0]+Math.cos(a)*.177,v[1]+Math.sin(a)*.177,v[2]];
      tube(ring(i*Math.PI/5),ring((i+1)*Math.PI/5),.016,.016,[.43,.205,.152],6);
    }
    tube([x-.155,1.47,35.12],[x+.155,1.47,35.12],.013,.013,steel,6);
  }

  // Hoist beam and chains supported from the ceiling.
  const roof=Station.roofLevel('pump')-.02;
  box(7.89,roof-.32,32.21,7.96,.29,.19,rust);
  for(const y of [roof-.46,roof-.18]) box(7.89,y,32.21,8.05,.061,.34,iron);
  for(const x of [4.23,11.50]) box(x,roof-.12,32.21,.34,.25,.38,iron);
  for(let i=0;i<19;i++) box(4.23+i*.40,roof-.32,32.094,.143,.124,.016,i%2?tar:amber);
  tube([8.18,roof-.30,32.015],[8.18,roof-.30,32.40],.197,.197,iron,12);
  for(let i=0;i<11;i++) {
    const y=roof-.49-i*.063;
    tube([8.18,y,32.17],[8.18+Math.sin(i*.72)*.045,y-.065,32.17],.018,.018,steel,6);
  }
  pipe([[8.23,roof-1.11,32.17],[8.23,roof-1.28,32.17],[8.34,roof-1.32,32.17],[8.41,roof-1.22,32.17]],.031,rust);

  // Fuse panel is aligned with the interaction rig and its animated sockets.
  box(4.16,1.478,25.419,1.38,1.15,.297,iron,13);
  box(4.16,1.487,25.584,1.13,.91,.039,rust);
  for(const y of [1.183,1.43]) for(const x of [3.79,4.16,4.53]){
    tube([x,y,25.597],[x,y,25.708],.105,.098,iron,12);
    tube([x,y,25.707],[x,y,25.720],.066,.066,tar,12);
    if(y<1.3) tube([x,y,25.721],[x,y,25.746],.060,.056,paper,12);
  }
  box(5.25,1.24,25.43,.57,.88,.35,iron,13);
  box(5.25,1.25,25.617,.43,.69,.06,rust);
  for(const x of [3.74,4.16,4.58,5.26]) pipe([[x,0,25.49],[x,.94,25.49]],.037);
  box(4.72,2.140,25.420,.65,.225,.31,iron);
  tube([4.50,2.14,25.59],[4.93,2.14,25.59],.092,.092,amber,12);

  mesh.floor(11.25,.019,29.27,.39,3.59,tar,11);
  for(let i=0;i<25;i++) box(11.25,.023,27.61+i*.136,.37,.025,.042,steel);
  mesh.floor(11.25,.022,29.27,.047,3.49,rust,4);

  Station.carcass(mesh);
  bloodTrail(mesh);
  return mesh;
}

module.exports={machineHall,workshop,workshopFixtures,pumpRotor};
