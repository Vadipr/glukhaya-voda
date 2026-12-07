'use strict';

// Coordinates on B1 follow the supplied plan: +X to the right, +Z to the top.
module.exports=function buildBasement(Retro,addMesh) {
  const bed=-5.4, rooms={}, roofs={}, doors=[], supports=[], fixtures=[], slantedWalls=[];
  const shapes={}, ceiling=bed+3.1;
  const concrete=[.29,.275,.246], iron=[.19,.205,.194], rust=[.27,.197,.133];
  function room(id,name,bounds){
    rooms[id]={name,bounds}; roofs[id]=ceiling; shapes[id]=new Retro.Mesh();
    const [l,r,n,f]=bounds;
    shapes[id].floor((l+r)/2,id==="b1_stairs"?bed-1.35:bed,(n+f)/2,r-l,f-n,concrete,23);
    shapes[id].box((l+r)/2,ceiling+.08,(n+f)/2,r-l,.16,f-n,concrete,13);
  }
  room('b1_entry','Вход',[100,109,0,9]);
  room('b1_spine','Проход',[102,106,9,27]);
  room('b1_save','Сейврум',[94,102,18,25]);
  room('b1_east','Коридор',[106,127,19,25]);
  room('b1_stairs','Лестница',[116,123,10,19]);
  const flight=rooms.b1_stairs;
  flight.outline=[[116.45,10],[118.95,10],[122.45,19],[119.95,19]];
  const stair=shapes.b1_stairs;
  for(const [a,b] of [[flight.outline[0],flight.outline[3]],[flight.outline[1],flight.outline[2]]]){
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,length=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    const y=(bed-1.35+ceiling)/2,h=ceiling-bed+1.35;
    stair.box(x,y,z,.14,h,length,concrete,13,angle);
    slantedWalls.push({at:[x,y,z],size:[.14,h,length],yaw:angle});
  }
  function opening(a,b,axis,at,from,to){doors.push({rooms:[a,b],axis,at,from,to,open:true,y:bed});}
  opening('b1_entry','b1_spine','z',9,102.7,105.3);
  opening('b1_spine','b1_save','x',102,20.2,21.7);
  Object.assign(doors[doors.length-1],{open:false,marked:true});
  opening('b1_spine','b1_east','x',106,20.8,23.1);
  opening('b1_east','b1_stairs','z',19,120.1,122.4);
  function box(id,x,y,z,w,h,d,tint,mat,solid=false){
    shapes[id].box(x,y,z,w,h,d,tint,mat);
    if(solid)supports.push([x-w/2,x+w/2,z-d/2,z+d/2,y-h/2,h]);
  }
  for(const [id,{bounds:[l,r,n,f]}] of Object.entries(rooms)){
    for(const [axis,at,start,end] of [['x',l,n,f],['x',r,n,f],['z',n,l,r],['z',f,l,r]]){
      if(id==='b1_stairs'&&(axis==='x'||at===f))continue;
      const holes=doors.filter(g=>g.rooms.includes(id)&&g.axis===axis&&g.at===at);
      let cursor=start;
      for(const gap of [...holes,{from:end,to:end}]){
        const span=gap.from-cursor, mid=cursor+span/2;
        if(span>.01){
          const x=axis==='x'?at:mid,z=axis==='x'?mid:at;
          const w=axis==='x'?.14:span,d=axis==='x'?span:.14;
          const foot=id==='b1_stairs'?bed-1.35:bed;
          box(id,x,(foot+ceiling)/2,z,w,ceiling-foot,d,concrete,13,true);
          box(id,x,bed+.46,z,w+.014,.85,d+.014,iron,21);
          box(id,x,bed+.95,z,w+.02,.05,d+.02,rust,23);
        }
        cursor=gap.to;
      }
    }
    const mesh=shapes[id], x=(l+r)/2,z=(n+f)/2;
    for(let s=n+.75;s<f-.2;s+=2.6){
      mesh.tube([l+.20,ceiling-.37,s],[l+.20,ceiling-.37,Math.min(s+2.60,f-.13)],.071,.071,rust,8,4);
      box(id,l+.20,ceiling-.37,s+.12,.19,.19,.054,iron,4);
    }
    box(id,x,ceiling-.09,z,.27,.11,1.08,iron,4);
    box(id,x,ceiling-.16,z,.18,.04,.90,[.63,.65,.53],5);
    fixtures.push({room:id,at:[x,ceiling-.25,z]});
  }
  // An open steel cabinet, a two-drawer bedside unit, and the radio bench.
  function cabinet(id,x,z,shelf,open){
    box(id,x,bed+.055,z,1.25,.11,.68,iron,23);
    for(const side of [-1,1]) box(id,x+side*.59,bed+shelf*.58,z,.07,shelf*1.16,.68,iron,23);
    box(id,x,bed+shelf*.58,z+.31,1.18,shelf*1.16,.06,iron,23);
    box(id,x,bed+shelf-.035,z,1.24,.07,.68,[.32,.30,.245],23);
    if(!open)for(const h of [.26,.61]){
      box(id,x,bed+h,z-.32,1.10,.29,.05,rust,23);
      box(id,x,bed+h+.055,z-.36,.23,.025,.05,iron,4);
    }
    supports.push([x-.63,x+.63,z-.35,z+.35,bed,shelf]);
  }
  cabinet('b1_entry',107.9,6.6,.89,true);
  cabinet('b1_save',98.1,24.2,.83,false);
  cabinet('b1_east',116.7,24.2,1.0,true);
  cabinet('b1_save',95.5,24.2,.83,false);
  box('b1_save',95.5,bed+.861,24.19,.29,.045,.36,[.34,.154,.102],9);
  // Raised arrival landing and a descending flight along the slant on the plan.
  for(let i=0;i<9;i++){
    const h=(9-i)*.15;
    box('b1_entry',104.5,bed+h/2,.45+i*.36,2.1,h,.36,concrete,23);
    const x=118.0+i*.39,z=10.85+i*.97;
    const rise=(i+1)*.15;
    box('b1_stairs',x,bed-1.35+rise/2,z,2.15,rise,1.04,concrete,23);
  }
  // Steel handrails follow each flight, with posts anchored in the treads.
  for(const side of [-1,1]){
    for (const [id,x,z,dx,dz,bottom,dy] of [
      ['b1_entry',104.5+side*.96,.45,0,.36,bed+1.35,-.15],
      ['b1_stairs',118+side*.99,10.85,.39,.97,bed-1.20,.15]
    ]){
      const mesh=shapes[id];
      mesh.tube([x,bottom+.86,z],[x+8*dx,bottom+.86+8*dy,z+8*dz],.027,.027,iron,6,4);
      for(const i of [0,4,8])box(id,x+i*dx,bottom+i*dy+.43,z+i*dz,.041,.86,.041,iron,4);
    }
  }
  // Instrument panels beside the cable run and the lower landing's service door.
  for(const x of [111.8,113.1,123.5]){
    box('b1_east',x,bed+1.49,24.84,.85,1.02,.16,iron,23);
    for(const dx of [-.22,0,.22]){
      box('b1_east',x+dx,bed+1.70,24.75,.15,.13,.025,[.48,.46,.37],13);
      box('b1_east',x+dx,bed+1.36,24.73,.045,.15,.040,rust,4);
    }
  }
  box('b1_stairs',118,bed-.29,10.09,1.32,2.1,.09,iron,23);
  box('b1_stairs',117.57,bed-.38,10.155,.17,.047,.062,rust,4);
  for(const [id,mesh] of Object.entries(shapes))addMesh(id+'_props',mesh);
  return {rooms,roofs,doors,supports,fixtures,slantedWalls,bed};
};