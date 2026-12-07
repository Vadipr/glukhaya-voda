'use strict';

const steel=[.255,.303,.276], trim=[.179,.194,.165], brass=[.47,.344,.175];

function steelDoor(mesh) {
  mesh.box(.49,1.056,0,.98,2.112,.105,steel,23);
  for(const face of [-1,1]) {
    for(const [center,height] of [[.49,.72],[1.44,.95]]) {
      mesh.box(.49,center,face*.054,.75,height,.035,trim,23);
      mesh.box(.49,center,face*.074,.682,height-.072,.023,steel,23);
    }
    mesh.box(.877,.95,face*.073,.055,.17,.025,brass,4);
    mesh.tube([.875,.969,face*.08],[.875,.969,face*.133],.015,.016,brass,7,11);
    mesh.tube([.811,.970,face*.141],[.875,.970,face*.136],.013,.018,brass,7,11);
    mesh.box(.49,1.68,face*.089,.174,.075,.009,[.465,.418,.302],4);
    for(const x of [.095,.885]) for(const y of [.11,2.00]) {
      mesh.tube([x,y,face*.054],[x,y,face*.062],.017,.015,brass,6,4);
    }
  }
}

function corridorDetails(rooms) {
  const supports=[];
  const bench=(room,x,z,yaw)=>{
    const mesh=rooms[room].props, c=Math.cos(yaw), s=Math.sin(yaw);
    const put=(u,y,v,w,h,d,paint)=>mesh.box(x+u*c+v*s,y,z-u*s+v*c,w,h,d,paint,23,yaw);
    put(0,.46,0,1.58,.075,.41,steel);
    put(0,.81,-.19,1.57,.22,.07,steel);
    for(const u of [-.67,.67]) for(const v of [-.17,.16]) put(u,v<0?.43:.22,v,.095,v<0?.87:.43,.075,trim);
    const w=Math.abs(c)*.80+Math.abs(s)*.22, d=Math.abs(s)*.80+Math.abs(c)*.22;
    supports.push([x-w,x+w,z-d,z+d,0,.95]);
  };
  const notice=(room,x,z,yaw)=>{
    const mesh=rooms[room].props,c=Math.cos(yaw),s=Math.sin(yaw);
    const put=(u,y,v,w,h,d,paint,id)=>mesh.box(x+u*c+v*s,y,z-u*s+v*c,w,h,d,paint,id,yaw);
    put(0,1.65,0,1.38,.88,.054,trim,23);
    put(0,1.65,.029,1.27,.77,.024,[.237,.262,.241],23);
    const notes=[[-.39,1.74,.26,.44],[.21,1.62,.35,.27],[-.05,1.40,.17,.16],[.39,1.86,.22,.22]];
    for(const [u,y,w,h] of notes) {
      put(u,y,.050,w,h,.008,[.54,.478,.34],20);
      for(let j=0;j<Math.ceil(h/.046)-1;j++) put(u-.014,y+h*.32-j*.04,.056,w*(.66-j%3*.09),.005,.003,[.22,.19,.132],0);
    }
  };
  bench('a',-8.15,21.88,0);
  notice('a',-8.15,21.635,0);
  bench('b',15.49,34.55,-Math.PI/2);
  notice('b',15.71,34.55,-Math.PI/2);
  bench('c',-15.49,29.8,Math.PI/2);
  notice('c',-15.71,29.8,Math.PI/2);
  return supports;
}

module.exports={corridorDetails,steelDoor};
